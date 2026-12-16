"use client";

import { Play } from "lucide-react";
import { usePick } from "@/components/site/lang-text";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ImageSlot } from "@/components/site/image-slot";

type VideoCardProps = {
  title: string;
  thumb: string | null;
  /** Video file; without one the card shows but does not open. */
  src: string | null;
  index: number;
  /** "row": small thumbnail on the left with the title beside it. */
  layout?: "stacked" | "row";
};

function Thumbnail({ thumb, index }: { thumb: string | null; index: number }) {
  return (
    <span className="relative block aspect-[16/9] w-full overflow-hidden bg-brand-soft">
      <ImageSlot src={thumb} alt={`Video thumbnail ${index + 1}`} sizes="(min-width:1024px) 400px, 100vw" />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-white shadow-lg ring-4 ring-white/50 transition group-hover:scale-110">
          <Play className="ml-0.5 size-5 fill-brand-dark text-brand-dark" />
        </span>
      </span>
    </span>
  );
}

export function VideoCard({ title, thumb, src, index, layout = "stacked" }: VideoCardProps) {
  const pick = usePick();
  const row = layout === "row";
  const caption = (
    <span
      className={
        row
          ? "block min-w-0 flex-1 text-left text-[17px] leading-8 text-brand group-hover:underline sm:text-[20px] sm:leading-9"
          : "mt-2 block text-left text-[20px] leading-9 text-brand group-hover:underline"
      }
    >
      {title}
    </span>
  );
  const picture = row ? (
    <span className="block w-[45%] shrink-0 overflow-hidden rounded-sm sm:w-[200px] lg:w-[170px] xl:w-[230px] 2xl:w-[270px]">
      <Thumbnail thumb={thumb} index={index} />
    </span>
  ) : (
    <Thumbnail thumb={thumb} index={index} />
  );
  const shape = row ? "group flex w-full items-center gap-3 sm:gap-4" : "group block w-full";

  if (!src) {
    return (
      <div className={shape}>
        {picture}
        {caption}
      </div>
    );
  }

  return (
    <Dialog>
      <DialogTrigger className={`${shape} cursor-pointer text-left`} aria-label={`${pick("ចាក់វីដេអូ", "Play video")}: ${title}`}>
        {picture}
        {caption}
      </DialogTrigger>
      <DialogContent className="gap-3 bg-black p-0 sm:max-w-4xl [&_[data-slot=dialog-close]]:z-10 [&_[data-slot=dialog-close]]:bg-black/60 [&_[data-slot=dialog-close]]:text-white">
        <DialogTitle className="sr-only">{title}</DialogTitle>
        {/* Mounted only while open, so closing the dialog stops playback. */}
        <video
          src={src}
          poster={thumb ?? undefined}
          controls
          autoPlay
          playsInline
          preload="metadata"
          className="aspect-video w-full rounded-xl bg-black"
        />
      </DialogContent>
    </Dialog>
  );
}
