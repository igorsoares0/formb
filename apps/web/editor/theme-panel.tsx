"use client";

import { FONTS, GALLERY_THEMES, getThemePreset, isThemeCustomized, themeToCssVars, type ThemePreset } from "@formline/form-core";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { useEditor } from "./context";
import { FieldRow, ProBadge, Section, inputClass } from "./panel-ui";
import { PagePanel } from "./page-panel";
import { PhotoPanel } from "./photo-panel";
import { UploadButton } from "./upload-button";

function ThemeCard({ preset, selected, locked, onPick }: { preset: ThemePreset; selected: boolean; locked: boolean; onPick: () => void }) {
  const vars = themeToCssVars(preset);
  return (
    <button type="button" onClick={onPick} aria-pressed={selected} className="flex flex-col gap-1.5 text-left" aria-label={`${preset.id} theme${locked ? " (Pro)" : ""}`}>
      <span
        className={`flex h-[108px] w-full flex-col justify-between rounded-[7px] p-3 ${selected ? "outline-2 outline-offset-2 outline-green" : "outline-1 outline-rule"}`}
        style={{
          background: vars["--fl-bg"],
          // Image themes show their picture under the same wash as the form.
          backgroundImage: vars["--fl-bg-image"] && preset.background.type === "image" ? `linear-gradient(90deg, ${preset.background.overlay?.color ?? "#000"}D9, ${preset.background.overlay?.color ?? "#000"}33), ${vars["--fl-bg-image"]}` : undefined,
          backgroundSize: "cover",
          backgroundPosition: vars["--fl-bg-position"],
          color: vars["--fl-text"],
          outlineStyle: "solid",
        }}
      >
        <span style={{ fontFamily: vars["--fl-font-display"], fontSize: 22, lineHeight: 1 }}>Aa</span>
        <span className="flex flex-col gap-1">
          <span className="h-2 w-3/4" style={{ background: `color-mix(in srgb, ${vars["--fl-accent"]} 25%, transparent)`, borderRadius: preset.radius }} />
          <span className="h-2 w-1/2" style={{ background: vars["--fl-accent"], borderRadius: preset.radius }} />
        </span>
      </span>
      <span className="flex items-center justify-between text-caption">
        <span className="capitalize">{preset.id}</span>
        {locked ? <ProBadge /> : <span className="font-mono text-[10.5px] text-ink-3">{preset.tier === "free" ? "FREE" : ""}</span>}
      </span>
    </button>
  );
}

const COLOR_FIELDS = [
  ["background", "Background"],
  ["text", "Text"],
  ["secondary", "Secondary"],
  ["accent", "Accent"],
  ["accentText", "On accent"],
  ["surface", "Surface"],
] as const;

export function ThemePanel({ isPro }: { isPro: boolean }) {
  const theme = useEditor((s) => s.doc.theme);
  const doc = useEditor((s) => s.doc);
  const setThemePreset = useEditor((s) => s.setThemePreset);
  const updateTheme = useEditor((s) => s.updateTheme);
  const preset = getThemePreset(theme.id);
  const customized = isThemeCustomized(doc);

  return (
    <>
      <Section title="Theme" action={customized ? <button type="button" className="text-caption text-ink-2 hover:text-ink" onClick={() => setThemePreset(theme.id)}>Reset</button> : undefined}>
        <div className="grid grid-cols-2 gap-3">
          {GALLERY_THEMES.map((p) => (
            <ThemeCard key={p.id} preset={p} selected={theme.id === p.id} locked={p.tier === "pro" && !isPro} onPick={() => setThemePreset(p.id)} />
          ))}
        </div>
        {!isPro && preset?.tier === "pro" ? (
          <p className="rounded-control bg-warning-tint px-2.5 py-2 text-caption text-warning">
            Pro theme: preview it freely; publishing needs Pro.{" "}
            <a href="/settings#billing" className="font-medium underline">
              Upgrade
            </a>
          </p>
        ) : null}
      </Section>
      <Section title={`Customise ${theme.id}`} action={isPro ? undefined : <ProBadge />}>
        <fieldset disabled={!isPro} className="flex flex-col gap-3 disabled:opacity-60">
          <div className="grid grid-cols-3 gap-2">
            {COLOR_FIELDS.map(([key, label]) => (
              <FieldRow key={key} label={label}>
                {(id) => (
                  <input
                    id={id}
                    type="color"
                    className="h-8 w-full cursor-pointer rounded-control border border-field-line bg-surface p-0.5"
                    value={/^#[0-9a-f]{6}$/i.test(theme.colors[key]) ? theme.colors[key] : "#000000"}
                    onChange={(e) => updateTheme((t) => void (t.colors[key] = e.target.value), `color:${key}`)}
                  />
                )}
              </FieldRow>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <FieldRow label="Titles">
              {(id) => (
                <Select id={id} value={theme.fonts.display} onChange={(e) => updateTheme((t) => void (t.fonts.display = e.target.value))}>
                  {FONTS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </Select>
              )}
            </FieldRow>
            <FieldRow label="Text">
              {(id) => (
                <Select id={id} value={theme.fonts.body} onChange={(e) => updateTheme((t) => void (t.fonts.body = e.target.value))}>
                  {FONTS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </Select>
              )}
            </FieldRow>
          </div>
          <Segmented
            label="Field style"
            value={theme.fieldStyle}
            onChange={(v) => updateTheme((t) => void (t.fieldStyle = v))}
            options={[
              { value: "underline", label: "Underline" },
              { value: "outline", label: "Outline" },
              { value: "filled", label: "Filled" },
            ]}
          />
          <Segmented
            label="Choice style"
            value={theme.choiceStyle}
            onChange={(v) => updateTheme((t) => void (t.choiceStyle = v))}
            options={[
              { value: "boxed", label: "Boxed" },
              { value: "ruled", label: "Ruled" },
              { value: "tinted", label: "Tinted" },
            ]}
          />
          <FieldRow label={`Corners · ${theme.radius}px`}>
            {(id) => <input id={id} type="range" min={0} max={16} value={theme.radius} onChange={(e) => updateTheme((t) => void (t.radius = Number(e.target.value)), "radius")} className="accent-green" />}
          </FieldRow>
          <Segmented
            label="Title case"
            value={theme.typography?.titleCase ?? "normal"}
            onChange={(v) => updateTheme((t) => void (t.typography = { ...t.typography, titleCase: v }))}
            options={[
              { value: "normal", label: "Aa" },
              { value: "uppercase", label: "AA" },
            ]}
          />
          <FieldRow label={`Title letter spacing · ${theme.typography?.titleTracking ?? 0}em`}>
            {(id) => <input id={id} type="range" min={-0.03} max={0.2} step={0.01} value={theme.typography?.titleTracking ?? 0} onChange={(e) => updateTheme((t) => void (t.typography = { titleCase: "normal", ...t.typography, titleTracking: Number(e.target.value) }), "tracking")} className="accent-green" />}
          </FieldRow>
          <FieldRow label="Title weight">
            {(id) => (
              <Select
                id={id}
                value={String(theme.typography?.titleWeight ?? "")}
                onChange={(e) =>
                  updateTheme((t) => {
                    const weight = e.target.value ? Number(e.target.value) : undefined;
                    t.typography = { titleCase: "normal", ...t.typography, titleWeight: weight };
                  })
                }
              >
                <option value="">Font default</option>
                <option value="300">Light</option>
                <option value="400">Regular</option>
                <option value="500">Medium</option>
                <option value="700">Bold</option>
              </Select>
            )}
          </FieldRow>
          <Segmented
            label="Button"
            value={theme.button?.align ?? "start"}
            onChange={(v) => updateTheme((t) => void (t.button = { case: "normal", size: "md", ...t.button, align: v }))}
            options={[
              { value: "start", label: "Left" },
              { value: "center", label: "Centre" },
              { value: "stretch", label: "Full" },
            ]}
          />
          <Segmented
            label="Button size"
            value={theme.button?.size ?? "md"}
            onChange={(v) => updateTheme((t) => void (t.button = { case: "normal", align: "start", ...t.button, size: v }))}
            options={[
              { value: "sm", label: "S" },
              { value: "md", label: "M" },
              { value: "lg", label: "L" },
            ]}
          />
          <Segmented
            label="Button case"
            value={theme.button?.case ?? "normal"}
            onChange={(v) => updateTheme((t) => void (t.button = { align: "start", size: "md", ...t.button, case: v }))}
            options={[
              { value: "normal", label: "Aa" },
              { value: "uppercase", label: "AA" },
            ]}
          />
          <Segmented
            label="Field border"
            value={theme.fields?.borderColor ?? "soft"}
            onChange={(v) => updateTheme((t) => void (t.fields = { borderWidth: 1, ...t.fields, borderColor: v }))}
            options={[
              { value: "soft", label: "Soft" },
              { value: "text", label: "Text colour" },
            ]}
          />
          {theme.background.type === "image" && theme.background.image ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-caption font-medium text-ink">Background photo</span>
              <PhotoPanel theme={theme} />
            </div>
          ) : (
          <FieldRow label="Background image">
            {(id) => (
              <div className="flex items-start gap-2">
              <input
                id={id}
                className={inputClass}
                placeholder="https://…"
                value={theme.background.type === "image" ? (theme.background.image ?? "") : ""}
                onChange={(e) =>
                  updateTheme((t) => {
                    const url = e.target.value.trim();
                    if (url) t.background = { ...t.background, type: "image", image: url, overlay: t.background.overlay ?? { color: t.colors.background, opacity: 0.6, direction: "text-side", minContrast: 4.5 } };
                    else t.background = { type: "color" };
                  }, "bg-image")
                }
              />
              {isPro ? (
                <UploadButton
                  accept="image/png,image/jpeg,image/webp,image/avif"
                  onUploaded={(m) =>
                    updateTheme((t) => {
                      t.background = { ...t.background, type: "image", image: m.url, overlay: t.background.overlay ?? { color: t.colors.background, opacity: 0.6, direction: "text-side", minContrast: 4.5 } };
                    })
                  }
                />
              ) : null}
              </div>
            )}
          </FieldRow>
          )}
          <FieldRow label="Logo">
            {(id) => (
              <div className="flex items-start gap-2">
                <input id={id} className={inputClass} placeholder="https://…" value={theme.logo ?? ""} onChange={(e) => updateTheme((t) => void (t.logo = e.target.value.trim() || undefined), "logo")} />
                {isPro ? <UploadButton accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onUploaded={(m) => updateTheme((t) => void (t.logo = m.url))} /> : null}
              </div>
            )}
          </FieldRow>
        </fieldset>
        {!isPro ? (
          <p className="text-caption text-ink-2">
            Custom colours, fonts, backgrounds and a logo come with Pro.{" "}
            <a href="/settings#billing" className="font-medium text-green underline-offset-2 hover:underline">
              Upgrade
            </a>
          </p>
        ) : null}
      </Section>
      <PagePanel />
    </>
  );
}
