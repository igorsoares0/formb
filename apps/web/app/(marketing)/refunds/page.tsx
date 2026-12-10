import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, Section } from "@/components/marketing/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Refund policy" };

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund policy"
      intro={
        <p>
          We want you to pay for Formline only if it works for you. Payments are processed by Paddle, our Merchant of Record, so refunds are issued by Paddle to the
          card or account you paid with.
        </p>
      }
    >
      <Section title={`${LEGAL.refundDays} days, no questions asked`}>
        <ul>
          <li>
            <strong>New subscriptions:</strong> ask within {LEGAL.refundDays} days of your first Pro payment, monthly or yearly, and you get it back in full.
          </li>
          <li>
            <strong>Yearly renewals:</strong> if a yearly plan renews and you didn&apos;t mean to keep it, ask within {LEGAL.refundDays} days of the renewal.
          </li>
          <li>
            <strong>Monthly renewals</strong> aren&apos;t refunded, but you can cancel at any time so the next one doesn&apos;t happen. Pro stays active until the end of the
            month you paid for.
          </li>
        </ul>
        <p>
          A refunded subscription ends straight away and the workspace returns to Free. You keep every form and response. A founder price that is refunded can&apos;t
          be restored later.
        </p>
      </Section>

      <Section title="How to ask">
        <p>
          Write to <Mail to={LEGAL.supportEmail} /> from the workspace owner&apos;s email, or use the link in your Paddle receipt. Refunds usually reach you within 5 to 10
          working days, depending on your bank.
        </p>
      </Section>

      <Section title="Cancelling">
        <p>
          Cancel any time in Settings, under Plan &amp; billing. There are no cancellation fees, and nothing you made is deleted when you cancel.
        </p>
      </Section>

      <Section title="Your legal rights">
        <p>
          This policy is in addition to any rights you have under consumer law where you live, such as the right of withdrawal in the EU and the UK. If we ever
          suspend an account for breaking our <Link href="/terms">terms</Link>, unused time is not refunded.
        </p>
      </Section>
    </LegalPage>
  );
}
