import { useEffect, useRef, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import {
  BLOG_CARD_IMAGE_SIZES,
  blogImageSources,
} from "@/lib/blogImages";
import { cn } from "@/lib/utils";

type BlogCoverImageProps = {
  src?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  eager?: boolean;
};

export function BlogCoverImage({
  src,
  alt,
  className,
  imgClassName,
  width = 1280,
  height = 720,
  sizes = BLOG_CARD_IMAGE_SIZES,
  priority = false,
  eager = false,
}: BlogCoverImageProps) {
  const sources = blogImageSources(src, sizes);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setLoaded(false);
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [sources?.src]);

  if (!sources) return null;

  return (
    <div className={cn("relative overflow-hidden bg-black/[0.04]", className)}>
      {!loaded ? (
        <Skeleton
          className="absolute inset-0 rounded-none bg-black/[0.07]"
          aria-hidden
        />
      ) : null}
      <picture className="block h-full w-full">
        {sources.webpSrcSet ? (
          <source type="image/webp" srcSet={sources.webpSrcSet} sizes={sources.sizes} />
        ) : null}
        <img
          ref={imgRef}
          src={sources.src}
          alt={alt}
          width={width}
          height={height}
          sizes={sources.sizes}
          loading={priority || eager ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : eager ? "low" : "auto"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={cn(
            "h-full w-full object-cover transition-opacity duration-200",
            loaded ? "opacity-100" : "opacity-0",
            imgClassName,
          )}
        />
      </picture>
    </div>
  );
}
