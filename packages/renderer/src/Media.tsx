import type { Media as MediaData } from "@formline/form-core/runtime";

/** Converts YouTube/Vimeo page links into embeddable URLs; returns null for direct files. */
function embedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtube.com") && u.searchParams.get("v")) {
      return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(u.searchParams.get("v")!)}`;
    }
    if (u.hostname === "youtu.be") return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(u.pathname.slice(1))}`;
    if (u.hostname.includes("vimeo.com")) {
      const id = u.pathname.split("/").filter(Boolean).pop();
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

function isSafeUrl(url: string): boolean {
  return /^https?:\/\//i.test(url) || url.startsWith("/");
}

export function Media({ media }: { media: MediaData }) {
  if (!isSafeUrl(media.url)) return null;
  if (media.type === "image") {
    // eslint-disable-next-line @next/next/no-img-element -- author-provided URLs from any host
    return <img src={media.url} alt={media.alt ?? ""} loading="lazy" decoding="async" />;
  }
  const embed = embedUrl(media.url);
  if (embed) {
    return (
      <iframe
        src={embed}
        title={media.alt ?? "Video"}
        allow="autoplay; fullscreen; picture-in-picture"
        allowFullScreen
        loading="lazy"
      />
    );
  }
  return <video src={media.url} controls playsInline preload="metadata" aria-label={media.alt} />;
}
