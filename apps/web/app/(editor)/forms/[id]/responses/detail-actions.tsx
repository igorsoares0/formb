"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { deleteResponsesAction } from "./actions";

export function DeleteResponseButton({ formId, responseId, closeHref }: { formId: string; responseId: string; closeHref: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="h-8 rounded-control border border-error-line bg-surface px-3 text-ui font-medium text-error hover:bg-error hover:text-white disabled:opacity-50"
      onClick={() =>
        startTransition(async () => {
          if (!window.confirm("Delete this response? This can't be undone.")) return;
          const result = await deleteResponsesAction(formId, [responseId]);
          if (!result.ok) return toast(result.error);
          toast("Response deleted");
          router.push(closeHref, { scroll: false });
          router.refresh();
        })
      }
    >
      Delete
    </button>
  );
}
