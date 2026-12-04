import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { ToastProvider } from "@/components/ui/toast";
import { getMember } from "@/lib/session";
import { SignOutButton } from "./sign-out-button";

async function WorkspaceBadge() {
  const member = await getMember();
  if (!member) return null;
  return (
    <>
      <span className="text-ink-disabled">/</span>
      <span className="flex items-center gap-2 text-ui font-medium">
        {member.workspace.name}
        {member.workspace.plan === "PRO" ? (
          <span className="rounded-[3px] border border-green px-1 font-mono text-[10.5px] text-green">PRO</span>
        ) : null}
      </span>
    </>
  );
}

async function UserMenu() {
  const member = await getMember();
  if (!member) return null;
  const initial = (member.user.name || member.user.email).slice(0, 1).toUpperCase();
  return (
    <div className="flex items-center gap-3">
      <span className="hidden text-caption text-ink-2 sm:inline">{member.user.email}</span>
      <span aria-hidden="true" className="grid size-[30px] place-items-center rounded-full bg-sunken text-caption font-medium">
        {initial}
      </span>
      <SignOutButton />
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <div className="flex min-h-full flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-rule px-6">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="Formline home">
              <Logo />
            </Link>
            <Suspense>
              <WorkspaceBadge />
            </Suspense>
          </div>
          <Suspense>
            <UserMenu />
          </Suspense>
        </header>
        {children}
      </div>
    </ToastProvider>
  );
}
