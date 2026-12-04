import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { ToastProvider } from "@/components/ui/toast";
import { getMember, listMemberships } from "@/lib/session";
import { HeaderNav, WorkspaceSwitcher } from "./header-nav";
import { SignOutButton } from "./sign-out-button";

async function WorkspaceBadge() {
  const member = await getMember();
  if (!member) return null;
  const workspaces = await listMemberships(member.user.id);
  return (
    <>
      <span className="text-ink-disabled">/</span>
      <WorkspaceSwitcher current={member.workspace} workspaces={workspaces} />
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
            <HeaderNav />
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
