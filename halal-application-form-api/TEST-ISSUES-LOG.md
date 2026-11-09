# Halal Application Form — Test Session Issue Log

**Date:** 2026-08-29
**Tester:** Claude (browser automation via Claude-in-Chrome)
**Scope:** End-to-end smoke test of the three apps running locally.
**Status:** All 10 issues below were **fixed and re-verified in the browser** (see "Fix log"). A second round of requested changes (2026-08-30) and a **full end-to-end re-verification pass** are documented in the two sections at the bottom.

## Environment under test

| App | URL | Notes |
|-----|-----|-------|
| API (`halal-application-form-api`) | http://localhost:4000 | `.env` created from `.env.example`; MongoDB `halal_application_form` on localhost:27017; DB seeded via `pnpm seed` |
| External applicant app (`halal-application-form-external`) | http://localhost:3001 | `pnpm dev -p 3001` |
| Admin console (`halal-application-form-admin`) | http://localhost:3002 | `pnpm dev -p 3002` (`.env.local` → `NEXT_PUBLIC_API_URL=http://localhost:4000/v1`); port 3000 was already in use on this machine |

Seed accounts used: applicant `applicant@example.com` / `Passw0rd!`; admin `admin@gmail.com` / `123123`.

## What was exercised (all worked end-to-end)

- Applicant login, language toggle (KH/EN).
- New Halal Certificate request: 7-step wizard, "Auto-fill fake data", **Save Draft**, reopen draft (`?draft=<id>` hydrates correctly), **Submit** (both draft→submit and direct submit).
- Applicant registration → OTP verification → auto-login.
- Admin: Requests list, request detail, **Allocate** (to department), **Assign** (to officer), **Approve**, **Return**, **Reject**, Activity timeline.
- Applicant sees status change to `APPROVED` / `RETURNED` / `REJECTED`; **Edit & Resubmit** from a returned request works (`RETURNED` → `REQUEST`); a `REJECTED` request is terminal (no resubmit, correct).
- Admin Dashboard counters, Reports, External Users, Administrators (Admin/Reviewer/All filter — all 6 seeded staff present), Role & Permission, Activities Log (all 4 actions logged with notes).
- No JS console errors on either front-end; no errors in the API log during the whole session.

---

## Issues found

### 1. Applicant never sees the reviewer's remark / return reason  — **High (functional gap)**

When the admin **Returns** a request with a required remark (e.g. *"Missing supporting documents. Please attach business license and resubmit."*), the applicant's request detail page shows only:

> "This request was returned — please review and resubmit."

The actual remark is **not displayed anywhere** on the applicant side. The applicant has no way to know *why* it was returned. Same for Approve/Allocate/Assign remarks.

- Applicant "Activity Log" panel only ever shows two entries: **"Request created"** and **"Last updated"**. It does not surface the allocate / assign / return / approve events that the admin "Activity timeline" shows.
- Repro: submit a request → admin Return with a remark → open the request as the applicant.

### 2. "Reject" button is hidden at the bottom of the record-info tab — **Medium (UX)**

`Allocate | Assign | Return | Approve` all sit in the sticky action bar at the top of the request-detail page. **Reject does not** — it's a lone red button rendered at the very bottom of the "Record information" tab, below all 7 sections (`record-detail.tsx:500`). A reviewer scanning the action bar would reasonably conclude Reject doesn't exist (it's why it was missed on the first pass of this test). Reject works correctly once found: sets status `REJECTED`, terminal state, `"No actions available (REJECTED)"`, applicant gets no resubmit option.

### 3. Applicant "Last updated" timestamp is stale after resubmit — **Medium (intermittent)**

Request `HAL-REQ-2026-0002`: created 11:26 → returned 11:27 → **Edit & Resubmit ~11:28**. Right after the resubmit the applicant detail page still showed **"Last updated 11:27 AM"** (the return time). Admin dashboard counters *did* update correctly (Returned→Request), so the write happened. Later actions on the same record (Reject at 11:34) *did* show the correct "Last updated 11:34 AM", so this looks like a stale-cache / client-not-refetching issue on the resubmit path specifically rather than a missing DB write.

### 4. "Remark" is mandatory on every admin action modal but never marked required — **Medium (UX)**

Allocate / Assign / Approve / Return modals all keep their primary button **disabled until the Remark textarea is non-empty**. The "Remark" label has no asterisk, no "required" hint, and no validation message — the button just silently stays greyed out. Users will think the button is broken. (Allocate also needs a department selected; Assign needs an officer selected — those at least have "Select…" placeholders.)

### 5. Debug OTP is exposed in the URL and pre-filled into the form — **Medium (security / pre-prod)**

After registration the app redirects to
`/en/auth/otp?email=<email>&debug_otp=297866`
— the OTP is in the query string, shown in a yellow box on the page (*"Email sending isn't set up yet — for testing, your code is: 297866"*), **and pre-typed into the verification input** so the user can just click Verify. The API returns `otp_debug` in the register response and stores `otp_code` in plaintext.

This is acknowledged in code comments (`register.controller.ts`: *"`otp_debug` … must be removed once real delivery exists"*), logging here as a release blocker: OTP verification currently provides no real protection, and putting the code in the URL leaks it to history/referrer/logs.

### 6. Draft "SUBMITTED AT" column shows a date for un-submitted drafts — **Low**

In the applicant "Application Form Lists" table, a row with status `DRAFT` still shows a date under **"SUBMITTED AT"** (it's showing `createdAt`). A draft has not been submitted, so the column should be blank / "—" until submission.

### 7. No cross-field / range validation on the request form — **Low**

- **Age** accepts `16` (auto-fill value) with no minimum — likely should be 18+ for an authorised company representative.
- Employee counts are internally inconsistent and accepted without warning, e.g. Company Information: *Total Employees 9*, *Muslim 20*, *Non-Muslim 43* (Muslim + Non-Muslim ≫ Total). The "Auto-fill fake data" helper generates these nonsensical combinations, and the form does no `muslim + nonMuslim <= total` check.

### 8. Requests list: count vs. rows mismatch, approved requests disappear — **Medium**

On `/requests` with **Status = All**, the footer reads **"Showing 1 of 2 requests"** but only **one** row is rendered (`HAL-REQ-2026-0002`). `HAL-REQ-2026-0001` (Approved) is not in the list at all. The list appears to filter to a non-terminal subset (`record-list.tsx` has `REQUESTS_ALLOWED = {REQUEST, RETURNED, REJECTED}`) while the total count (2) still counts everything — so the "X of Y" is inconsistent, and there's no way to reach an approved request from this screen (you can still open it by direct URL). Either the count should match the filtered rows, or Approved should be a selectable status here.

### 9. `/role-permission` base route and breadcrumb inconsistency — **Low**

Navigating to `http://localhost:3002/role-permission` renders a blank page briefly, then redirects to `/role-permission/assign`. On that page the **breadcrumb reads "Dashboard / Assign Role"** while the page `<h1>` reads **"Role & Permission"** and the sidebar item is "Role & Permission". Minor routing/labelling mismatch. (The page itself works and even carries a helpful disclaimer that permissions here are not enforced by the API.)

### 10. Auto-fill only populates English fields — **Low (test tooling)**

"Auto-fill fake data" on the request wizard leaves Khmer name fields empty / fills them with the English value (list shows "Sample Company Name" under NAME (KHMER)). Register form's auto-fill does populate Khmer names correctly, so the wizard's helper is just less complete. Only affects testing convenience.

---

## Notes / observations (not bugs)

- API `cors()` is wide-open (`app.use(cors())`) — fine for local dev, revisit before deploy.
- JWT secrets in the API `.env` are still the placeholder `…-change-me` values.
- Request status vocabulary differs between layers: DB/status is `REQUEST`, admin detail header shows `REVIEWING`, applicant shows "waiting to be reviewed". Consistent enough for users but worth aligning.
- Ownership is correctly enforced: logged in as a different applicant, `GET /applications/<other-users-id>` returns "Request not found".

---

## Fix log (2026-08-29, applied after the test above)

All three projects build clean (`pnpm build`) and the fixes were re-verified live in the browser.

| # | Fix | Files touched | Re-verified |
|---|-----|---------------|-------------|
| 1 | Added applicant-facing review timeline endpoint `GET /v1/requests/:id/timeline` (ownership-checked, exposes only action + remark + timestamp — never reviewer identity). `submit()` now also writes a `SUBMIT` tracking row. Applicant "Activity Log" renders the real timeline with the reviewer's remark on each entry. | api: `request.controller.ts`, `request.route.ts`; external: `ApplicationDetail.tsx` | Returned a request with a remark → applicant now sees **"Returned for changes"** + the full remark text in the Activity Log. |
| 2 | Moved the **Reject** button into the top action bar next to Return / Approve (was a lone button buried at the bottom of the record-info tab). | admin: `record-detail.tsx` | Action bar now shows `Allocate Assign … Return Reject Approve`. |
| 3 | Replaced the fragile 2-timestamp "Last updated / Request created" trail with the real tracking timeline (issue 1), so a resubmit shows its own **"Submitted / Resubmitted by applicant"** entry with a real timestamp. | api + external (same as #1); model: added `submitted_at` | Return → Edit & Resubmit → applicant Activity Log shows a fresh 11:59 "Resubmitted" entry above the 11:58 "Returned". |
| 4 | Every admin action modal (Allocate/Assign/Return/Reject/Approve): "Remark" label now has a red `*` and a helper line **"A remark is required before you can <action>."** Department/Officer selects also get a `*`. | admin: `record-detail.tsx` | Reject + Allocate + Approve dialogs all show the asterisk + hint; button stays disabled until filled. |
| 5 | Debug OTP no longer goes in the URL query string and is **not** pre-filled into the input — the register form stashes it in `sessionStorage`, the OTP screen reads it once for the on-page "for testing" hint then clears it. | external: `register-form.tsx`, `otp-form.tsx` | Register → OTP URL is now just `?email=…`; code field starts empty; hint box still shows the code. |
| 6 | Draft "Submitted At" now shows **"–"**. Added a real `submitted_at` field, stamped on first submission (kept on resubmit), returned to both apps; list columns prefer it over `createdAt`. | api: `request.model.ts`, `request.controller.ts`; external: `domain-api.ts`; admin: `record-list.tsx` | DRAFT row shows "–"; an approved row shows the real submission date. |
| 7 | Form validation: `Age` must be 18–120; year-of-establishment 1900–2100; every number field is implicitly ≥ 0; cross-field rule **"Muslim + non-Muslim employees cannot exceed total"** blocks Next/Submit with an inline banner. | external: `halal-cert-fields.ts` (+ admin copy synced), `HalalCertNewForm.tsx` | Age 16 → "Must be at least 18"; total 5 / muslim 15 / non-muslim 20 → red banner and Next is blocked. |
| 8 | `/requests` list: unified the status filter with Applications (added Reviewing/Approved) and removed the client-side row filter that hid approved rows while still counting them. "Showing X of Y" is now consistent. | admin: `record-list.tsx` | Approved request now appears in the list; footer reads "Showing 1 of 1". |
| 9 | `Role & Permission` is now a single flat sidebar item (→ `/role-permission/assign`); breadcrumb label changed from "Assign Role" to **"Role & Permission"** to match the page `<h1>` and the sidebar. | admin: `sidebar.tsx`, `top-nav.tsx` | Breadcrumb, sidebar, and page title all read "Role & Permission"; no blank flash on the normal nav path. |
| 10 | Added an optional **"Company Name (Khmer)"** field to Step 2; the draft's `name_kh` now comes from it (falls back to the English name). Auto-fill populates a Khmer sample and keeps employee counts internally consistent. | external: `halal-cert-fields.ts` (+ admin copy), `HalalCertNewForm.tsx` | Auto-fill → Khmer field = "ក្រុមហ៊ុនសាកល្បង ហាឡាល់"; admin "Name (Local)" column shows Khmer. |

Also fixed in passing (pre-existing `pnpm build` type errors in files already being touched): `domain-api.ts` map-return annotations, `ApplicationDetail.tsx` `unknown`-as-ReactNode guards. Both external and admin now build with zero type errors.

---

## Follow-up changes (2026-08-30)

Requested after the fix log above. All build clean; each verified in the browser.

| # | Change | Files touched | Verified |
|---|--------|---------------|----------|
| A | **Seed reviewer accounts renamed.** `br-officer` / `tso-officer` / `finance-officer` replaced by `halal-officer@gmail.com`, `halal-1-officer@gmail.com`, `halal-2-officer@gmail.com`, plus `moc-officer-1/2@gmail.com` (all password `123123`). Old accounts are `deleteMany`'d on reseed. | api: `seed-bootstrap.ts` | Admin Assign dropdown + Activity timeline show "Halal Officer 1", etc. |
| B | **Draft detail button relabelled.** On a `DRAFT` request the header button now reads **"Request Application"** (km "ដាក់ស្នើពាក្យសុំ") instead of "Edit"; `RETURNED` still shows "Edit & Resubmit". | external: `ApplicationDetail.tsx` | Draft `HAL-REQ-2026-0101` shows "Request Application". |
| C | **Wizard submit button relabelled.** The final-step CTA (`request.submit`) is now **"Request Application"** / "Requesting…" (both `en.json` and `km.json`). next-intl loads messages server-side, so the dev server must be restarted for JSON message edits to take. | external: `messages/en.json`, `messages/km.json` | Last step of the wizard shows "Request Application". |
| D | **Activity Log comment prefix.** Each reviewer remark in the applicant Activity Log now renders as **"Comment: <text>"** (km "មតិយោបល់៖"). `SUBMIT`/resubmit rows carry only a system description, so their note is suppressed (no "Comment:" line on Submitted entries). | external: `ApplicationDetail.tsx` | Return/Approve entries show "Comment: …"; Submitted entries show none. |
| E | **"Edit History" card removed** from the applicant request/application detail page (it only ever said "No edits yet"). Activity Log now stands alone in the right column. Unused `History` icon import dropped. | external: `ApplicationDetail.tsx` | Card gone on every detail page. |
| F | **Toast colour standardisation (admin).** `toast.tsx` `cva` now defines `success` (green), `warning` (amber), `destructive`/`error` (red — softened from a solid fill to a tint to match), `primary` (blue), `default` (neutral). All previously-uncoloured `toast()` calls now pass an explicit variant: success for record actions / role + user CRUD / sign-in-out, `destructive` for the "Error / Failed to…" toasts. | admin: `toast.tsx`, `record-detail.tsx`, `role-permission.tsx`, `role-edit.tsx`, `administrator-detail.tsx`, `create-user.tsx` | Reject/Allocate/Approve toasts render green; error toasts render red. |
| G | **Demo data seeder** — new `pnpm seed:demo` (`src/scripts/seed-demo-requests.ts`). Creates 100 `requests` **and** 100 `applications` owned by `applicant@example.com`, realistic word-based data (company names, Cambodian addresses with real province/district codes, person names, business activities, products, internally-consistent employee splits). Status spread ≈ REQUEST 24 / REVIEWING 22 / APPROVED 22 / DRAFT 14 / RETURNED 11 / REJECTED 7. Builds matching `request-tracking` / `application-tracking` timelines (`SUBMIT → ALLOCATE → ASSIGN → APPROVE/RETURN/REJECT`, each with a remark); APPROVED applications get a real `cert_id` + decision date. `createdAt` spread over ~120 days; single-id / cert-id counters advanced so real submissions continue cleanly. `WIPE=1` clears requests + applications + tracking + counters first; `DEMO_COUNT` / `DEMO_APP_COUNT` override volume. | api: `seed-demo-requests.ts`, `package.json` | Dashboard shows Total Applications 100 / Total Requests 100; lists + Activity/Activities Log populated. |
| H | **Applicant-facing application timeline.** New `GET /v1/applications/:id/timeline` (ownership-checked, action + remark + timestamp only — no reviewer identity), mirroring the request one. `ApplicationDetail.tsx` fetches `/v1/{applications\|requests}/:id/timeline` by `kind` (was `requests`-only). Applications now show the same real review history (Submitted → Allocated → Assigned → Approved/Returned/Rejected) in the applicant Activity Log. Seeder also writes a `SUBMIT` tracking row for every non-draft application. | api: `application.controller.ts`, `application.route.ts`; external: `ApplicationDetail.tsx`; api: `seed-demo-requests.ts` | Opening an approved demo application shows its full comment history. |
| I | **Reports — custom date range.** `/reports` Period dropdown gains **"Custom Range"**; selecting it reveals Start date / End date pickers (native `<input type=date>`, default last 30 days, mutually bounded). Cards, "Total Requests", table, and Excel export all filter to `[start 00:00 … end 23:59:59]` when custom. The standalone `dd/mm/yyyy – dd/mm/yyyy` label line was removed. | admin: `reports.tsx` | Picking "Custom Range" shows the two date fields; cards recalc; label gone. |

---

## Full re-verification pass (2026-08-30, browser)

End-to-end run of the complete request lifecycle plus every admin action, on top of the follow-up changes above. **All passed.**

**Applicant (`:3001`, `applicant@example.com` / `Passw0rd!`)**

- New request wizard — every required field marked `*`.
- Age validation: `16` → red border + "Must be at least 18".
- Auto-fill: populates all 7 steps incl. Khmer company name and internally-consistent employee counts.
- Cross-field validation: Muslim 15 + Non-Muslim 50 vs Total 40 → red banner, **Next blocked**.
- Save Draft → green toast; new row `HAL-REQ-2026-0101`, **Submitted At = "–"**.
- Reopen draft (`?draft=`) → all fields hydrated; Activity Log = "Request created" only.
- Submit ("Request Application" button) → DRAFT → REQUEST; timeline gets a **Submitted** entry (no comment).
- After admin **Return**: status RETURNED, button becomes "Edit & Resubmit", Activity Log shows **"Returned for changes" + the exact reviewer remark**, plus "Assigned to a reviewer" and "Sent to a department for review" with their comments — no reviewer identity exposed.
- **Edit & Resubmit** → status REQUEST; a fresh **"Submitted" entry (2:15 PM)** appears above the "Returned" (2:14 PM) — the old stale-timestamp bug (#3) stays fixed.
- After admin **Approve**: status APPROVED, "This request has been approved.", **no action button** (terminal), full comment history newest-first.
- No "Edit History" card on any detail page; remarks render as "Comment: …"; Submitted entries carry no comment.
- **Application** detail (`?kind=application`) — Activity Log now shows the full review history too (change H).

**Admin (`:3002`, `admin@gmail.com` / `123123`)**

- Opening a REQUEST detail auto-flips **REQUEST → REVIEWING**.
- Action bar: `Allocate · Assign … Return · Reject · Approve` — **Reject sits in the bar** (amber / red / green).
- **Allocate**: Department + Remark both `*`, hint shown, button disabled until filled → green "ALLOCATE successful" toast, department set.
- **Assign**: officer dropdown shows the renamed **"Halal Officer 1"** → green toast, officer set.
- **Return**: remark `*` required → green toast; status RETURNED; "No actions available (RETURNED)".
- Resubmitted record reopens → auto REVIEWING again.
- **Approve**: green toast; status APPROVED; `Approved at` stamped; terminal.
- **Reject** (separate record `HAL-REQ-2026-0034`): green toast; status REJECTED; terminal; applicant gets no resubmit; remark shows on applicant timeline as "Comment: …".
- **Activity timeline** tab: every action with actor + department + comment.
- **Activities Log**: all Allocate/Assign/Return/Reject/Approve rows across records, including the ones just performed.
- **Dashboard**: Total Applications 100 / Total Requests 100+; per-status tiles populated.
- **Reports**: "Custom Range" reveals Start/End date pickers; standalone date label removed; cards recalc on range change.

**Notes**

- Toast colours confirmed: success = green, error = red (admin).
- All three projects `tsc --noEmit` / `pnpm build` clean.
- sonner toasts on the external app pause their auto-dismiss timer while the pointer is over them — a lingering toast during rapid automated clicking is a test artifact, not a user-facing bug.

---

## Re-verification pass (2026-09-02, API + browser)

Full request/approval lifecycle re-run after a fresh server restart.

**Bug found & fixed** — `halal-application-form-api` commit `b794229`:

- **Terminal state was not enforced on the applicant submit endpoints.**
  `POST /v1/requests/:id/submit` and `POST /v1/applications` (submit) set
  `status = REQUEST` unconditionally. Submitting an **APPROVED** or
  **REJECTED** record silently bounced it back into the review queue and
  discarded the decision; REQUEST/REVIEWING records were also re-queueable.
- Fix: both controllers now reject a submit unless the record is `DRAFT`
  (first submission) or `RETURNED` (resubmission after feedback) —
  `"This request can no longer be submitted."`
- Not reachable from the current UI (the submit button only renders for
  DRAFT/RETURNED), but the API was open.

**Scenarios verified (API, `curl`):**

| Scenario | Result |
|---|---|
| Draft → Submit (DRAFT→REQUEST), SUBMIT timeline row, no comment | ✅ |
| Admin GET keeps status REQUEST until an action | ✅ |
| Allocate → dept set, status REVIEWING | ✅ |
| Assign officer→officer, status REVIEWING | ✅ |
| Assign to self → blocked ("You cannot assign a request to yourself.") | ✅ |
| Act on a record assigned to someone else → blocked ("not authorized") | ✅ |
| Return (REVIEWING→RETURNED) with comment on applicant timeline | ✅ |
| Return/Reject/Approve direct from REQUEST → blocked (invalid status) | ✅ |
| Resubmit (RETURNED→REQUEST), `submitted_at` preserved, "Resubmitted" row | ✅ |
| Re-allocate → Approve (REVIEWING→APPROVED), terminal | ✅ |
| Approve/Reject again → blocked | ✅ |
| Reject (REVIEWING→REJECTED), terminal | ✅ |
| Resubmit after APPROVED / REJECTED → blocked *(after fix)* | ✅ |
| Unknown tracking action → "Unknown tracking action" | ✅ |
| Delete a DRAFT → OK | ✅ |

**Browser spot-checks:**

- Admin record detail — action buttons (Allocate/Assign outline, Return amber,
  Reject red, Approve green); Approve dialog requires a remark (button disabled
  until filled); green "APPROVE successful" toast; action bar collapses to
  "No actions available (APPROVED)".
- Admin Activity timeline + Activities Log — per-action colours: SUBMIT/
  ALLOCATE/ASSIGN blue, RETURN orange, REJECT red, APPROVE green; "Comment: …"
  on remarks.
- External applicant Activity Log — SUBMIT rows show **no** "Comment:" line;
  reviewer remarks show "Comment: …"; no "Edit History" card; status banner
  matches (green "This request has been approved.").
- Test records created during this pass were removed; demo dataset restored
  (~100 requests / 100 applications).

---

## Finalization pass for demo + UAT (2026-09-02)

Full re-seed + automated API suite + browser smoke test on branch
`halal-workflow-fixes`. **All green.**

### Builds
| Repo | Check | Result |
|---|---|---|
| halal-application-form-api | `pnpm build` (tsc) | ✅ clean |
| halal-application-form-admin | `pnpm build` (next) | ✅ clean, `/profile` route present |
| halal-application-form-external | `tsc --noEmit` + `pnpm build` | ✅ clean |

### Automated verification — 44/44 passed
`scratchpad/final_verify.py` against a freshly seeded DB:

- **Request lifecycle:** draft → submit (DRAFT→REQUEST) → allocate (→REVIEWING)
  → assign → return (→RETURNED, comment visible to applicant) → resubmit
  (`submitted_at` preserved, "Resubmitted" row) → re-allocate → re-assign →
  approve (→APPROVED). Timeline order exact.
- **Reject path:** allocate → reject (REVIEWING→REJECTED).
- **Guard rails:** approve/reject twice blocked; return/reject/approve from
  REQUEST (not REVIEWING) blocked; resubmit after APPROVED/REJECTED blocked;
  assign-to-self blocked; unknown tracking action rejected; delete DRAFT ok.
- **Department scoping:** reviewer can't assign outside their department;
  reviewer can't act on another department's record; admin can assign
  cross-department.
- **Assign officer picker:** admin sees all officers; reviewer sees only
  their own department's; `?department_id` ignored for reviewers.
- **Notification bell:** admin = all REQUEST; reviewer = department-scoped
  REQUEST+REVIEWING subset; comma-separated status filter works.
- **Applications:** submit → allocate → assign → approve; `cert_id` issued
  on approve; applicant timeline endpoint returns rows.
- **Self-service profile:** GET/PATCH `/admin/profile`, password change
  rejects a wrong current password.

### Browser smoke test (Chrome)
- Admin dashboard: Total 100/100; per-status tiles populated.
- Requests list defaults to the "Request" status filter.
- Opening a REQUEST auto-transitions to REVIEWING and the bell count drops
  by one instantly.
- Sticky full-width action bar; Allocate → "Department of Halal / Office
  1/2/3"; Assign (as admin) lists every officer.
- Approve dialog requires a remark; green "APPROVE successful" toast;
  action bar collapses to "No actions available (APPROVED)".
- Activity timeline colours: SUBMIT slate, ALLOCATE violet (Building icon),
  ASSIGN blue, APPROVE green — badges keep their colour on hover.
- Notification dropdown renders in the reference AdminNotificationBell
  style (round tinted icons, company / reg-no / "Awaiting review · date").
- `/profile` renders full width for both admin and reviewer; editing the
  name updates the nav immediately.
- External applicant view of the approved request: green banner, Activity
  Log shows Approved / Assigned / Sent to a department (violet) / Submitted
  (no "Comment:" line) / Request created.

### Demo data
Re-seeded clean: 100 requests + 100 applications, each
DRAFT 14 / REQUEST 24 / REVIEWING 22 / APPROVED 22 / RETURNED 11 / REJECTED 7.

**Verdict: ready for demo and UAT deployment.**
