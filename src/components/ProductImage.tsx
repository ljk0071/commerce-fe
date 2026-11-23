import NextImage from "next/image";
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

export function ProductImage({ image, alt = image.alt, sizes, priority = false, className }: ProductImageProps) {
  return (
    <NextImage
      src={image.url}
      alt={alt}
      width={image.width}
      height={image.height}
      sizes={sizes}
      unoptimized={new URL(image.url).pathname.endsWith(".svg")}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      className={className}
    />
  );
}
