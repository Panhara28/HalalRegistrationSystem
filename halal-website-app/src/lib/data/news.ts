/** News articles from news.json (official wording; edit the JSON, not the text here). */
import articles from "./news.json";
import { toKhmerDigits } from "@/lib/khmer";

export type NewsArticle = {
  id: number;
  slug: string;
  /** ISO date, e.g. "2026-12-09" */
  date: string;
  location: { km: string; slug: string };
  title: { km: string; en: string };
  body: { km: string[]; en: string[] };
  /** e.g. "/images/news/2026-12-09-preah-sihanouk.jpg"; null shows the placeholder. */
  image: string | null;
  /** More photos for the article page, shown under the main one. */
  images?: string[];
  titleNeedsReview: boolean;
  /** CSS object-position of the cover picture when it is cropped (e.g. "50% 10%" keeps the top). */
  imagePosition?: string;
  /** The large card on the news page. */
  featured?: boolean;
};

/** Newest first. */
export const news: NewsArticle[] = [...(articles as NewsArticle[])].sort((a, b) =>
  b.date.localeCompare(a.date),
);

export const getArticle = (slug: string) => news.find((a) => a.slug === slug);

const KM_DAYS = ["អាទិត្យ", "ចន្ទ", "អង្គារ", "ពុធ", "ព្រហស្បតិ៍", "សុក្រ", "សៅរ៍"];
const KM_MONTHS = ["មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា", "កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The full date and the parts of the homepage date box, in both languages. */
export function newsDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const km = toKhmerDigits;
  return {
    km: {
      long: `ថ្ងៃ${KM_DAYS[weekday]} ទី${km(day)} ខែ${KM_MONTHS[month - 1]} ឆ្នាំ${km(year)}`,
      day: km(String(day).padStart(2, "0")),
      month: KM_MONTHS[month - 1],
      year: km(year),
    },
    en: {
      long: `${day} ${EN_MONTHS[month - 1]} ${year}`,
      day: String(day).padStart(2, "0"),
      month: EN_MONTHS[month - 1].slice(0, 3),
      year: String(year),
    },
  };
}

/** The first ~160 characters of the body, never cutting a Khmer letter cluster in half. */
export function newsExcerpt(article: NewsArticle, length = 160): string {
  const text = article.body.km.join(" ");
  const clusters = Array.from(new Intl.Segmenter("km").segment(text), (s) => s.segment);
  return clusters.length > length ? `${clusters.slice(0, length).join("").trim()}…` : text;
}
