import type { ReactNode } from "react";
import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { LEGAL_LINKS, SiteFooter, SiteHeader } from "./site-chrome";

/** Shared frame of the legal pages. */
export function LegalPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-full bg-paper text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[720px] px-6 pt-10 pb-24 sm:px-8">
        {LEGAL.draft ? (
          <p role="note" className="mb-8 rounded-control bg-warning-tint px-3.5 py-2.5 text-caption text-warning">
            Draft under review. This text may change before Formline launches.
          </p>
        ) : null}
        <h1 className="font-serif text-[48px] leading-[1.02] tracking-[-0.025em]">{title}</h1>
        <p className="mt-3 text-caption text-ink-3">Last updated {LEGAL.lastUpdated}</p>
        <div className="mt-6 text-[16px] leading-relaxed text-body">{intro}</div>
        <nav aria-label="Other policies" className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-2">
          {LEGAL_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="underline-offset-2 hover:underline">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="legal mt-10">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-rule py-8 first:border-t-0 first:pt-0">
      <h2 className="font-serif text-[26px] leading-[1.15] tracking-[-0.01em]">{title}</h2>
      <div className="mt-4 flex flex-col gap-3.5 text-[15px] leading-relaxed text-body [&_a]:text-green [&_a]:underline [&_a]:underline-offset-2 [&_li]:pl-1 [&_strong]:font-medium [&_strong]:text-ink [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

export function Mail({ to }: { to: string }) {
  return <a href={`mailto:${to}`}>{to}</a>;
}

/** Companies that handle data for us, as listed in the privacy policy and the DPA. */
export function ProcessorTable({ rows }: { rows: { name: string; purpose: string; location: string }[] }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Providers">
      <table className="w-full min-w-[520px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-rule-strong text-ink">
            <th scope="col" className="py-2 pr-4 font-medium">
              Provider
            </th>
            <th scope="col" className="py-2 pr-4 font-medium">
              What for
            </th>
            <th scope="col" className="py-2 font-medium">
              Where
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-b border-rule align-top">
              <td className="py-2.5 pr-4 text-ink">{row.name}</td>
              <td className="py-2.5 pr-4">{row.purpose}</td>
              <td className="py-2.5">{row.location}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
