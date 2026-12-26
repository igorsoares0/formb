import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";

export const LEGAL_LINKS = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refunds", label: "Refunds" },
  { href: "/acceptable-use", label: "Acceptable use" },
  { href: "/dpa", label: "DPA" },
] as const;

/** Header of the public marketing pages. */
export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-forms items-center justify-between gap-6 px-6 sm:px-8 py-6">
      <Link href="/" aria-label="Formline home">
        <Logo />
      </Link>
      <nav aria-label="Main" className="flex items-center gap-1 text-ui">
        <Link href="/#features" className="hidden rounded-control px-3 py-2 text-ink-2 hover:text-ink sm:inline">
          Features
        </Link>
        <Link href="/#pricing" className="hidden rounded-control px-3 py-2 text-ink-2 hover:text-ink sm:inline">
          Pricing
        </Link>
        <Link href="/login" className="rounded-control px-3 py-2 text-ink-2 hover:text-ink">
          Sign in
        </Link>
        <Link href="/signup" className={buttonClass("primary", "md", "ml-2")}>
          Start free
        </Link>
      </nav>
    </header>
  );
}

/** Footer of the public marketing pages. */
export function SiteFooter() {
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto flex w-full max-w-forms flex-wrap items-center justify-between gap-6 px-6 sm:px-8 py-10 text-caption text-ink-2">
        <span className="flex items-center gap-3">
          <Logo />
          <span>© {2026} Formline</span>
        </span>
        <nav aria-label="Legal and help" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/#pricing" className="hover:text-ink">
            Pricing
          </Link>
          {LEGAL_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-ink">
              {link.label}
            </Link>
          ))}
          <a href="mailto:hello@formline.app" className="hover:text-ink">
            Contact
          </a>
        </nav>
      </div>
    </footer>
  );
}
