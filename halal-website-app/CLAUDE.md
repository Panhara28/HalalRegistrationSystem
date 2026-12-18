# Halal website (public site) — working notes

Public website of the Cambodia Halal Affairs Department (Ministry of Commerce). Next.js 16 + React 19 +
Tailwind v4. Lives in `halal-website-app/` of the monorepo; the application system (API, applicant app,
admin app) is separate and not needed to run this site.

Read `AGENTS.md` first: this Next.js version has breaking changes, so check
`node_modules/next/dist/docs/` before writing framework code.

## Run and check

- Dev server: `npm run dev -- -p 3002` (http://localhost:3002).
- Before saying a change is done: `npx tsc --noEmit -p .` and `npx eslint src`, then load the page.
- To look at a page without a browser extension, take a screenshot with headless Chrome:
  `chrome.exe --headless=new --window-size=1920,1800 --virtual-time-budget=20000 --screenshot=out.png URL`
- `next dev` may stop on its first start with a security-upgrade notice. Start it again. Do not run
  `next upgrade` unless the user says so.
- Branch: work on `staging`. Do not merge to `main` or deploy unless asked. Commit messages end with the
  `Co-Authored-By` line the user's setup gives.

## Language

- **Khmer is the default and the only language shown for now.** `ENGLISH_ENABLED = false` in
  `src/lib/i18n.tsx` blocks switching to English until the client approves the English wording. The
  language selector still appears. English text is kept in `content-en.ts` and `data/en.ts`; never delete it.
- Text goes through `<L km=… en=… />` or `useContent()` so both languages stay together.
- Khmer text from the client is copied exactly. Do not "fix" spelling or reword it. Article text in
  `src/lib/data/news.json` must never be edited by us.

## Where things are

- `src/app/` pages: home, `products/all`, `products/[id]`, `companies/[slug]`, `services`, `news`,
  `news/[slug]`, `laws`, `about`, `faq`.
- `src/components/site/` shared parts (header, nav, footer, hero slider, news cards, photo dialog, …).
- `src/lib/content.ts` menu items, footer text, hero captions. `src/lib/site-images.ts` image paths
  (hero slides, header and footer backgrounds, logos).
- `src/lib/data/`: `catalog.ts` (products, companies, **services**), `pages.ts` (about, laws),
  `news.json` + `news.ts` (news), `en.ts` (English copies).
- `public/documents/` law and regulation PDFs. `public/images/` pictures.

## Decisions to keep

- **News:** `news.json` is the single source. The big card on `/news` is the article with `"featured": true` (else the newest); the
  other nine are a scrollable list, newest first. Article pages start the text with "(province)៖".
  Photos go in `public/images/news/<slug>/` and are listed in the article's `images` field
  (first photo = `image`).
- **Services page:** `halalServices` in `catalog.ts`, 3 per page. KTI shops share one phone number; their
  map links open Techo International Airport. KFC numbers come from kfc.com.kh/all-store. Each card
  photo opens full size in `PhotoDialog`.
- **Laws page:** two lists with image download buttons. Each link points to a file in `public/documents`.
- **Homepage graphic** (`info-graphic-section.tsx`) is served unoptimized on purpose, because resizing it
  blurs the small text.
- **Hero slider:** six slides, captions in `content.ts`; the caption bar keeps one height on every slide.
- **Product pages:** no "contact" tabs, and company pages have no "popular products" row.

## Gotchas

- Replacing a picture under the same file name keeps showing the old one (browser and Next image
  cache). Use a new file name (`-v2`, `-v3`) and update the path.
- Wide photo strips (services) need a large `sizes` value or they look blurry.
- Do not use Claude in Chrome on this project unless the user allows it.

## Still placeholders (ask the user, never invent)

- Product certificate numbers and validity (`000 000 000`).
- Homepage videos 2 and 3 have thumbnails but no video files.
- Photos for the other news articles and for services page 2 (three KFC branches).
- Phone number for KFC branches is from the official list; confirm if the client gives others.
