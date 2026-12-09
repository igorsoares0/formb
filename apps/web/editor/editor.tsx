"use client";

import "@formline/renderer/styles.css";
import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getThemePreset, themeToCssVars, type FormDocument, type FormIssue } from "@formline/form-core";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { publishAction, unpublishAction } from "@/app/(app)/forms/actions";
import { BlockList } from "./block-list";
import { Canvas } from "./canvas";
import { EditorProvider, useEditor, useEditorStore } from "./context";
import { BackIcon, EyeIcon, GearIcon, RedoIcon, UndoIcon } from "./icons";
import { BlockInspector, EndingInspector, WelcomeInspector } from "./inspector";
import { LogicPanel } from "./logic-panel";
import { PreviewOverlay } from "./preview-overlay";
import { PublishDialog } from "./publish-dialog";
import { SettingsPanel } from "./settings-panel";
import { SlashMenu } from "./slash-menu";
import { ThemePanel } from "./theme-panel";
import { useAutosave, type SaveStatus } from "./use-autosave";
import { HiddenFieldsPanel, VariablesPanel } from "./variables-panel";

export interface EditorProps {
  formId: string;
  initialDoc: FormDocument;
  initialRevision: number;
  status: "DRAFT" | "PUBLISHED" | "CLOSED";
  published: { number: number; draftRevision: number } | null;
  slug: string;
  publicBase: string;
  closesAt: string | null;
  responseLimit: number | null;
  responseCount: number;
  isPro: boolean;
  notifications: { notifyOwner: boolean; confirmRespondent: boolean };
  showBadge: boolean;
  blocked: boolean;
  /** Workspace name shown in the form header, as on the public page. */
  brandName: string | null;
}

export function Editor(props: EditorProps) {
  return (
    <EditorProvider initial={props.initialDoc}>
      <EditorShell {...props} />
    </EditorProvider>
  );
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

const SAVE_LABEL: Record<SaveStatus, string> = { saved: "Saved", saving: "Saving…", offline: "Offline · retrying", error: "Couldn't save" };

function EditorShell(props: EditorProps) {
  const { formId } = props;
  const store = useEditorStore();
  const router = useRouter();
  const toast = useToast();
  const doc = useEditor((s) => s.doc);
  const selection = useEditor((s) => s.selection);
  const panel = useEditor((s) => s.panel);
  const setPanel = useEditor((s) => s.setPanel);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const apply = useEditor((s) => s.apply);
  const { status: saveStatus, revision, issues, flush } = useAutosave(formId, props.initialRevision);

  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [slashOpen, setSlashOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishIssues, setPublishIssues] = useState<FormIssue[]>([]);
  const [live, setLive] = useState(props.status === "PUBLISHED");
  const [published, setPublished] = useState(props.published);
  const [slug, setSlug] = useState(props.slug);
  const [pending, startTransition] = useTransition();

  const changes = live && published ? Math.max(0, revision - published.draftRevision) : null;
  const hasUnpublished = !live || (changes ?? 0) > 0;

  const openSlash = useCallback(() => setSlashOpen(true), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const s = store.getState();
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        s.redo();
      } else if (mod && e.key.toLowerCase() === "d" && s.selection?.kind === "block") {
        e.preventDefault();
        s.duplicate(s.selection.id);
      } else if (mod && e.key === "Backspace" && s.selection?.kind === "block" && !isTyping(e.target)) {
        e.preventDefault();
        s.removeBlock(s.selection.id);
      } else if (e.key === "/" && !mod && !isTyping(e.target)) {
        e.preventDefault();
        setSlashOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [store]);

  const publish = () =>
    startTransition(async () => {
      setPublishIssues([]);
      const saved = await flush();
      if (saved === null) {
        setPublishIssues([{ path: "", message: "The latest changes couldn't be saved. Check your connection." }]);
        setPublishOpen(true);
        return;
      }
      const result = await publishAction(formId);
      if (!result.ok) {
        setPublishIssues(result.issues ?? [{ path: "", message: result.error }]);
        setPublishOpen(true);
        return;
      }
      setLive(true);
      setPublished({ number: result.data.version, draftRevision: saved });
      setPublishOpen(true);
      router.refresh();
    });

  const unpublish = () =>
    startTransition(async () => {
      const result = await unpublishAction(formId);
      if (result.ok) {
        setLive(false);
        setPublishOpen(false);
        toast("Unpublished. Responses are kept.");
      }
    });

  const themeVars = themeToCssVars(doc.theme);
  const selectedBlockId = selection?.kind === "block" ? selection.id : null;

  let rightPanel: React.ReactNode;
  let rightWidth = 304;
  if (panel === "theme") {
    rightPanel = <ThemePanel isPro={props.isPro} />;
    rightWidth = 372;
  } else if (panel === "settings") {
    rightPanel = <SettingsPanel formId={formId} closesAt={props.closesAt} responseLimit={props.responseLimit} notifications={props.notifications} showBadge={props.showBadge} isPro={props.isPro} />;
  } else if (panel === "variables") {
    rightPanel = <VariablesPanel />;
  } else if (panel === "hidden") {
    rightPanel = <HiddenFieldsPanel />;
  } else if (selection?.kind === "welcome") {
    rightPanel = <WelcomeInspector />;
  } else if (selection?.kind === "ending") {
    rightPanel = <EndingInspector endingId={selection.id} />;
  } else if (selectedBlockId) {
    rightPanel = panel === "logic" ? <LogicPanel blockId={selectedBlockId} /> : <BlockInspector blockId={selectedBlockId} />;
    if (panel === "logic") rightWidth = 340;
  }

  const iconButton = "grid size-[30px] place-items-center rounded-control text-ink-2 hover:bg-quiet-hover hover:text-ink disabled:opacity-35 disabled:hover:bg-transparent";

  return (
    <div className="flex h-dvh min-h-0 flex-col">
      {/* Toolbar */}
      <div className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-rule bg-panel px-3">
        <div className="flex min-w-0 items-center gap-2">
          <Link href="/" className={iconButton} aria-label="Back to forms">
            <BackIcon />
          </Link>
          <input
            aria-label="Form name"
            value={doc.title}
            placeholder="Untitled form"
            onChange={(e) => apply((d) => void (d.title = e.target.value), "form-title")}
            className="w-[min(32vw,280px)] truncate rounded-control bg-transparent px-1.5 py-1 font-serif text-[18px] outline-none hover:bg-quiet-hover focus:bg-surface focus:ring-1 focus:ring-green"
          />
          <span role="status" className={`shrink-0 text-caption ${saveStatus === "saved" ? "text-ink-3" : saveStatus === "saving" ? "text-ink-3" : "text-warning"}`} data-testid="save-status">
            {SAVE_LABEL[saveStatus]}
          </span>
          <nav aria-label="Form sections" className="ml-2 hidden items-center gap-1 md:flex">
            <span aria-current="page" className="rounded-control bg-sunken px-2.5 py-1 text-ui font-medium">
              Edit
            </span>
            <Link href={`/forms/${formId}/responses`} className="rounded-control px-2.5 py-1 text-ui text-ink-2 hover:bg-quiet-hover">
              Responses <span className="font-mono text-[11px] tabular">{props.responseCount}</span>
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className={iconButton} aria-label="Undo" title="Undo (⌘Z)" disabled={!canUndo} onClick={() => store.getState().undo()}>
            <UndoIcon />
          </button>
          <button type="button" className={iconButton} aria-label="Redo" title="Redo (⇧⌘Z)" disabled={!canRedo} onClick={() => store.getState().redo()}>
            <RedoIcon />
          </button>
          <button
            type="button"
            aria-pressed={panel === "theme"}
            onClick={() => setPanel(panel === "theme" ? "block" : "theme")}
            className={`flex h-[30px] items-center gap-2 rounded-control px-2 text-ui ${panel === "theme" ? "bg-sunken" : "hover:bg-quiet-hover"}`}
          >
            <span aria-hidden="true" className="size-3.5 rounded-full border border-rule-strong" style={{ background: `linear-gradient(135deg, ${themeVars["--fl-bg"]} 50%, ${themeVars["--fl-accent"]} 50%)` }} />
            <span className="capitalize">{getThemePreset(doc.theme.id)?.id ?? "Theme"}</span>
          </button>
          <button type="button" className={`${iconButton} ${panel === "settings" ? "bg-sunken" : ""}`} aria-label="Form settings" aria-pressed={panel === "settings"} onClick={() => setPanel(panel === "settings" ? "block" : "settings")}>
            <GearIcon />
          </button>
          <div className="hidden lg:block">
            <Segmented
              label="Form mode"
              value={doc.layout}
              onChange={(v) => apply((d) => void (d.layout = v))}
              options={[
                { value: "conversational", label: "Conversational" },
                { value: "classic", label: "Classic" },
              ]}
            />
          </div>
          <div className="hidden xl:block">
            <Segmented
              label="Canvas device"
              value={device}
              onChange={setDevice}
              options={[
                { value: "desktop", label: "Desktop" },
                { value: "mobile", label: "Mobile" },
              ]}
            />
          </div>
          <button type="button" className="flex h-8 items-center gap-1.5 rounded-control border border-control-line bg-surface px-3 text-ui font-medium hover:bg-menu-hover" onClick={() => setPreviewOpen(true)}>
            <EyeIcon /> Test
          </button>
          {live ? (
            <button type="button" className="h-8 rounded-control border border-control-line bg-surface px-3 text-ui font-medium hover:bg-menu-hover" onClick={() => setPublishOpen(true)}>
              Share
            </button>
          ) : null}
          <button
            type="button"
            onClick={publish}
            disabled={pending || (live && !hasUnpublished)}
            className="flex h-8 items-center gap-2 rounded-control border border-green bg-green px-3 text-ui font-medium text-white hover:bg-green-hover disabled:border-[#A9BFB6] disabled:bg-[#A9BFB6]"
          >
            {hasUnpublished ? <span aria-hidden="true" className="size-[7px] rounded-full bg-pending" /> : null}
            {pending ? "Publishing…" : live && !hasUnpublished ? "Published" : "Publish"}
            {live && changes ? <span className="font-mono text-[11px] opacity-80">{changes} change{changes === 1 ? "" : "s"}</span> : null}
          </button>
        </div>
      </div>

      {props.blocked ? (
        <div className="border-b border-error-line bg-error-tint px-4 py-2 text-caption text-error" role="alert">
          This form was taken down after an abuse review, so its public link is offline and it can&apos;t be published. Contact support if you think this is a mistake.
        </div>
      ) : null}
      {issues.length > 0 ? (
        <div className="flex items-center gap-2 border-b border-warning-tint bg-warning-tint px-4 py-1.5 text-caption text-warning" role="status">
          {issues.length} thing{issues.length === 1 ? "" : "s"} to fix before publishing: {issues[0]!.message}
        </div>
      ) : null}

      {/* Panes */}
      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-[252px] shrink-0 border-r border-rule bg-paper md:block">
          <BlockList onAddBlock={openSlash} />
        </aside>
        <Canvas device={device} onAddBlock={openSlash} brandName={props.brandName} />
        <aside aria-label="Properties" className="hidden shrink-0 overflow-auto border-l border-rule bg-panel lg:block" style={{ width: rightWidth }}>
          {selectedBlockId && (panel === "block" || panel === "logic") ? (
            <div role="tablist" aria-label="Block panels" className="flex gap-1 border-b border-rule px-3 pt-3">
              {(["block", "logic"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={panel === p}
                  onClick={() => setPanel(p)}
                  className={`-mb-px border-b-[1.5px] px-2 pb-2 text-ui capitalize ${panel === p ? "border-ink font-medium text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}
                >
                  {p}
                </button>
              ))}
            </div>
          ) : null}
          {rightPanel}
        </aside>
      </div>

      {slashOpen ? (
        <SlashMenu
          onClose={() => setSlashOpen(false)}
          onPick={(type) => {
            setSlashOpen(false);
            const s = store.getState();
            s.addBlock(type, s.selection?.kind === "block" ? s.selection.id : undefined);
          }}
        />
      ) : null}
      {previewOpen ? <PreviewOverlay doc={doc} brandName={props.brandName} onClose={() => setPreviewOpen(false)} /> : null}
      <PublishDialog
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        formId={formId}
        title={doc.title}
        live={live}
        version={published?.number ?? null}
        issues={publishIssues}
        publicBase={props.publicBase}
        slug={slug}
        onSlugChange={setSlug}
        onUnpublish={unpublish}
        closesAt={props.closesAt}
        responseLimit={props.responseLimit}
        layout={doc.layout}
      />
    </div>
  );
}
