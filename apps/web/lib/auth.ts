import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins/magic-link";
import { db } from "@formline/db";
import { env } from "./env";
import { MagicLinkEmail, sendEmail } from "@formline/email";
import { createPersonalWorkspace } from "./workspace";

const google = env.google;

export const auth = betterAuth({
  baseURL: env.appUrl,
  secret: env.authSecret,
  database: prismaAdapter(db, { provider: "postgresql" }),
  // Passwordless only in the MVP: magic link and Google.
  emailAndPassword: { enabled: false },
  socialProviders: google ? { google: { clientId: google.clientId, clientSecret: google.clientSecret } } : {},
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    useSecureCookies: env.appUrl.startsWith("https://"),
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
  },
  rateLimit: { enabled: true, window: 60, max: env.devTools ? 1000 : 30 },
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
        // Every account starts with a personal workspace that owns all its data.
        after: async (user) => {
          await createPersonalWorkspace(user.id, user.name);
        },
      },
    },
  },
  plugins: [
    magicLink({
      expiresIn: 60 * 15,
      // 5 links per minute per IP in production; dev and E2E runs sign in far more often.
      rateLimit: env.devTools ? { window: 60, max: 500 } : { window: 60, max: 5 },
      storeToken: "hashed",
      sendMagicLink: async ({ email, url, token }) => {
        const result = await sendEmail({
          to: email,
          subject: "Your Formline sign-in link",
          react: MagicLinkEmail({ url }),
          idempotencyKey: `magic-link/${token.slice(0, 32)}`,
        });
        if (!result.ok) throw new Error(`Could not send the sign-in email: ${result.error}`);
      },
    }),
    // Must be last: lets server actions set auth cookies.
    nextCookies(),
  ],
});

export const googleEnabled = Boolean(google);
