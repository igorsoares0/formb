import type { CSSProperties, ReactNode } from "react";
import type { FormDocument } from "@formline/form-core/runtime";
import { Media } from "./Media";

/**
 * Classic pages with a cover photo: the photo fills one half edge to edge, the form the other.
 * On narrow screens the photo moves to the top. Without a cover, renders the children as is.
 */
export function CoverFrame({ form, children }: { form: FormDocument; children: ReactNode }) {
  const cover = form.page?.cover;
  if (!cover) return <>{children}</>;
  const [x, y] = cover.focalPoint ?? [0.5, 0.5];
  return (
    <div className="fl-split" data-side={cover.side}>
      <div className="fl-cover" style={{ "--fl-cover-position": `${Math.round(x * 100)}% ${Math.round(y * 100)}%` } as CSSProperties}>
        <Media media={cover.media} />
      </div>
      <div className="fl-split-main">{children}</div>
    </div>
  );
}
