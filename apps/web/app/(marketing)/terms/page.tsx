import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, Section } from "@/components/marketing/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of service"
      intro={
        <p>
          These terms are the agreement between you and {LEGAL.company} (&ldquo;Formline&rdquo;, &ldquo;we&rdquo;), {LEGAL.address}, for using Formline to build forms
          and collect responses. By creating an account you accept them. If you use Formline for an organisation, you accept them on its behalf.
        </p>
      }
    >
      <Section title="1. Your account">
        <p>
          You need to be at least {LEGAL.minimumAge} to create an account. Give us a real email address, keep your password to yourself and tell us at{" "}
          <Mail to={LEGAL.supportEmail} /> if you think someone else got into your account. You are responsible for what happens in your workspace,
          including what the members you invite do.
        </p>
      </Section>

      <Section title="2. Your forms and your respondents' answers">
        <p>
          You own the forms you build and the responses you collect. You give us permission to store, process and display them only as far as we need to
          run Formline for you: hosting your forms, saving answers, sending the emails you switch on and delivering webhooks.
        </p>
        <p>When you collect answers, you are the one asking for them, so you are responsible for:</p>
        <ul>
          <li>having the right to collect the information you ask for, and a lawful reason to use it;</li>
          <li>telling respondents who you are and how you will use their answers (your own privacy notice);</li>
          <li>answering requests from respondents about their data. We will help you do that.</li>
        </ul>
        <p>
          We handle respondents&apos; answers on your behalf, as described in our <Link href="/privacy">privacy policy</Link>. If you need a data processing
          agreement, write to <Mail to={LEGAL.privacyEmail} />.
        </p>
      </Section>

      <Section id="acceptable-use" title="3. Acceptable use">
        <p>Formline is for honest forms. You may not use it to:</p>
        <ul>
          <li>trick people into giving away passwords, card numbers, bank details or other credentials (phishing), or pretend to be another person or company;</li>
          <li>collect payment card data or passwords at all. Free forms that ask for them can&apos;t be published;</li>
          <li>send spam, run scams, or collect personal data you have no right to collect;</li>
          <li>publish illegal content, malware, or content that harasses, threatens or exploits anyone, including children;</li>
          <li>overload, probe or get around the limits and security of the service, or resell it without our agreement.</li>
        </ul>
        <p>
          Free plans include unlimited responses under fair use: up to 60 submissions a minute per form, and we review workspaces above 10,000 responses a month.
          Anyone can report a form with the &ldquo;Report this form&rdquo; link or at <Mail to={LEGAL.abuseEmail} />. We review reports and automatic flags, and we may take
          a form offline or suspend an account that breaks these rules, without notice when people are at risk.
        </p>
      </Section>

      <Section title="4. Plans, payments and renewals">
        <p>
          Formline has a Free plan and a paid Pro plan, billed monthly or yearly per workspace. Prices are listed on our <Link href="/#pricing">pricing page</Link> in
          US dollars; taxes are added where they apply.
        </p>
        <p>
          <strong>
            Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders. Paddle provides all customer
            service inquiries and handles returns.
          </strong>{" "}
          Paddle&apos;s own terms apply to your purchase.
        </p>
        <ul>
          <li>Subscriptions renew automatically at the end of each period until you cancel.</li>
          <li>You can cancel at any time in Settings. Pro stays active until the end of the period you paid for, then the workspace returns to Free.</li>
          <li>
            Founder pricing is kept for as long as that subscription stays active. If it is cancelled and ends, the founder price can&apos;t be restored.
          </li>
          <li>We may change prices for future periods. We will email the workspace owner at least 30 days before a change affects them.</li>
          <li>
            Refunds follow our <Link href="/refunds">refund policy</Link>.
          </li>
        </ul>
      </Section>

      <Section title="5. Going back to Free">
        <p>
          When a Pro subscription ends you keep every form and response. Pro-only things stop: the &ldquo;Made with Formline&rdquo; badge returns, Pro themes switch to
          the default theme, and members already in the workspace stay but no new ones can be invited.
        </p>
      </Section>

      <Section title="6. The service">
        <p>
          We work to keep Formline fast and available, but we can&apos;t promise it will never be interrupted. We may add, change or remove features; if we remove
          something you pay for, we will tell you in advance and, where it is fair, refund the unused part.
        </p>
        <p>Keep your own copy of answers that matter to you; you can export them as CSV at any time.</p>
      </Section>

      <Section title="7. Ending the agreement">
        <p>
          You can delete your account at any time in Settings. Your public links go offline at once, and your forms, responses and files are deleted for good within{" "}
          {LEGAL.deletionDays} days, backups included. Any subscription stops.
        </p>
        <p>
          We may suspend or close an account that seriously or repeatedly breaks these terms. Unless people are at risk or the law prevents it, we will tell you
          why and give you a chance to export your data.
        </p>
      </Section>

      <Section title="8. Liability">
        <p>
          Formline is provided &ldquo;as is&rdquo;. To the extent the law allows, we are not liable for indirect or consequential losses, such as lost profits or lost
          data, and our total liability to you is limited to what you paid us in the 12 months before the claim. Nothing in these terms limits liability that
          the law does not allow us to limit, or your rights as a consumer.
        </p>
      </Section>

      <Section title="9. Changes to these terms">
        <p>
          If we change these terms in a way that matters, we will email workspace owners at least 30 days before the change takes effect. Continuing to use
          Formline after that means you accept the new terms; if you don&apos;t, you can cancel and delete your account.
        </p>
      </Section>

      <Section title="10. Law and contact">
        <p>
          These terms are governed by the laws of {LEGAL.jurisdiction}, and disputes go to the courts of {LEGAL.courts}, unless consumer law where you live gives
          you the right to go to your local courts.
        </p>
        <p>
          Questions about these terms: <Mail to={LEGAL.supportEmail} />.
        </p>
      </Section>
    </LegalPage>
  );
}
