"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, buttonClass } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Menu } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { MoreIcon } from "@/editor/icons";
import { AuthField, FormError } from "@/components/auth/fields";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import {
  deleteAccountAction,
  inviteMemberAction,
  leaveWorkspaceAction,
  openBillingPortalAction,
  removeMemberAction,
  resendInviteAction,
  revokeInviteAction,
  updateWorkspaceAction,
} from "./actions";
import { LEGAL } from "@/lib/legal";

export function SettingsSection({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid grid-cols-1 gap-6 border-t border-rule py-9 md:grid-cols-[260px_1fr]">
      <div>
        <h2 id={`${id}-title`} className="font-serif text-section">
          {title}
        </h2>
        <p className="mt-2 text-body text-ink-2">{description}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

function useAction() {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<{ ok: boolean; error?: string }>, message?: string) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) return setError(result.error ?? "Something went wrong.");
      setError(null);
      if (message) toast(message);
      router.refresh();
    });
  return { run, pending, error };
}

export function WorkspaceForm({ name, notificationEmail, memberEmails, isOwner }: { name: string; notificationEmail: string; memberEmails: string[]; isOwner: boolean }) {
  const [values, setValues] = useState({ name, notificationEmail: memberEmails.includes(notificationEmail) ? notificationEmail : "" });
  const { run, pending, error } = useAction();
  return (
    <form
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateWorkspaceAction(values), "Workspace saved");
      }}
    >
      <div>
        <Label htmlFor="ws-name">Name</Label>
        <Input id="ws-name" value={values.name} disabled={!isOwner} onChange={(e) => setValues({ ...values, name: e.target.value })} />
      </div>
      <div>
        <Label htmlFor="ws-email">Send response emails to</Label>
        <Select id="ws-email" value={values.notificationEmail} disabled={!isOwner} onChange={(e) => setValues({ ...values, notificationEmail: e.target.value })}>
          <option value="">The owner</option>
          {memberEmails.map((email) => (
            <option key={email} value={email}>
              {email}
            </option>
          ))}
        </Select>
        <p className="mt-1.5 text-caption text-ink-3">Turn them off per form in its settings.</p>
      </div>
      {error ? (
        <p role="alert" className="text-[12px] text-error sm:col-span-2">
          {error}
        </p>
      ) : null}
      {isOwner ? (
        <div className="sm:col-span-2">
          <Button type="submit" disabled={pending}>
            Save
          </Button>
        </div>
      ) : null}
    </form>
  );
}

export interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "MEMBER";
  joined: string;
  isYou: boolean;
}

export interface InviteRow {
  id: string;
  email: string;
  sent: string;
  expired: boolean;
}

function Avatar({ label, dashed }: { label: string; dashed?: boolean }) {
  return (
    <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-medium ${dashed ? "border border-dashed border-ink-3" : "bg-sunken"}`}>
      {dashed ? "" : label.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function MembersPanel({ members, invites, isOwner, isPro, seatsLeft }: { members: MemberRow[]; invites: InviteRow[]; isOwner: boolean; isPro: boolean; seatsLeft: number }) {
  const [email, setEmail] = useState("");
  const { run, pending, error } = useAction();
  return (
    <div>
      {isOwner && isPro ? (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const result = await inviteMemberAction(email);
              if (result.ok) setEmail("");
              return result;
            }, "Invite sent");
          }}
        >
          <label htmlFor="invite-email" className="sr-only">
            Email to invite
          </label>
          <Input id="invite-email" type="email" placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={seatsLeft <= 0} />
          <Button type="submit" variant="primary" disabled={pending || !email || seatsLeft <= 0}>
            Send invite
          </Button>
        </form>
      ) : null}
      {isOwner && isPro ? (
        <p className="mt-1.5 text-caption text-ink-3">
          {seatsLeft > 0 ? `You can invite ${seatsLeft} more ${seatsLeft === 1 ? "person" : "people"} on Pro` : "All seats are taken"} · invites expire after 7 days
        </p>
      ) : null}
      {isOwner && !isPro ? (
        <p className="rounded-control bg-sunken px-3 py-2.5 text-caption text-ink-2">
          Invite up to 2 teammates with Pro. <a href="#billing" className="text-green underline underline-offset-2">See Pro</a>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-1.5 text-[12px] text-error">
          {error}
        </p>
      ) : null}
      <ul className="mt-4 border-t border-rule" aria-label="Members">
        {members.map((m) => (
          <li key={m.id} className="grid grid-cols-[32px_1fr_96px_32px] items-center gap-3 border-b border-rule py-3">
            <Avatar label={m.name || m.email} />
            <div className="min-w-0">
              <p className="truncate text-title font-medium">
                {m.name || m.email} {m.isYou ? <span className="font-normal text-ink-3">(you)</span> : null}
              </p>
              <p className="truncate text-caption text-ink-3">
                {[m.name ? m.email : null, m.role === "MEMBER" ? `joined ${m.joined}` : null].filter(Boolean).join(" · ") || (m.role === "OWNER" ? "Created the workspace" : "")}
              </p>
            </div>
            <span className="text-ui text-ink-2">{m.role === "OWNER" ? "Owner" : "Member"}</span>
            {isOwner && m.role === "MEMBER" ? (
              <Menu label={`Actions for ${m.email}`} trigger={<MoreIcon />} items={[{ label: "Remove from workspace", destructive: true, onSelect: () => run(() => removeMemberAction(m.id), "Member removed") }]} />
            ) : (
              <span />
            )}
          </li>
        ))}
        {invites.map((invite) => (
          <li key={invite.id} className="grid grid-cols-[32px_1fr_96px_32px] items-center gap-3 border-b border-rule py-3" data-testid="pending-invite">
            <Avatar label="" dashed />
            <div className="min-w-0">
              <p className="truncate text-title">{invite.email}</p>
              <p className="text-caption text-ink-3">
                {invite.expired ? "Expired" : `Invited ${invite.sent}`}
                {isOwner ? (
                  <>
                    {" · "}
                    <button type="button" className="text-green underline underline-offset-2" onClick={() => run(() => resendInviteAction(invite.id), "Invite sent again")}>
                      Resend
                    </button>
                  </>
                ) : null}
              </p>
            </div>
            <span className="text-ui text-ink-3">Pending</span>
            {isOwner ? (
              <button type="button" aria-label={`Revoke invite for ${invite.email}`} className="grid size-7 place-items-center rounded-control text-ink-2 hover:bg-quiet-hover" onClick={() => run(() => revokeInviteAction(invite.id), "Invite revoked")}>
                ×
              </button>
            ) : (
              <span />
            )}
          </li>
        ))}
      </ul>
      {!isOwner ? (
        <form action={leaveWorkspaceAction} className="mt-4">
          <button type="submit" className="text-caption text-error underline-offset-2 hover:underline">
            Leave this workspace
          </button>
        </form>
      ) : null}
    </div>
  );
}

export function PortalButtons() {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const open = () =>
    startTransition(async () => {
      const result = await openBillingPortalAction();
      if (!result.ok) return toast(result.error);
      window.open(result.data.url, "_blank", "noopener");
    });
  return (
    <div className="flex gap-2">
      <Button onClick={open} disabled={pending}>
        Update card
      </Button>
      <Button onClick={open} disabled={pending}>
        Invoices
      </Button>
    </div>
  );
}

export function CancelLink() {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="text-ui text-ink underline underline-offset-2"
      onClick={() =>
        startTransition(async () => {
          const result = await openBillingPortalAction();
          if (!result.ok) return toast(result.error);
          window.open(result.data.url, "_blank", "noopener");
        })
      }
    >
      Cancel subscription
    </button>
  );
}

export function DeleteAccount({ email, formCount }: { email: string; formCount: number }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <p className="max-w-[520px] text-body text-ink-2">
        Removes your workspace, its {formCount} form{formCount === 1 ? "" : "s"} and every response within {LEGAL.deletionDays} days, backups included. Export CSVs first if you need them.
      </p>
      <Button variant="destructive" onClick={() => setOpen(true)}>
        Delete account…
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy="delete-title" width="min(460px, calc(100% - 32px))">
        <form
          className="p-6"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const result = await deleteAccountAction(confirm);
              if (result && !result.ok) setError(result.error);
            });
          }}
        >
          <h2 id="delete-title" className="font-serif text-section">
            Delete your account?
          </h2>
          <p className="mt-2 text-body text-ink-2">
            Your public links go offline now. Forms, responses and files are deleted after 30 days and leave our backups within {LEGAL.deletionDays} days. Any subscription stops.
          </p>
          <div className="mt-4">
            <Label htmlFor="delete-confirm">Type {email} to confirm</Label>
            <Input id="delete-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" aria-invalid={error ? true : undefined} />
            {error ? (
              <p role="alert" className="mt-1.5 text-[12px] text-error">
                {error}
              </p>
            ) : null}
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <button type="submit" className={buttonClass("destructive")} disabled={pending || confirm.trim().toLowerCase() !== email.toLowerCase()}>
              {pending ? "Deleting…" : "Delete account"}
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

export function ChangePassword({ hasPassword, minLength }: { hasPassword: boolean; minLength: number }) {
  const toast = useToast();
  const [values, setValues] = useState({ current: "", next: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (!hasPassword) {
    return (
      <p className="max-w-[520px] text-body text-ink-2">
        You sign in with Google. To also sign in with your email and a password,{" "}
        <a href="/forgot-password" className="text-ink underline underline-offset-2">
          set a password by email
        </a>
        .
      </p>
    );
  }
  return (
    <form
      className="grid max-w-[520px] grid-cols-1 gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        if (values.next.length < minLength) return setError(`Use at least ${minLength} characters for the new password.`);
        setPending(true);
        const { error: changeError } = await authClient.changePassword({ currentPassword: values.current, newPassword: values.next, revokeOtherSessions: true });
        setPending(false);
        if (changeError) return setError(authErrorMessage(changeError));
        setValues({ current: "", next: "" });
        toast("Password changed");
      }}
    >
      {error ? (
        <div className="sm:col-span-2">
          <FormError>{error}</FormError>
        </div>
      ) : null}
      <AuthField label="Current password" password autoComplete="current-password" value={values.current} onChange={(e) => setValues((v) => ({ ...v, current: e.target.value }))} />
      <AuthField label="New password" password autoComplete="new-password" value={values.next} onChange={(e) => setValues((v) => ({ ...v, next: e.target.value }))} hint={`At least ${minLength} characters.`} />
      <div className="sm:col-span-2">
        <Button type="submit" variant="primary" disabled={pending || !values.current || !values.next}>
          {pending ? "Saving…" : "Change password"}
        </Button>
        <p className="mt-2 text-caption text-ink-3">Other devices are signed out when the password changes.</p>
      </div>
    </form>
  );
}
