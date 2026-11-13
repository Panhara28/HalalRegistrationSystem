# Work Report — 25 September 2026

**Project:** Cambodia Halal Product Technical Standard — Halal Application Form
**Repos:** `halal-application-form-api`, `halal-application-form-external` (applicant app), `halal-application-form-admin` (Ministry app)

---

## 1. Renewal & Amendment — reuse the same Reg. No.

Renewals and amendments no longer create a new record in the Applications list. They run on the approved application itself, keeping its Reg. No.

- Saving a renewal/amendment draft switches the record to **Draft**; **Submit** moves it to **Requested** and it goes through the normal review.
- **Approved** → the change becomes the certificate (renewal replaces the data; amendment applies the product changes).
- **Rejected** (or auto-rejected for non-payment) → the record goes **back to Approved** with its original data.
- **Discard changes** button on a renewal/amendment draft restores the approved record.
- **Renewal & Amendment History** panel (applicant and admin): type, outcome, date.
- Only one renewal/amendment can be in progress per certificate.

## 2. Payment approves automatically

- When a request is paid (applicant **Mark as Paid** or admin **Confirm Payment**) it goes straight to **Approved**.
- No Halal Expert review stage and no expert auto-assignment anymore.

## 3. Inspection Schedules (admin + Halal Expert only)

- **Create Schedule** button on the admin review page (above **Print**).
- Dialog: **1–5 dates & times** (add / remove) + note.
- Every active Halal Expert receives the schedule.
- **Inspection Schedules table** on the review page (Date & time / Note / Action):
  - Expert clicks **Accept** on one date → **Yes / No** confirmation dialog.
  - Accepting fixes the schedule to that date — the other dates are removed.
  - Page shows **"The form has been scheduled"** banner with the date.
  - Admin **Delete** with a confirmation dialog.
- Schedules are internal: reviewers and applicants never see them.

## 4. Halal Expert — Review Queue (read-only)

- `/review-queue` lists every **approved** application that has an inspection schedule, with its dates and the expert's accepted date.
- Experts are **read-only** on requests: action bar hidden and review actions refused by the API.

## 5. Structured Address fields

- Every address (applicant, company, production, packaging, storage) now has:
  **Province/Capital → District/Khan → Commune/Sangkat → Village** (cascading selects) + **Street** + **House/Building No.**
- Shown in a bordered card; lower levels stay grey until the level above is selected; Street and House No. always editable.
- Addresses display as one line in the detail and review pages.

## 6. Full Cambodia Gazetteer

- Imported **25 provinces, 197 districts, 1,646 communes, 14,372 villages** (Khmer + English), source NCDD gazetteer (open MIT dataset).
- Codes normalized; one mis-filed village corrected.
- Load with `npm run seed:gazetteer` (also part of `npm run seed`).

## 7. Admin review page

- **Print** button → **print preview dialog** (details, applicant type, sections 1–6, one column); prints only that content.
- Review page, print preview and product-changes table now show **Khmer** when Khmer is selected (section titles, field names, documents, business types, addresses, buttons).
- Admin field config synced with the applicant app so both use the same Khmer labels.

## 8. Dashboard

- **Weekly Report** cards: **Request / Approved / Rejected** (last 7 days, same rule as the Reports page).

## 9. Wording & form updates (applicant app)

- Section 7 documents: Khmer labels for all 13 items; title → **ឯកសារតម្រូវភ្ជាប់នៅក្នុងពាក្យស្នើសុំ**.
- Section 6 business types: new Khmer labels (សេវាកម្ម, ផលិតផលម្ហូបអាហារ, …).
- Declaration simplified to the checkbox only (removed Signed by / Date / Signature).
- Login page headline split into two lines, certificate name larger.

## 10. Fixes & operations

- Fixed the applicant app crash ("Jest worker encountered 2 child process exceptions") caused by a leftover dev server after low memory.
- Restarted API when admin login showed "Failed to fetch".
- All end-to-end API tests for renewal/amendment, payment, schedules and expert queue pass.

---

## Commits (pushed to `main`)

| Repo | Commit | Summary |
|---|---|---|
| api | `00b5d88` | Renewal/amendment on the certificate record; gazetteer |
| api | `426b466` | Approve on payment; inspection schedules |
| external | `aefa49f` | Structured addresses, in-place renewal/amendment, wording |
| admin | `6de2e91` | Print preview; change history; structured addresses |
| admin | `af7c212` | Inspection schedules, expert queue, Khmer review page, weekly report |

## Notes / follow-ups

- Khmer wording I translated (form titles, some messages) should be checked by the team.
- Gazetteer is a slightly older snapshot (e.g. Phnom Penh shows 12 khans); can be replaced with the latest NCDD export.
- Test record `TEST-CERT-0001` exists in the local database only.
