import Image from "next/image";
import { ImagePlus } from "lucide-react";
import { cn } from "@/lib/utils";

type ImageSlotProps = {
  src: string | null | undefined;
  /** Alt text for the real image, also shown on the placeholder. */
  alt: string;
  className?: string;
  imgClassName?: string;
  sizes?: string;
  priority?: boolean;
  fit?: "cover" | "contain";
};

/**
 * Fills its parent (give the parent a size or aspect ratio).
 * Shows a labelled placeholder until a real `src` is provided.
 */
export function ImageSlot({
  src,
  alt,
  className,
  imgClassName,
  sizes = "100vw",
  priority,
  fit = "cover",
}: ImageSlotProps) {
  return (
    <div className={cn("relative size-full overflow-hidden", className)}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className={cn(
            fit === "cover" ? "object-cover" : "object-contain",
            imgClassName,
          )}
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="flex size-full flex-col items-center justify-center gap-1 border-2 border-dashed border-slate-300 bg-slate-100 p-2 text-center text-slate-400"
        >
          <ImagePlus className="size-6 shrink-0" aria-hidden />
          <span className="line-clamp-2 text-[11px] leading-tight">{alt}</span>
        </div>
      )}
    </div>
  );
}
