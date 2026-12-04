"use client";

import { useEffect, useRef, useState } from "react";
import type { FormIssue } from "@formline/form-core";
import { saveDraftAction } from "@/app/(app)/forms/actions";
import { useEditorStore } from "./context";

export type SaveStatus = "saved" | "saving" | "offline" | "error";

const DEBOUNCE_MS = 1000;
const RETRY_MS = 5000;

/**
 * Saves the draft one second after the last change (spec: never lose more than a second of
 * editing). Retries while offline and warns before leaving with unsaved changes.
 */
export function useAutosave(formId: string, initialRevision: number) {
  const store = useEditorStore();
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [revision, setRevision] = useState(initialRevision);
  const [issues, setIssues] = useState<FormIssue[]>([]);
  const savedVersion = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    const save = async () => {
      if (inFlight.current) {
        timer.current = setTimeout(save, 300);
        return;
      }
      const { doc, version } = store.getState();
      if (version === savedVersion.current) return;
      inFlight.current = true;
      setStatus("saving");
      try {
        const result = await saveDraftAction(formId, doc);
        if (result.ok) {
          savedVersion.current = version;
          setRevision(result.data.revision);
          setIssues(result.data.issues);
          setStatus(store.getState().version === version ? "saved" : "saving");
        } else {
          setIssues(result.issues ?? []);
          setStatus("error");
        }
      } catch {
        setStatus("offline");
        timer.current = setTimeout(save, RETRY_MS);
      } finally {
        inFlight.current = false;
      }
    };

    const unsubscribe = store.subscribe((state, previous) => {
      if (state.version === previous.version) return;
      setStatus("saving");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(save, DEBOUNCE_MS);
    });
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (store.getState().version !== savedVersion.current) event.preventDefault();
    };
    const onOnline = () => void save();
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("online", onOnline);
    return () => {
      unsubscribe();
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("online", onOnline);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [formId, store]);

  /** Saves immediately (used before publishing). Resolves with the saved revision. */
  const flush = async (): Promise<number | null> => {
    if (timer.current) clearTimeout(timer.current);
    const { doc, version } = store.getState();
    if (version === savedVersion.current) return revision;
    setStatus("saving");
    const result = await saveDraftAction(formId, doc);
    if (!result.ok) {
      setStatus("error");
      setIssues(result.issues ?? []);
      return null;
    }
    savedVersion.current = version;
    setRevision(result.data.revision);
    setIssues(result.data.issues);
    setStatus("saved");
    return result.data.revision;
  };

  return { status, revision, issues, flush };
}
