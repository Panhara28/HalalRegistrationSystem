# Work Report — 11 November 2026

**Project:** Cambodia Halal Product Technical Standard — Halal Application Form
**Repos:** `halal-application-form-api`, `halal-application-form-external` (applicant app), `halal-application-form-admin` (Ministry app)

> Status: everything below is **committed and pushed to `staging`** in all three repos.
> Tests: API lint, typecheck and format pass; **207 API tests pass**. Both web apps typecheck.
> Not tested in a browser (no browser use this session): everything marked "to check" below.

---

## 1. Today (11 Nov) — what was done

### 1.1 Applicant sign-in with a username
- **Problem found:** the login page asked for a "Username", but the API only signed in with the email, and the register form's username was never saved. Logging in with the username gave "Invalid email or password".
- **Fix:** the username is now saved at registration (3–30 characters: letters, numbers, dot, dash, underscore; one per account, capitals ignored). Login accepts the username; accounts made before today (no username) can still type their email in the same field. Capitals and spaces around it no longer matter. The password stays exact.
- Forgot-password's identity check also accepts the registered username.
- Commits: API `bbf3ad4`, applicant `f50893a`. Tests added for registration, login, duplicate and malformed usernames.
- Local only (not committed, `.env` is git-ignored): `AUTH_DEBUG_CODES=true` added to the API's `.env`, so the registration OTP is shown on the OTP screen (no mailer exists yet). Local development only.

### 1.2 Khmer language for the admin dashboard
- Titles, date presets (1 Day … Custom), cards, charts (names, Chart/Table, Bar chart/Donut, table headings), Type of business, Recent Requests table and status badges now follow the language switch.
- Khmer numerals and Khmer month names in Khmer. Commit: admin `926ce41`.
- The Khmer wording was written by me — please review it.

### 1.3 Terms of Agreement — opening paragraph
- Added the title/subtitle as in the original, the paragraph naming party A (the committee) and party B (the certificate holder), and the "both parties agree" line before the articles.
- Party B's name is filled from the form (at submit) or the request (after approval); certificate number and dates stay blank until approval; **party A's address is left dotted** (not known). Commit: applicant `d634832`.

### 1.4 New company size: Micro Enterprise (សហគ្រាសធុនមីក្រូ), 200,000៛
- API: new size with a 200,000៛ fee; re-audit and section amendment cost half (100,000៛); renewal costs the full fee. Unit test added.
- Applicant app: fourth card on the company-size step (2 / 4 columns) and the Khmer notes (កំណត់សម្គាល់) under the cards.
- Admin app: the option appears in the fee picker at Approve.
- Commits: API `6c119bc`, applicant `731ca11`, admin `5c4a41b`.

### 1.5 Auto-save for the certificate form
- Typed input, uploaded-file references, company size and the open section are kept in the browser a moment after each change.
- A refresh restores it by itself; opening the form later shows a "Restore / Discard" notice. Cleared on Save Draft, submit and Discard; kept 7 days.
- Applies to the halal certificate form (new, renewal, amendment, resubmit) only. Commit: applicant `53d2ffd`.
- Server drafts were deliberately not used: a renewal/amendment draft locks the approved certificate.

### 1.6 Checks and answers
- Address data: 25 provinces, 197 districts, 1,646 communes, 14,372 villages — every parent link and code is consistent, no orphans or duplicates; the address picker only lists children of what was chosen above.
- "Phum 1, 2, 3 …": 54 villages (mostly Phnom Penh and Preah Sihanouk) are officially named by number only. Not a data error.
- Services (API 4000, applicant 3000, admin 3001) were started several times; all answered 200.

---

## 2. Since the last report (9–10 Nov) — already pushed

- **Signature and Seal** (admin sidebar dropdown: Add Signature / Add Seal): name chosen from a users drop-down, image upload, generated ID (SS-0001 …), created by / updated by. Commits: API `907db30`, admin `fb9f18e`.
- **Stamps on the certificate:** the President of HICIRAC's and the Minister's seal and signature are drawn over the text once each has approved, with their printed names (title, colour, Khmer Muol Light). Seals are also on every annex page.
- **Annexes:** one annex per approved amendment (Annex 2, 3, …); a renewal folds all amendment products into one annex. Annex 2 lists brand, Khmer and Latin names. Download Certificate gives one PDF (certificate + Annex 1 + Annex 2…).
- **Amendment flow:** expert decides with per-product tick/X, Onsite Audit, paid Re-Onsite Audit (50%, auto-reject after 7 days), approval justification; the request page shows the amendment's products together with the certificate's; products the expert fails drop out.
- Certificate product table split into Brand / Khmer / Latin columns.

---

## 3. To check (not seen in a browser)

1. Real signature and seal images on a certificate (use PNGs with a transparent background; a solid white background will look like a white box).
2. Auto-save: refresh a half-filled form; open it again later and use Restore / Discard.
3. Username login and registration end to end.
4. The Micro card layout and the notes under the cards.
5. The Khmer dashboard (and the Khmer wording).
6. The Terms of Agreement opening paragraph (Khmer transcribed from an image — proofread against the original).

## 4. Known gaps / follow-ups

1. **Certificate validity uses a removed field.** Every certificate currently gets 2 years; a Slaughterhouse (1 year) is not detected. This also affects the Terms of Agreement dates. *(Recommended next fix.)*
2. Admin Reports tab "Business Type" column, sort and filter read the same removed field.
3. Terms of Agreement Khmer needs proofreading; party A's address is missing.
4. Signature and Seal: admin only; no delete button yet.
5. The Terms of Agreement button exists only on the applicant page.
6. Original to-do items still unclear: "1 more big mail", Approval/Waiting rows in History, "take back the 3 certificate statuses".
7. Admin print preview shows amendment products in one combined cell.

## 5. Not in the commits

- `AGENTS.md` in the admin app (rewritten by Next.js on its own).
- `AUTH_DEBUG_CODES=true` in the API `.env` (local, git-ignored).
