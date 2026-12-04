"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "@/components/ui/menu";
import { switchWorkspaceAction } from "./settings/actions";

export function HeaderNav() {
  const pathname = usePathname();
  const items = [
    { href: "/", label: "Forms", active: pathname === "/" || pathname.startsWith("/forms") },
    { href: "/settings", label: "Settings", active: pathname.startsWith("/settings") },
  ];
  return (
    <nav aria-label="Main" className="ml-4 flex h-14 items-stretch gap-5">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={`flex items-center border-b-[1.5px] text-ui ${item.active ? "border-ink text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export interface SwitcherWorkspace {
  id: string;
  name: string;
  plan: "FREE" | "PRO";
}

/** Shows the active workspace; lists the others to switch to. */
export function WorkspaceSwitcher({ current, workspaces }: { current: SwitcherWorkspace; workspaces: SwitcherWorkspace[] }) {
  const label = (
    <span className="flex items-center gap-2 text-ui font-medium text-ink">
      {current.name}
      {current.plan === "PRO" ? <span className="rounded-[3px] border border-green px-1 font-mono text-[10.5px] text-green">PRO</span> : null}
    </span>
  );
  if (workspaces.length <= 1) return label;
  return (
    <Menu
      label="Switch workspace"
      align="start"
      triggerClassName="flex items-center gap-1.5 rounded-control px-1.5 py-1 hover:bg-quiet-hover"
      trigger={
        <>
          {label}
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M4 6l4 4 4-4" />
          </svg>
        </>
      }
      items={workspaces.map((w) => ({
        label: `${w.name}${w.id === current.id ? " ✓" : ""}`,
        onSelect: () => void switchWorkspaceAction(w.id),
      }))}
    />
  );
}
