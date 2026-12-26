import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Mail, ProcessorTable, Section } from "@/components/marketing/legal-page";
import { LEGAL, PROCESSORS } from "@/lib/legal";

export const metadata: Metadata = { title: "Data processing agreement" };

const SUBPROCESSORS = PROCESSORS.flatMap((p) => (p.responses ? [{ name: p.name, purpose: p.responses, location: p.location }] : []));

export default function DpaPage() {
  return (
    <LegalPage
      title="Data processing agreement"
      intro={
        <p>
          This agreement (&ldquo;DPA&rdquo;) covers the personal data that {LEGAL.company}, {LEGAL.address} (&ldquo;Formline&rdquo;, &ldquo;we&rdquo;) handles for you when
          people answer your forms. It is part of our <Link href="/terms">terms of service</Link> and applies from the moment you accept them, so you don&apos;t need to
          sign anything. If you need a signed copy, write to <Mail to={LEGAL.privacyEmail} />.
        </p>
      }
    >
      <Section title="1. Roles and scope">
        <p>
          You decide what your forms ask and why, so you are the controller of your respondents&apos; personal data (&ldquo;Response Data&rdquo;) and we are your
          processor. If you collect it for someone else, you are their processor and we are your sub-processor.
        </p>
        <p>
          &ldquo;Data protection law&rdquo; means the laws on personal data that apply to each of us, including the EU GDPR, the UK GDPR and Brazil&apos;s LGPD. Words
          such as controller, processor and personal data have the meaning those laws give them. Under the LGPD, processor means <em>operador</em>.
        </p>
        <p>
          This DPA does not cover data for which we are the controller, such as your account and billing details. Our <Link href="/privacy">privacy policy</Link>{" "}
          covers that.
        </p>
      </Section>

      <Section title="2. Your instructions">
        <p>
          We process Response Data only on your documented instructions, including for transfers to other countries. Your instructions are the terms, this DPA, and
          what you set up in Formline: the questions, emails, webhooks and deletions you choose. We will not sell Response Data, use it for advertising, or use it to train AI models.
        </p>
        <p>
          If the law requires us to do something else with it, we will tell you first unless the law forbids that. If we think an instruction breaks data
          protection law, we will tell you without delay and may wait until you confirm or change it.
        </p>
        <p>
          You are responsible for having a legal basis to collect the data, for telling respondents what they need to know, and for the instructions you give us.
        </p>
      </Section>

      <Section title="3. Confidentiality and security">
        <p>
          Only people who need Response Data to do their job for us may access it, and they are bound to keep it confidential. We keep in place the security measures in{" "}
          <a href="#annex-2">Annex 2</a>. We may improve or replace them, but not in a way that lowers the overall level of protection.
        </p>
      </Section>

      <Section title="4. Sub-processors">
        <p>
          You give us general permission to use sub-processors. The current ones are in <a href="#annex-3">Annex 3</a>. We have a written contract with each that
          protects Response Data to the same standard as this DPA, and we are responsible to you for what they do.
        </p>
        <p>
          We will email workspace owners at least {LEGAL.subprocessorNoticeDays} days before a new sub-processor starts handling Response Data. You can object within
          that time on reasonable data protection grounds. If we can&apos;t find a solution together, you can cancel, and we will refund the unused part of what you paid in advance.
        </p>
        <p>A webhook sends answers to an address you choose. Whoever runs that address is your provider, not our sub-processor.</p>
      </Section>

      <Section title="5. Helping you">
        <ul>
          <li>
            <strong>Requests from respondents.</strong> You can find, export and delete responses yourself. If a respondent writes to us, we will send them to you
            and won&apos;t answer for you unless the law requires it. If you can&apos;t handle a request with the tools in Formline, we will help.
          </li>
          <li>
            <strong>Assessments and authorities.</strong> We will give you the information you reasonably need for a data protection impact assessment, or to answer
            a data protection authority, about our part of the processing.
          </li>
        </ul>
      </Section>

      <Section title="6. Data breaches">
        <p>
          If we learn of a breach of security that leads to Response Data being lost, changed, disclosed or accessed without permission, we will email the workspace
          owner without undue delay and at the latest {LEGAL.breachNoticeHours} hours after we become aware of it. We will say what happened, what data and how many people
          are probably affected, what we are doing about it and who to contact. If we don&apos;t know everything yet, we will send the rest as we learn it.
        </p>
        <p>Telling you about a breach is not an admission of fault. You decide whether to notify authorities and respondents, and we will help you do it.</p>
      </Section>

      <Section title="7. International transfers">
        <p>
          Response Data is stored and handled in the places listed in Annex 3. When data protection law restricts a transfer, we rely on an adequacy decision that
          covers it. Where there is none, these apply and are part of this DPA:
        </p>
        <ul>
          <li>
            <strong>EU GDPR:</strong> the standard contractual clauses in Commission Implementing Decision (EU) 2021/914, Module Two (controller to processor) or, if you
            are a processor, Module Three (processor to processor). Clause 7 applies. Under Clause 9(a), Option 2 applies with {LEGAL.subprocessorNoticeDays}{" "}
            days&apos; notice. The optional text in Clause 11(a) does not apply. Under Clause 17, Option 1 applies with the law of {LEGAL.sccCountry}, and under Clause
            18(b) disputes go to its courts. The annexes of this DPA complete the annexes of the clauses. You are the data exporter and we are the data importer.
          </li>
          <li>
            <strong>UK GDPR:</strong> the same clauses, as changed by the UK International Data Transfer Addendum (version B1.0). The information in this DPA completes its
            tables, and neither party may end the Addendum under its section 19.
          </li>
          <li>
            <strong>LGPD:</strong> the standard contractual clauses in Annex II of Resolution CD/ANPD No. 19/2024, in full and without changes.
          </li>
        </ul>
        <p>If those clauses and this DPA say different things, the clauses win. We use the same kinds of safeguards when we pass data to our sub-processors.</p>
      </Section>

      <Section title="8. Checking that we comply">
        <p>
          On request, we will give you the information needed to show that we follow this DPA. If that isn&apos;t enough, or an authority requires it, you or an independent
          auditor bound to confidentiality may audit our part of the processing. Give us 30 days&apos; notice, and do it at most once a year unless there was a breach or
          an authority asks for it. An audit must not expose other customers&apos; data. Each of us pays our own costs.
        </p>
      </Section>

      <Section title="9. Return and deletion">
        <p>
          You can export responses as CSV and download uploaded files while your account exists. When you delete your account, we delete Response Data within{" "}
          {LEGAL.deletionDays} days, backups included, unless the law requires us to keep some of it. In that case we tell you, and keep it only for that purpose. If
          you want a copy, export it before you delete the account.
        </p>
      </Section>

      <Section title="10. US state privacy laws">
        <p>
          Where a US state law such as the California CCPA applies, we act as your service provider or processor. We don&apos;t sell or share Response Data. We
          don&apos;t keep, use or disclose it outside our relationship with you or for any purpose other than running Formline for you, and we don&apos;t combine it with
          data from other sources except as that law allows. We will tell you if we can no longer meet these duties, and you may then take reasonable steps to stop
          the processing.
        </p>
      </Section>

      <Section title="11. General">
        <p>
          This DPA lasts for as long as we hold Response Data for you. On data protection, it wins over the terms if they differ. The liability limits and governing law in
          the <Link href="/terms">terms</Link> apply to it, except where data protection law or the standard contractual clauses say otherwise. Nothing here limits the rights
          of respondents. We may update this DPA as the terms describe, but not in a way that lowers the protection the law requires.
        </p>
        <p>
          Contact for data protection: <Mail to={LEGAL.privacyEmail} />.
        </p>
      </Section>

      <Section id="annex-1" title="Annex 1: The processing">
        <ul>
          <li>
            <strong>Parties:</strong> you, as identified in your Formline account (controller, or processor for someone else), and {LEGAL.company}, {LEGAL.address} (processor).
          </li>
          <li>
            <strong>Purpose:</strong> hosting your forms, saving and showing answers, sending the emails and webhooks you switch on, and preventing spam and abuse.
          </li>
          <li>
            <strong>People:</strong> anyone who opens or answers your forms, and people mentioned in the answers.
          </li>
          <li>
            <strong>Data:</strong> the answers and files they send, including unfinished answers; values you pass in the form&apos;s link; dates and times; the browser and
            device type; and a one-way hash of the IP address.
          </li>
          <li>
            <strong>Sensitive data:</strong> only if you ask for it or a respondent volunteers it, within the{" "}
            <Link href="/acceptable-use">acceptable use policy</Link>. You decide whether the measures in Annex 2 are enough for it.
          </li>
          <li>
            <strong>How often and how long:</strong> continuously, until you delete the responses, the form or your account, and then until the deletion periods end.
          </li>
          <li>
            <strong>Supervisory authority:</strong> the one that is competent under Clause 13 of the EU clauses.
          </li>
        </ul>
      </Section>

      <Section id="annex-2" title="Annex 2: Security measures">
        <ul>
          <li>Connections to Formline are encrypted with HTTPS.</li>
          <li>Each workspace&apos;s data is kept apart in the application, and automated tests check that one workspace can&apos;t read another&apos;s.</li>
          <li>Only members of a workspace can see its responses. Inviting and removing members is up to you.</li>
          <li>Uploaded files are private and open only through signed links that expire after 5 minutes.</li>
          <li>Passwords are stored as salted hashes, and respondents&apos; IP addresses only as a keyed one-way hash.</li>
          <li>Webhooks are signed, go only to HTTPS addresses and can&apos;t reach private networks.</li>
          <li>Rate limits and bot protection guard forms and sign-in.</li>
          <li>Automated tests run on every change to the code.</li>
        </ul>
      </Section>

      <Section id="annex-3" title="Annex 3: Sub-processors">
        <p>These companies handle Response Data for us:</p>
        <ProcessorTable rows={SUBPROCESSORS} />
        <p>
          Other providers that handle only your own account data are in our <Link href="/privacy">privacy policy</Link>.
        </p>
      </Section>
    </LegalPage>
  );
}
