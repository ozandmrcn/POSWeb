/*
 * Product image with placeholder (item 1.3). Backend imageUrl may be null
 * for most products, so the frame always reserves a 4:3 box (no layout
 * shift) and renders a neutral icon placeholder when there is no image;
 * with an image it fills the same box via next/image. The accessible name
 * comes from the caller's translated alt text in both cases. Errors on
 * async image load are caught to avoid breaking the layout when the
 * bucket is not yet populated.
 */
"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductImage({
  src,
  alt,
  className,
  sizes = "(max-width: 768px) 100vw, 400px",
}: {
  src: string | null;
  alt: string;
  className?: string;
  sizes?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imageFailed = src !== null && failedSrc === src;

  return (
    <div
      role="img"
      aria-label={alt}
      className={cn(
        "relative aspect-[4/3] w-full min-w-0 overflow-hidden rounded-lg bg-muted",
        className,
      )}
    >
      {src && !imageFailed ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes}
          unoptimized={src.startsWith("data:")}
          className="object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center text-muted-foreground"
        >
          <ImageOff className="size-10" />
        </span>
      )}
    </div>
  );
}
