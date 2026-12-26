import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, Section } from "@/components/marketing/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy policy" };

const PROCESSORS = [
  { name: "Hetzner Online", purpose: "Servers and the database", location: "Germany (EU)" },
  { name: "Cloudflare", purpose: "File storage (R2) and bot protection on forms (Turnstile)", location: "Global network; EU and US" },
  { name: "Resend", purpose: "Sending emails: confirmations, password resets, notifications", location: "United States" },
  { name: "Paddle", purpose: "Checkout, payments, invoices and tax (Merchant of Record)", location: "United Kingdom" },
  { name: "Anthropic", purpose: "Drafting forms from your description, only when you use “Describe it”", location: "United States" },
  { name: "Sentry", purpose: "Error reports, so we can fix bugs", location: "United States or EU" },
  { name: "Google", purpose: "Sign-in, only if you choose “Continue with Google”", location: "United States" },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={
        <p>
          This policy explains what Formline ({LEGAL.company}, {LEGAL.address}) collects, why, and what you can do about it. It covers people who use Formline to
          build forms and people who answer those forms. We don&apos;t sell personal data, show ads or use tracking cookies.
        </p>
      }
    >
      <Section title="1. Two roles">
        <p>
          <strong>For your account</strong> (if you build forms), we decide how your data is used: we are the controller.
        </p>
        <p>
          <strong>For answers to a form</strong>, the person or organisation that made the form decides what to ask and what to do with the answers. They are the
          controller and we process the answers on their behalf. If you answered a form and have a question about your answers, contact the form&apos;s owner first;
          we will help them respond, and you can also write to us.
        </p>
      </Section>

      <Section title="2. What we collect">
        <ul>
          <li>
            <strong>Account:</strong> your name, email address and password (stored only as a salted hash), or your Google name and email if you sign in with Google.
          </li>
          <li>
            <strong>Workspace:</strong> its name, members and invitations, the notification address you set, and your plan.
          </li>
          <li>
            <strong>Billing:</strong> Paddle handles payment details; we receive the subscription status, plan, period dates and a customer reference, never your card
            number.
          </li>
          <li>
            <strong>Forms and responses:</strong> the forms you build, the answers and files respondents send, and partial answers if you use that feature.
          </li>
          <li>
            <strong>Security data:</strong> to stop spam and abuse we keep a one-way hash of the IP address that sent a response, not the address itself, and we run
            automatic checks on published forms for phishing.
          </li>
          <li>
            <strong>Text you give the AI:</strong> when you use &ldquo;Describe it&rdquo;, your description is sent to Anthropic to draft the form. It is processed under terms
            that do not allow it to be used to train models.
          </li>
        </ul>
      </Section>

      <Section title="3. Why we use it">
        <ul>
          <li>To run the service you signed up for: hosting forms, saving answers, sending the emails you switch on and delivering webhooks (contract).</li>
          <li>To keep Formline safe: preventing spam, fraud and phishing, and enforcing our terms (legitimate interests).</li>
          <li>To bill you and meet tax and accounting rules (contract and legal obligation).</li>
          <li>To tell you about changes to the service or these policies. We don&apos;t send marketing emails without asking first.</li>
        </ul>
      </Section>

      <Section title="4. Who we share it with">
        <p>Only with the providers that run parts of Formline for us, each bound to use the data only for that job:</p>
        <div className="overflow-x-auto">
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
              {PROCESSORS.map((p) => (
                <tr key={p.name} className="border-b border-rule align-top">
                  <td className="py-2.5 pr-4 text-ink">{p.name}</td>
                  <td className="py-2.5 pr-4">{p.purpose}</td>
                  <td className="py-2.5">{p.location}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          When you connect a webhook, answers go to the address you chose; that is your decision and your provider. We may also share data when the law requires
          it, and we will push back on requests that are not lawful.
        </p>
        <p>
          Where data leaves the European Economic Area, we rely on the European Commission&apos;s standard contractual clauses or an adequacy decision.
        </p>
      </Section>

      <Section title="5. How long we keep it">
        <ul>
          <li>Account and workspace data: while your account exists.</li>
          <li>Forms and responses: until you delete them. Forms in the trash are removed after 30 days. Copies in our backups expire within another 30 days.</li>
          <li>
            When you delete your account, public links go offline at once and everything is deleted within {LEGAL.deletionDays} days, backups included.
          </li>
          <li>Billing records: as long as tax law requires; Paddle keeps its own records as Merchant of Record.</li>
        </ul>
      </Section>

      <Section title="6. Cookies">
        <p>
          Formline uses one essential cookie to keep you signed in. Public forms don&apos;t set tracking cookies, and we don&apos;t use analytics or advertising cookies, so
          there is no cookie banner. Cloudflare Turnstile may use technical signals to tell people from bots.
        </p>
      </Section>

      <Section title="7. Your rights">
        <p>
          You can see, correct, export and delete your data. Most of it you can do yourself: edit your account in Settings, export responses as CSV and delete your
          account. For anything else, including objecting to how we use your data, write to <Mail to={LEGAL.privacyEmail} />; we answer within 30 days.
        </p>
        <p>If you are in the EU, the UK or Brazil, you can also complain to your data protection authority.</p>
      </Section>

      <Section title="8. Security">
        <p>
          Connections are encrypted, passwords are hashed, file downloads use short-lived signed links, and each workspace&apos;s data is kept apart from every other
          workspace. If a breach affects your data, we will tell you without undue delay.
        </p>
      </Section>

      <Section title="9. Children">
        <p>
          Formline is not meant for anyone under {LEGAL.minimumAge}. Form owners must not use it to collect children&apos;s data without the consent the law requires.
        </p>
      </Section>

      <Section title="10. Changes and contact">
        <p>
          If we change this policy in a way that matters, we will email workspace owners before it takes effect. Questions: <Mail to={LEGAL.privacyEmail} />. See
          also our <Link href="/terms">terms</Link>.
        </p>
      </Section>
    </LegalPage>
  );
}
