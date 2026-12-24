/**
 * Every image on the homepage, in one place.
 *
 * `null` renders a labelled placeholder. To use a real image, drop the file in
 * `public/images/` and set its path here, e.g. `mocLogo: "/images/moc-logo.png"`.
 */
export const siteImages = {
  // Header / footer
  mocLogo: "/images/moc-logo.png" as string | null, // Ministry of Commerce round logo
  halalLogo: "/images/halal-logo.png" as string | null, // Cambodia Halal logo
  headerWatermark: "/images/header-bg-v2.jpg" as string | null, // faint Angkor Wat line art behind the header
  footerWatermark: "/images/footer-bg-v3.jpg" as string | null, // faint Angkor Wat line art behind the footer

  // Hero slider, in order (pictures are 3600x1500). null shows a blank slide.
  heroSlides: [
    "/images/hero/slide-1.jpg",
    "/images/hero/slide-2.jpg",
    "/images/hero/slide-3.jpg",
    "/images/hero/slide-4.jpg",
    "/images/hero/slide-5.jpg",
    "/images/hero/slide-6.jpg",
  ] as (string | null)[],

  // "What is Halal?" illustration
  halalIllustration: "/images/what-is-halal.jpg" as string | null,

  // Video thumbnails (right column)
  videoThumbs: ["/images/video-1-thumb-v2.jpg", "/images/video-2-thumb-v2.jpg", "/images/video-3-thumb-v2.jpg"] as (string | null)[],

  // Video files, same order as the thumbnails. Put files in public/videos/.
  videoFiles: [null, null, "/videos/halal-logo-benefits.mp4"] as (string | null)[],

  // Cambodian halal product categories
  // Same image on all four cards, as in the design. Replace per category later.
  productImages: Array.from({ length: 4 }, () => "/images/product.jpg") as (string | null)[],

  // Related documents (law booklets)
  documentImages: [1, 2, 3, 4].map((n) => `/images/document-${n}.jpg`) as (string | null)[],
};
