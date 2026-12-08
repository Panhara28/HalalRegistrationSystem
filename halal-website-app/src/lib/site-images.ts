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
  headerWatermark: "/images/header-bg.png" as string | null, // faint Angkor Wat line art behind the header
  footerWatermark: "/images/footer-bg.jpg" as string | null, // faint Angkor Wat line art behind the footer

  // Hero slider (one entry per slide)
  // Only one slide image so far: it is reused for all 7 until the others arrive.
  heroSlides: Array.from({ length: 7 }, () => "/images/hero-slide-1.jpg") as (string | null)[],

  // "What is Halal?" illustration
  halalIllustration: "/images/what-is-halal.jpg" as string | null,

  // Video thumbnails (right column)
  videoThumbs: ["/images/video-1-thumb.jpg", null, null] as (string | null)[],

  // Video files, same order as the thumbnails. Put files in public/videos/.
  videoFiles: ["/videos/halal-logo-benefits.mp4", null, null] as (string | null)[],

  // Latest news thumbnails
  // news-4.jpg is also in public/images, unused until a 4th news item is added.
  newsThumbs: ["/images/news-1.jpg", "/images/news-2.jpg", "/images/news-3.jpg"] as (string | null)[],

  // Cambodian halal product categories
  // Same image on all four cards, as in the design. Replace per category later.
  productImages: Array.from({ length: 4 }, () => "/images/product.jpg") as (string | null)[],

  // Related documents (law booklets)
  documentImages: [1, 2, 3, 4].map((n) => `/images/document-${n}.jpg`) as (string | null)[],
};
