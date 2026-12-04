import { Suspense } from "react";
import type { Metadata } from "next";
import { getAiQuota, getGenerator } from "@/lib/ai";
import { requireMemberPage } from "@/lib/session";
import { NewForm } from "./new-form";

export const metadata: Metadata = { title: "New form" };

async function NewFormLoader() {
  const member = await requireMemberPage();
  const quota = await getAiQuota(member.workspace.id, member.workspace.plan);
  return <NewForm ai={{ ...quota, simulated: getGenerator().name === "fake" }} />;
}

export default function NewFormPage() {
  return (
    <main className="mx-auto w-full max-w-forms px-8 pt-14 pb-20">
      <h1 className="font-serif text-page">Start a new form</h1>
      <p className="mt-2 text-body text-ink-2">Four ways in, all landing in the same editor. You can change everything after.</p>
      <Suspense fallback={<p className="mt-8 text-body text-ink-3">Loading…</p>}>
        <NewFormLoader />
      </Suspense>
    </main>
  );
}
