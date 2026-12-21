import Image from "next/image";
import { ImageSlot } from "@/components/site/image-slot";
import { siteImages } from "@/lib/site-images";

/** A news picture, always 16:9. Without one: the site's blue with the Halal logo. */
export function NewsImage({
  src,
  alt,
  sizes,
  priority,
  position,
}: {
  src: string | null;
  alt: string;
  sizes?: string;
  priority?: boolean;
  /** CSS object-position, to choose which part of the picture stays when it is cropped. */
  position?: string;
}) {
  return (
    <div className="aspect-[16/9] w-full overflow-hidden">
      {src ? (
        <ImageSlot src={src} alt={alt} sizes={sizes} priority={priority} imgStyle={position ? { objectPosition: position } : undefined} />
      ) : (
        <div className="flex size-full items-center justify-center bg-gradient-to-br from-brand to-brand-dark">
          <span className="relative aspect-square h-3/5 overflow-hidden rounded-full bg-white">
            <Image src={siteImages.halalLogo!} alt={alt} fill sizes="200px" className="object-contain" />
          </span>
        </div>
      )}
    </div>
  );
}
