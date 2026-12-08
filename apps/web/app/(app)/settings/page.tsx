import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { db } from "@formline/db";
import { PLAN_LIMITS } from "@formline/form-core";
import { getAiQuota } from "@/lib/ai";
import { billingConfig, checkoutConfigured } from "@/lib/billing/config";
import { founderSlotsLeft } from "@/lib/billing/events";
import { requireMemberPage } from "@/lib/session";
import { storageUsedBytes } from "@/lib/uploads";
import { UpgradeCard, type CheckoutOffer } from "./checkout";
import { PASSWORD_MIN_LENGTH } from "@/lib/auth";
import { CancelLink, ChangePassword, DeleteAccount, MembersPanel, PortalButtons, SettingsSection, WorkspaceForm, type InviteRow, type MemberRow } from "./sections";

export const metadata: Metadata = { title: "Settings" };

const day = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
// Billing dates come from Paddle in UTC; show them in UTC so the day never shifts.
const longDay = new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

function nowMs(): number {
  return Date.now();
}

function relativeDays(date: Date): string {
  const days = Math.floor((Date.now() - date.getTime()) / (24 * 3600 * 1000));
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}

function Meter({ label, value, limit, note, ratio }: { label: string; value: string; limit?: string; note: string; ratio?: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-ui">
        <span>{label}</span>
        <span className="font-mono text-[12.5px] tabular">
          {value}
          {limit ? ` / ${limit}` : ""}
        </span>
      </div>
      {ratio !== undefined ? (
        <div className="mt-1.5 h-1 bg-sunken" aria-hidden="true">
          <div className="h-full bg-ink" style={{ width: `${Math.min(100, Math.round(ratio * 100))}%` }} />
        </div>
      ) : null}
      <p className={`mt-1.5 text-caption ${ratio === undefined ? "text-green" : "text-ink-3"}`}>{note}</p>
    </div>
  );
}

const gb = (bytes: number) => (bytes / 1024 ** 3).toFixed(bytes > 0 && bytes < 1024 ** 3 / 10 ? 2 : 1);

async function SettingsContent() {
  const member = await requireMemberPage();
  await io();
  const isOwner = member.role === "OWNER";
  const isPro = member.workspace.plan === "PRO";
  const workspaceId = member.workspace.id;
  const [workspace, members, invites, subscription, quota, storage, responses, forms, credential] = await Promise.all([
    db.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { name: true, notificationEmail: true } }),
    db.member.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" }, include: { user: { select: { name: true, email: true } } } }),
    db.invite.findMany({ where: { workspaceId }, orderBy: { createdAt: "asc" } }),
    db.subscription.findUnique({ where: { workspaceId } }),
    getAiQuota(workspaceId, member.workspace.plan),
    storageUsedBytes(workspaceId),
    db.response.count({ where: { form: { workspaceId }, status: "COMPLETED" } }),
    db.form.count({ where: { workspaceId, deletedAt: null } }),
    db.account.findFirst({ where: { userId: member.user.id, providerId: "credential" }, select: { id: true } }),
  ]);
  const now = nowMs();
  const memberRows: MemberRow[] = members.map((m) => ({ id: m.id, name: m.user.name, email: m.user.email, role: m.role, joined: day.format(m.createdAt), isYou: m.userId === member.user.id }));
  const inviteRows: InviteRow[] = invites.map((i) => ({ id: i.id, email: i.email, sent: relativeDays(i.createdAt), expired: i.expiresAt.getTime() < now }));
  const seatsLeft = Math.max(0, PLAN_LIMITS.PRO.members - members.length - invites.filter((i) => i.expiresAt.getTime() >= now).length);

  const config = billingConfig();
  let offer: CheckoutOffer | null = null;
  if (isOwner && !isPro && checkoutConfigured(config)) {
    const slots = await founderSlotsLeft();
    offer = {
      workspaceId,
      email: member.user.email,
      monthlyPriceId: config.prices.monthly!,
      yearlyPriceId: config.prices.yearly!,
      founder: config.prices.founder ? { priceId: config.prices.founder, slotsLeft: slots, total: config.founderSlots } : null,
    };
  }
  const limits = PLAN_LIMITS[member.workspace.plan];
  const price = subscription?.founder ? "$15 a month" : subscription?.interval === "YEAR" ? "$228 a year" : "$25 a month";

  return (
    <>
      <SettingsSection id="workspace" title="Workspace" description="Everything here belongs to the workspace, not to a person.">
        <WorkspaceForm name={workspace.name} notificationEmail={workspace.notificationEmail ?? ""} isOwner={isOwner} />
      </SettingsSection>

      <SettingsSection id="members" title="Members" description="Members create, edit, publish and read responses. Only the owner sees billing.">
        <MembersPanel members={memberRows} invites={inviteRows} isOwner={isOwner} isPro={isPro} seatsLeft={seatsLeft} />
      </SettingsSection>

      {isOwner ? (
        <SettingsSection id="billing" title="Plan & billing" description="Billed to the workspace through Paddle, who handle tax and invoices.">
          {isPro && subscription ? (
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-2">
                  <span className="font-serif text-[34px] leading-none" data-testid="plan-name">
                    Pro
                  </span>
                  {subscription.founder ? <span className="rounded-[3px] border border-green px-1 font-mono text-[10.5px] text-green">FOUNDER</span> : null}
                </p>
                <p className="mt-2 max-w-[480px] text-body text-ink-2" data-testid="plan-details">
                  {price}
                  {subscription.founder ? ", kept for as long as this subscription stays active" : ""}.{" "}
                  {subscription.cancelAtPeriodEnd ? (
                    <>Canceled: Pro stays until <strong className="font-medium text-ink">{longDay.format(subscription.currentPeriodEnd)}</strong>.</>
                  ) : subscription.status === "PAST_DUE" ? (
                    <>The last payment failed; Paddle is retrying. Update the card to keep Pro.</>
                  ) : (
                    <>Renews <strong className="font-medium text-ink">{longDay.format(subscription.currentPeriodEnd)}</strong>.</>
                  )}
                </p>
              </div>
              <PortalButtons />
            </div>
          ) : isPro ? (
            <p className="text-body" data-testid="plan-name">
              Pro (granted without a subscription)
            </p>
          ) : (
            <div>
              <p className="font-serif text-[34px] leading-none" data-testid="plan-name">
                Free
              </p>
              <p className="mt-2 text-body text-ink-2">Unlimited forms and responses, 4 themes, 5 AI drafts a month.</p>
              <div className="mt-5">{offer ? <UpgradeCard offer={offer} /> : <p className="text-caption text-ink-3">Upgrades open once Paddle is configured.</p>}</div>
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-rule pt-5 sm:grid-cols-3">
            <Meter label="Responses" value={responses.toLocaleString("en")} note="Unlimited, on every plan" />
            <Meter label="AI drafts this month" value={String(quota.used)} limit={String(quota.limit)} ratio={quota.used / quota.limit} note="Resets on the 1st" />
            <Meter label="File storage" value={gb(storage)} limit={`${limits.storageGb} GB`} ratio={storage / (limits.storageGb * 1024 ** 3)} note={`Up to ${limits.uploadMbPerFile >= 1024 ? "1 GB" : `${limits.uploadMbPerFile} MB`} per upload`} />
          </div>

          {isPro && subscription && !subscription.cancelAtPeriodEnd ? (
            <div className="mt-6 border-t border-rule pt-5">
              <p className="text-body text-ink-2">
                If you cancel, Pro stays until {longDay.format(subscription.currentPeriodEnd)}. After that you keep every form and response; the Formline badge returns and Pro themes switch to Paper.
              </p>
              <div className="mt-3">
                <CancelLink />
              </div>
            </div>
          ) : null}
        </SettingsSection>
      ) : null}

      <SettingsSection id="password" title="Password" description={`Signs you in as ${member.user.email}. Only you can see or change it.`}>
        <ChangePassword hasPassword={Boolean(credential)} minLength={PASSWORD_MIN_LENGTH} />
      </SettingsSection>

      {isOwner ? (
        <SettingsSection id="delete" title="Delete account" description="This can't be undone after 30 days.">
          <DeleteAccount email={member.user.email} formCount={forms} />
        </SettingsSection>
      ) : null}
    </>
  );
}

export default function SettingsPage() {
  return (
    <main className="mx-auto w-full max-w-settings px-8 pt-14 pb-20">
      <h1 className="mb-10 font-serif text-page">Settings</h1>
      <Suspense fallback={<p className="text-body text-ink-3">Loading settings…</p>}>
        <SettingsContent />
      </Suspense>
    </main>
  );
}
