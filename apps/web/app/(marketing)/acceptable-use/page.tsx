import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, Section } from "@/components/marketing/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Acceptable use policy" };

export default function AcceptableUsePage() {
  return (
    <LegalPage
      title="Acceptable use policy"
      intro={
        <p>
          People trust a form enough to type personal things into it. These rules protect that trust. They apply to everyone who builds forms with Formline, on
          every plan, and are part of our <Link href="/terms">terms of service</Link>.
        </p>
      }
    >
      <Section title="1. Deception and phishing">
        <p>You may not use Formline to:</p>
        <ul>
          <li>trick people into giving away passwords, sign-in codes, bank details or other credentials;</li>
          <li>pretend to be a person, company, bank or public body that you are not, or use their name or logo to suggest they are behind the form;</li>
          <li>run scams, fake giveaways, fake job offers, pyramid schemes or fraudulent fundraising;</li>
          <li>hide who you are or what you will do with the answers when that would change someone&apos;s decision to respond.</li>
        </ul>
      </Section>

      <Section title="2. Information you may not ask for">
        <ul>
          <li>
            <strong>Passwords and payment cards.</strong> Never ask for passwords, card numbers or security codes, on any plan. Free forms that ask for them
            can&apos;t be published.
          </li>
          <li>
            <strong>Children&apos;s data</strong> without the consent of a parent or guardian that the law requires.
          </li>
          <li>
            <strong>Sensitive data without a legal basis,</strong> such as health, religion, political opinions, sexual orientation, biometrics or criminal records.
            If you may collect it, ask only for what you need and say why.
          </li>
          <li>
            <strong>Health records covered by the US HIPAA law.</strong> Formline is not built for them and we don&apos;t sign business associate agreements.
          </li>
          <li>Any personal data you have no right to collect, including data about someone else that they would not expect you to have.</li>
        </ul>
      </Section>

      <Section title="3. Harmful or illegal content">
        <p>You may not publish, collect or link to:</p>
        <ul>
          <li>content that sexually exploits or endangers children. We remove it and report it to the authorities;</li>
          <li>threats, harassment, incitement to violence or hatred, or private information shared to harm someone;</li>
          <li>sexual images of anyone without their consent;</li>
          <li>content that promotes terrorism, human trafficking, or the sale of illegal goods or services;</li>
          <li>malware, or links and files meant to damage or break into a device;</li>
          <li>content that infringes someone else&apos;s copyright, trademark or other rights.</li>
        </ul>
      </Section>

      <Section title="4. Spam">
        <ul>
          <li>Don&apos;t send form links in bulk to people who haven&apos;t agreed to hear from you.</li>
          <li>Don&apos;t use confirmation emails to send advertising, or to write to people who didn&apos;t fill in your form.</li>
          <li>Don&apos;t add respondents to a mailing list unless they clearly agreed to it.</li>
        </ul>
      </Section>

      <Section title="5. The service itself">
        <p>You may not:</p>
        <ul>
          <li>overload Formline, send automated fake responses, or get around rate limits, plan limits or bot protection;</li>
          <li>open several accounts to avoid a limit or a suspension;</li>
          <li>try to reach data that isn&apos;t yours, or test our security in a way that affects other people or their data;</li>
          <li>resell Formline or offer it as your own product without our written agreement.</li>
        </ul>
        <p>
          If you find a security problem, tell us at <Mail to={LEGAL.supportEmail} /> and give us time to fix it before you make it public.
        </p>
      </Section>

      <Section id="fair-use" title="6. Fair use of the Free plan">
        <p>
          Free includes unlimited responses for normal use. To keep it that way, each form accepts up to 60 submissions a minute, and we review Free workspaces
          that pass 10,000 responses in a month. A review is not a penalty: if the forms are honest and the traffic is real, we will talk to you before we change
          anything.
        </p>
      </Section>

      <Section id="report" title="7. Reporting a form">
        <p>
          Use the &ldquo;Report this form&rdquo; link on the form, or write to <Mail to={LEGAL.abuseEmail} /> with the form&apos;s address and what is wrong. You
          don&apos;t need an account. If you typed a password or bank details into a form you no longer trust, change the password and call your bank first.
        </p>
      </Section>

      <Section title="8. What we do about it">
        <p>
          Automatic checks and reports put forms in a queue, and a person decides what happens next. Depending on how serious it is, we may ask you to change the
          form, take the form offline, or suspend or close the account. We act without notice when people are at risk or the law requires it. We may keep evidence
          and share it with the authorities when the law requires or allows it.
        </p>
        <p>
          When we take a form offline, its owner sees that in the editor. If you think we got it wrong, write to <Mail to={LEGAL.abuseEmail} /> with the
          form&apos;s address. A person will look at it again and tell you the outcome and the reason.
        </p>
      </Section>

      <Section title="9. Changes">
        <p>
          We may update these rules as new kinds of abuse appear. If a change matters to honest customers, we will email workspace owners at least 30 days before
          it takes effect.
        </p>
      </Section>
    </LegalPage>
  );
}
