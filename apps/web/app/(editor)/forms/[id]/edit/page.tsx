import { brandNameOf } from "@/lib/public-forms";
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createBlankForm, formSchema } from "@formline/form-core";
import { env } from "@/lib/env";
import { requireMemberPage } from "@/lib/session";
import { Editor } from "@/editor/editor";

export const metadata: Metadata = { title: "Edit form" };

async function EditorLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const member = await requireMemberPage();
  const form = await member.db.form.findFirst({
    where: { id, deletedAt: null },
    include: { publishedVersion: { select: { number: true, draftRevision: true } } },
  });
  if (!form) notFound();
  const responseCount = await member.db.response.count({ where: { formId: form.id, status: "COMPLETED" } });
  const parsed = formSchema.safeParse(form.draft);
  // A draft that no longer parses (e.g. after a schema change) opens as a fresh form rather than crashing.
  const doc = parsed.success ? parsed.data : { ...createBlankForm(form.title) };
  return (
    <Editor
      formId={form.id}
      initialDoc={doc}
      initialRevision={form.draftRevision}
      status={form.status}
      published={form.status === "PUBLISHED" ? form.publishedVersion : null}
      slug={form.slug}
      publicBase={env.publicFormsUrl}
      closesAt={form.closesAt?.toISOString() ?? null}
      responseLimit={form.responseLimit}
      responseCount={responseCount}
      isPro={member.workspace.plan === "PRO"}
      notifications={{ notifyOwner: form.notifyOwner, confirmRespondent: form.confirmRespondent }}
      showBadge={form.showBadge}
      brandName={brandNameOf(member.workspace.name)}
      blocked={form.moderation === "BLOCKED"}
    />
  );
}

export default function EditPage({ params }: PageProps<"/forms/[id]/edit">) {
  return (
    <Suspense fallback={<p className="p-8 text-body text-ink-3">Loading editor…</p>}>
      <EditorLoader params={params} />
    </Suspense>
  );
}
