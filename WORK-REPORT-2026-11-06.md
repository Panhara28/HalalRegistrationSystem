# Work Report — 6 November 2026

**Project:** Cambodia Halal Product Technical Standard — Halal Application Form
**Repos:** `halal-application-form-api`, `halal-application-form-external` (applicant app), `halal-application-form-admin` (Ministry app)

> Status: everything below is in the working trees of the three repos. **Nothing is committed or pushed yet.**
> Tests: related API workflow/unit tests pass (last run: 60 tests across the amendment, renewal, approval, report and issue-date suites). All three apps typecheck.

---

## 1. Fees and payment

- **Base fee removed.** The applicant pays only the company-size fee: Small 500,000៛ / Medium 1,000,000៛ / Large 1,500,000៛.
- **Original fee kept for good.** New field `certification_fee_khr`, saved when a new application is paid. Re-audit and amendment payments overwrite `payment_amount`, so it can no longer be used to price later requests (this caused an amendment to be charged 125,000៛).
- **Renewal** is paid first, at the original fee. **Amendment (section 6)** is paid first at half of it.
- **Cancel payment.** The applicant can cancel a renewal/amendment payment (pop-up Cancel, or a "Cancel payment" button on the request page). The request goes back to a draft; no pending payment, no auto-reject timer.
- Migration `20261105000000-certification-fee.js` back-fills the saved fee and repairs wrong amounts on requests still waiting for payment.
- Re-audit fee deadline is 7 days; the Re-Audit button disappears after one re-audit has been used.

## 2. Renewal

- Pay first → admin review → Halal Expert → Oknha Expert → Cabinet (a renewal now starts a fresh Oknha/Cabinet round).
- Step 7 shows the **full 13-point document list**. Required: 5, 6, 8, 9, 11, 12, 13. Documents **1, 2 and 4 are filled in automatically** from the old record.
- Products keep their **old Codex categories** (matched by product name at submit).
- **Old data is kept** in the history entry of each approved change (reference, names, issue date). "View old data" opens it (admin and applicant), including the **old certificate** PDF and the attached files.

## 3. Amendment (section 6 — Type of Business)

- The page `/amend-application` starts as a section 6 amendment once the certificate number is entered. The table is **empty and for adding new products only**.
- **The certificate is not combined with the new products.** It keeps its own product list and its **original issue date**; the new products live only in **Annex 2** and in the history entry. Duplicates are checked against earlier amendments too.
- Approval by the Halal Expert needs an attachment called **Approval justification**.
- Admin Certificates preview: tabs **Certificate | Annex 2**; a certificate that came from an amendment shows **Annex 2 only**. Staff can preview Annex 2 before the Cabinet signs.
- Applicant: Preview/Download Certificate, Download Annex 2, and a **Terms of Agreement** button once approved.

## 4. Terms of Agreement

- On **Submit**, a dialog shows the full agreement (8 articles, Khmer) and replaces the old Declaration box. "Agree & Submit" is enabled only after ticking the box.
- Article 7's dates are **blank at submit**; after the Cabinet approves, the read-only view shows the real dates: from the Cabinet approval day (or the original issue date for amended certificates) to +1 year (Slaughterhouse) or +2 years.
- Text lives in `external/src/lib/agreement-terms.ts`. **Transcribed from scans — needs proofreading** (see §9).

## 5. Return flow

- Return can now be done **per product** (step 6) and **per document** (step 7), with a ✕ to cancel a mark made by mistake. The applicant edits only the returned rows.
- A returned request **never auto-rejects** (the 3-day rule was removed).

## 6. Halal Expert / admin review

- **Codex categories:** admin must pick a category per product and click the blue **Save Draft** before **Approve**; after approval they are locked (API enforces it too).
- Halal Expert **Save Draft** on the Type of Products tab → status `DRAFT_AUDIT`, listed under the sidebar tab **Draft Application** (admin + expert). Attachments are **required** again for Submit Decision and Re-Audit; decision files show below the table with view/download.
- Tab renamed **Type of Products**.

## 7. Dashboard (admin)

- Removed the Drafted, Returned and Update Requested cards, and the Weekly Report.
- Date selector: 1 Day, 7 Days, 30 Days, **3M, 6M, 9M**, 1Y, Custom (5Y removed).
- New **Total Issued Certificates** card with New / Renewal / Amendment counts (each Cabinet signature counted once, by kind).
- New **Type of business** card (approved requests only, counted per product business type, all 9 types listed).
- **Requests by type**: legend names only, hover shows number + %, table keeps both; a button flips donut ↔ **vertical bar chart**.
- Layout: cards + the two charts on the left, Type of business on the right.
- Request kinds are colour-coded: New `#C7EAFB`, Renewal `#C5DE92`, Amendment `#FFFAC2` (list type column, and the open section header on the application form).

## 8. Fixes

- API was not running (login `500` came from the Next.js proxy); started it and documented the dev commands.
- Duplicate React key `Services-0` in the product tables.
- Khmer wording for the Cabinet (គណៈរដ្ឋមន្ត្រី) on the certificate approvals page.
- Wrong amendment fee (see §1); stale amendment tests fixed.

## 9. Known gaps / follow-ups

1. **Certificate validity uses a removed field.** `certificateValidityYears` (API) and the agreement dialog read `tb_business_type`, which no longer exists on new applications (business type is now per product). Every certificate currently gets 2 years; Slaughterhouse (1 year) is not detected. Needs to read the products' business types.
2. **Reports tab "Business Type" column/sort/filter** reads the same removed field, so it is blank for newer requests.
3. **Agreement Khmer text** — proofread, especially clause 1.8, the signer title, and clauses 5.1/5.2.
4. **Renewal prefill** does not carry products that earlier amendments added (they are no longer in the certificate's own list).
5. **Older history entries** (before this work) have no old data / issue date, so no "old certificate" for them.
6. The old "Currently authorized products / Summary of changes" editor still exists for old amendment drafts.
7. Original to-do items **not done**: "1 more big mail" for the applicant, the Approval/Waiting rows in History, and "take back the 3 certificate statuses".
8. Run `npm run check` (lint + typecheck + format) in the API before pushing; a few earlier-edited files were flagged by the formatter.
9. The earlier Onsite-Audit work (yellow status, 3-day audit deadlines, re-audit evidence flow) was reworked upstream by the `staging` pull; the current re-audit rules are the ones in §1.

## 10. Running locally

- API: `cd halal-application-form-api && npm run dev` (port 4000; `pnpm` is not installed — use `npm`).
- Applicant app: `cd halal-application-form-external && npx next dev -p 3000`.
- Admin app: `cd halal-application-form-admin && npx next dev -p 3001`.
- MongoDB on `localhost:27017`. Claude Code may stop background servers when the machine runs low on memory.
