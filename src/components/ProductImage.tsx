"use client";

import NextImage, { type ImageLoader } from "next/image";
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

export function ProductImage({ image, alt = image.alt, sizes, priority = false, className }: ProductImageProps) {
  const url = new URL(image.url);
  return (
    <NextImage
      src={image.url}
      alt={alt}
      width={image.width}
      height={image.height}
      sizes={sizes}
      loader={url.hostname === "images.unsplash.com" ? unsplashLoader(image) : undefined}
      unoptimized={url.pathname.endsWith(".svg")}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      className={className}
    />
  );
}
