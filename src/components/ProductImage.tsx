"use client";

import NextImage, { type ImageLoader } from "next/image";
import { useState } from "react";
import { isTraversing } from "./ScrollMemory";
import type { Image } from "@/lib/api/types";

interface ProductImageProps {
  image: Image;
  /** Defaults to the backend's alt text. Pass "" where the product name is already next to the image. */
  alt?: string;
  sizes: string;
  /** The page's LCP image: eager with high fetch priority. */
  priority?: boolean;
  className?: string;
}

/**
 * Unsplash's guidelines ask apps to hotlink its CDN, which resizes on its own (imgix parameters).
 * So the browser asks Unsplash for each srcset width, cropped to the image's aspect ratio, instead of the Next optimizer.
 */
function unsplashLoader(image: Image): ImageLoader {
  return ({ src, width, quality }) => {
    const url = new URL(src);
    url.searchParams.set("w", String(width));
    url.searchParams.set("h", String(Math.round((width * image.height) / image.width)));
    url.searchParams.set("q", String(quality ?? 75));
    return url.href;
  };
}

/** The file each photo actually showed (its srcset pick), by the photo's URL, for the page's lifetime. */
const shown = new Map<string, string>();

export function ProductImage({ image, alt = image.alt, sizes, priority = false, className }: ProductImageProps) {
  const url = new URL(image.url);
  // Back or forward redraws the page with new <img> elements. With a srcset the browser picks a candidate again
  // before it uses even a cached file, and Safari paints the grey ground for a frame or more meanwhile: a blink.
  // An <img> with a plain src that the document has already loaded is complete at once (the HTML spec's list of
  // available images), so a photo shown before comes back as that exact file, decoded with the frame. A first
  // visit, and a photo never shown, keep the srcset and async decoding, so scrolling never waits on one.
  const [returning] = useState(() => (isTraversing() ? (shown.get(image.url) ?? null) : null));
  const traversing = useState(isTraversing)[0];
  return (
    <NextImage
      src={returning ?? image.url}
      alt={alt}
      width={image.width}
      height={image.height}
      sizes={returning ? undefined : sizes}
      loader={returning === null && url.hostname === "images.unsplash.com" ? unsplashLoader(image) : undefined}
      unoptimized={returning !== null || url.pathname.endsWith(".svg")}
      loading={priority || returning ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding={traversing ? "sync" : "async"}
      onLoad={(event) => shown.set(image.url, event.currentTarget.currentSrc)}
      // A photo that finished before the page hydrated fires no onLoad that React hears, so it is noted on mount.
      ref={(img) => {
        if (img?.complete && img.naturalWidth > 0) shown.set(image.url, img.currentSrc);
      }}
      className={className}
    />
  );
}
