import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { db } from "@formline/db";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
import { joinRefusal } from "@/lib/seats";
import { getSession } from "@/lib/session";
import { acceptInviteAction } from "./actions";

export const metadata: Metadata = { title: "Join a workspace", robots: { index: false } };

async function InviteContent({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await io();
  const invite = await db.invite.findUnique({ where: { token }, include: { workspace: { select: { name: true, deletedAt: true } } } });
  if (!invite || invite.expiresAt < new Date() || invite.workspace.deletedAt) {
    return (
      <>
        <h1 className="font-serif text-page">This invite has expired</h1>
        <p className="mt-3 text-body text-ink-2">Ask the workspace owner to send a new one.</p>
      </>
    );
  }
  const session = await getSession();
  const loginHref = `/login?next=${encodeURIComponent(`/invite/${token}`)}`;
  if (!session) {
    return (
      <>
        <h1 className="font-serif text-page">Join {invite.workspace.name}</h1>
        <p className="mt-3 text-body text-ink-2">Sign in as {invite.email} to accept.</p>
        <Link href={loginHref} className={`${buttonClass("primary")} mt-6`}>
          Sign in to accept
        </Link>
      </>
    );
  }
  if (session.user.email.toLowerCase() !== invite.email.toLowerCase()) {
    return (
      <>
        <h1 className="font-serif text-page">This invite is for someone else</h1>
        <p className="mt-3 text-body text-ink-2">
          It was sent to {invite.email}, and you&apos;re signed in as {session.user.email}. Sign out and sign in with the invited address.
        </p>
      </>
    );
  }
  const isMember = await db.member.count({ where: { workspaceId: invite.workspaceId, userId: session.user.id } });
  if (!isMember && (await joinRefusal(db, invite.workspaceId))) {
    return (
      <>
        <h1 className="font-serif text-page">You can&apos;t join right now</h1>
        <p className="mt-3 text-body text-ink-2">{invite.workspace.name} has no free seat on its plan. Ask the workspace owner to make room, then open this link again.</p>
      </>
    );
  }
  return (
    <>
      <h1 className="font-serif text-page">Join {invite.workspace.name}</h1>
      <p className="mt-3 text-body text-ink-2">You&apos;ll be able to create, edit and publish forms and read responses.</p>
      <form action={acceptInviteAction} className="mt-6">
        <input type="hidden" name="token" value={token} />
        <button type="submit" className={buttonClass("primary")}>
          Accept invite
        </button>
      </form>
    </>
  );
}

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <main className="flex min-h-full flex-col items-center justify-center px-6 py-16">
      <div className="w-full max-w-[420px]">
        <Logo />
        <div className="mt-10">
          <Suspense fallback={<p className="text-body text-ink-3">Loading invite…</p>}>
            <InviteContent params={params} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
