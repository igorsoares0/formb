import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { db } from "@formline/db";
import { verificationPageUrl } from "./email-verification";
import { env } from "./env";
import { ExistingAccountEmail, ResetPasswordEmail, VerifyEmail, sendEmail } from "@formline/email";
import { containsLink } from "./names";
import { limits } from "./rate-limit";
import { CLIENT_IP_HEADER } from "./respondent-security";
import { createPersonalWorkspace } from "./workspace";

const google = env.google;

export const PASSWORD_MIN_LENGTH = 8;

function signInEmail(body: unknown): string {
  const email = (body as { email?: unknown } | undefined)?.email;
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

async function refuseLinkInName(user: { name?: unknown }) {
  if (typeof user.name === "string" && containsLink(user.name)) throw new APIError("BAD_REQUEST", { message: "Your name can't contain a link." });
}

export const auth = betterAuth({
  baseURL: env.appUrl,
  secret: env.authSecret,
  database: prismaAdapter(db, { provider: "postgresql" }),
  // Email and password, plus Google when it is configured.
  emailAndPassword: {
    enabled: true,
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: 128,
    // No session until the address is confirmed: an email in the system always belongs to
    // the person who signed in with it (invites, ADMIN_EMAILS and notifications rely on that).
    requireEmailVerification: true,
    autoSignIn: false,
    // Sign-up with a taken address looks the same as a new sign-up (no account enumeration);
    // the owner of the address gets an email instead.
    onExistingUserSignUp: async ({ user }) => {
      await sendEmail({
        to: user.email,
        subject: "You already have a Formline account",
        react: ExistingAccountEmail({ signInUrl: `${env.appUrl}/login`, resetUrl: `${env.appUrl}/forgot-password` }),
        // At most one such email per account every 10 minutes.
        idempotencyKey: `existing-account/${user.id}/${Math.floor(Date.now() / 600_000)}`,
      });
    },
    // The reset link went to the inbox, which proves the address too.
    onPasswordReset: async ({ user }) => {
      limits.signInPerEmail().reset(user.email);
      if (!user.emailVerified) await db.user.update({ where: { id: user.id }, data: { emailVerified: true } });
    },
    resetPasswordTokenExpiresIn: 60 * 60,
    // A reset signs out every other device (a stolen session stops working).
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url, token }) => {
      const account = await db.user.findUnique({ where: { id: user.id }, select: { deletedAt: true } });
      if (account?.deletedAt) return;
      const result = await sendEmail({
        to: user.email,
        subject: "Reset your Formline password",
        react: ResetPasswordEmail({ url }),
        idempotencyKey: `reset-password/${token.slice(0, 32)}`,
      });
      if (!result.ok) throw new Error(`Could not send the reset email: ${result.error}`);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    // Signing in before confirming sends a fresh link.
    sendOnSignIn: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url, token }) => {
      const result = await sendEmail({
        to: user.email,
        subject: "Confirm your email for Formline",
        react: VerifyEmail({ url: verificationPageUrl(url, token) }),
        idempotencyKey: `verify-email/${token.slice(-32)}`,
      });
      if (!result.ok) throw new Error(`Could not send the confirmation email: ${result.error}`);
    },
  },
  socialProviders: google ? { google: { clientId: google.clientId, clientSecret: google.clientSecret } } : {},
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    useSecureCookies: env.appUrl.startsWith("https://"),
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    // Without this, limits use x-forwarded-for, which shows the proxy or whatever the visitor wrote.
    ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: env.devTools ? 1000 : 30,
    // Slow down password guessing and reset-email floods per IP. These replace Better Auth's
    // built-in rules for the same paths; dev and E2E runs sign in far more often.
    customRules: {
      "/sign-in/email": { window: 60, max: env.devTools ? 1000 : 10 },
      "/sign-up/email": { window: 60, max: env.devTools ? 1000 : 5 },
      "/request-password-reset": { window: 60, max: env.devTools ? 1000 : 3 },
      "/change-password": { window: 60, max: env.devTools ? 1000 : 5 },
      "/send-verification-email": { window: 60, max: env.devTools ? 1000 : 3 },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // This endpoint confirms the address of whoever opens the link, even if someone else created
      // the account and knows its password. Our page asks for the password (see confirmEmailAction).
      if (ctx.path === "/verify-email") throw new APIError("NOT_FOUND");
      if (ctx.path !== "/sign-in/email") return;
      const email = signInEmail(ctx.body);
      if (!email) return;
      // Applies to unknown addresses too, so it says nothing about which accounts exist.
      if (!limits.signInPerEmail().hit(email)) {
        throw new APIError("TOO_MANY_REQUESTS", { message: "Too many attempts for this account.", code: "TOO_MANY_SIGN_INS" });
      }
      // Deleted accounts get a clear message instead of a generic session error.
      const user = await db.user.findUnique({ where: { email }, select: { deletedAt: true } });
      if (user?.deletedAt) throw new APIError("FORBIDDEN", { message: "This account was deleted.", code: "ACCOUNT_DELETED" });
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-in/email" && ctx.context.newSession) limits.signInPerEmail().reset(signInEmail(ctx.body));
    }),
  },
  databaseHooks: {
    session: {
      create: {
        // Deleted accounts cannot sign in again while their data waits to be purged.
        before: async (session) => {
          const user = await db.user.findUnique({ where: { id: session.userId }, select: { deletedAt: true } });
          if (user?.deletedAt) return false;
        },
      },
    },
    user: {
      create: {
        before: refuseLinkInName,
        // Every account starts with a personal workspace that owns all its data.
        after: async (user) => {
          await createPersonalWorkspace(user.id, user.name);
        },
      },
      update: { before: refuseLinkInName },
    },
  },
  plugins: [
    // Must be last: lets server actions set auth cookies.
    nextCookies(),
  ],
});

export const googleEnabled = Boolean(google);
