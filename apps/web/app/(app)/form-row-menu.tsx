"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { MoreIcon } from "@/editor/icons";
import { duplicateFormAction, renameFormAction, restoreFormAction, trashFormAction } from "./forms/actions";

interface Props {
  formId: string;
  title: string;
  publicUrl: string | null;
  trashed: boolean;
}

export function FormRowMenu({ formId, title, publicUrl, trashed }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(title);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const run = (action: () => Promise<{ ok: boolean; error?: string }>, message: string) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) return toast(result.error ?? "Something went wrong");
      toast(message);
      router.refresh();
    });

  const items: MenuItem[] = trashed
    ? [{ label: "Restore", onSelect: () => run(() => restoreFormAction(formId), "Form restored") }]
    : [
        { label: "Open responses", shortcut: "R", onSelect: () => router.push(`/forms/${formId}/responses`) },
        ...(publicUrl
          ? [
              {
                label: "Copy public link",
                onSelect: () => {
                  void navigator.clipboard?.writeText(publicUrl);
                  toast("Link copied");
                },
              },
            ]
          : []),
        { label: "Rename", separatorBefore: true, onSelect: () => setRenaming(true) },
        { label: "Duplicate", shortcut: "⌘D", onSelect: () => run(() => duplicateFormAction(formId), "Form duplicated") },
        { label: "Move to trash", destructive: true, separatorBefore: true, onSelect: () => run(() => trashFormAction(formId), "Moved to trash. You can restore it for 30 days.") },
      ];

  return (
    <>
      <Menu label={`Actions for ${title}`} trigger={<MoreIcon />} items={items} />
      <Dialog open={renaming} onClose={() => setRenaming(false)} labelledBy={`rename-${formId}`} width="min(420px, calc(100% - 32px))">
        <form
          className="p-6"
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const result = await renameFormAction(formId, name);
              if (!result.ok) return setError(result.error);
              setRenaming(false);
              router.refresh();
            });
          }}
        >
          <h2 id={`rename-${formId}`} className="font-serif text-section">
            Rename form
          </h2>
          <div className="mt-4">
            <Label htmlFor={`rename-input-${formId}`}>Name</Label>
            <Input id={`rename-input-${formId}`} value={name} onChange={(e) => setName(e.target.value)} autoFocus aria-invalid={error ? true : undefined} />
            {error ? <p className="mt-1.5 text-[12px] text-error">{error}</p> : null}
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button onClick={() => setRenaming(false)}>Cancel</Button>
            <Button type="submit" variant="primary">
              Rename
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
