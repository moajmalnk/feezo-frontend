import { resolveMediaUrl } from "@/lib/media";

export const BLOG_CARD_IMAGE_SIZES =
  "(min-width: 1024px) 360px, (min-width: 640px) 46vw, 100vw";
export const BLOG_COVER_IMAGE_SIZES = "(min-width: 768px) 768px, 100vw";

export type BlogImageSources = {
  src: string;
  webpSrcSet?: string;
  sizes?: string;
};

/** Prefer resized WebP card/cover files for static /blog/*.jpg thumbnails. */
export function blogImageSources(
  url?: string | null,
  sizes: string = BLOG_CARD_IMAGE_SIZES,
): BlogImageSources | null {
  const src = resolveMediaUrl(url);
  if (!src) return null;

  const match = src.match(/^\/blog\/([^/?#]+)\.(jpe?g|png)$/i);
  if (!match) return { src };

  const base = `/blog/${match[1]}`;
  return {
    src,
    webpSrcSet: `${base}-480.webp 480w, ${base}-800.webp 800w, ${base}.webp 1280w`,
    sizes,
  };
}

export function preloadBlogImage(url?: string | null): void {
  if (typeof document === "undefined") return;
  const sources = blogImageSources(url);
  if (!sources) return;
  const href = sources.webpSrcSet
    ? sources.webpSrcSet.split(",")[1]?.trim().split(" ")[0] || sources.src
    : sources.src;
  if (document.querySelector(`link[rel="preload"][as="image"][href="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "image";
  link.href = href;
  if (sources.webpSrcSet) link.type = "image/webp";
  document.head.appendChild(link);
}
