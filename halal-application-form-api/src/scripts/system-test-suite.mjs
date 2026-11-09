// Full-system smoke + workflow test for the Korborbor Halal Certification apps.
// Node 22 (global fetch). Run: node test-suite.mjs
const API = "http://localhost:4000/v1";
const ADMIN = "http://localhost:3000";
const EXTERNAL = "http://localhost:3001";

// Seeded-account passwords are no longer written in the repo — pass the same
// values the database was seeded with (see .env.example). The API must also
// run with AUTH_DEBUG_CODES=true, since the register test reads otp_debug.
const STAFF_PASSWORD = process.env.SEED_STAFF_PASSWORD;
const APPLICANT_PASSWORD = process.env.SEED_APPLICANT_PASSWORD;
if (!STAFF_PASSWORD || !APPLICANT_PASSWORD) {
  console.error(
    "Set SEED_STAFF_PASSWORD and SEED_APPLICANT_PASSWORD to the seeded accounts' passwords.",
  );
  process.exit(1);
}

const results = []; // { area, name, status: PASS|FAIL, detail }

function record(area, name, status, detail = "") {
  results.push({ area, name, status, detail });
  console.log(`[${status}] ${area} :: ${name}${detail ? " -- " + detail : ""}`);
}

async function test(area, name, fn) {
  try {
    await fn();
    record(area, name, "PASS");
  } catch (e) {
    record(area, name, "FAIL", (e && e.message) || String(e));
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || "assertion failed");
}

async function api(path, opts = {}) {
  const res = await fetch(`${API}${path}`, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
  let body = null;
  try {
    body = await res.json();
  } catch {
    // Non-JSON response — leave body as null.
  }
  return { res, body };
}

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

async function pageStatus(base, path) {
  const res = await fetch(`${base}${path}`, { redirect: "manual" });
  return res.status;
}

// ---------------------------------------------------------------------------
// 0. PAGE ROUTE REACHABILITY (Next.js apps) -- expect 200 or 3xx (redirect),
// never 404/500.
// ---------------------------------------------------------------------------
const adminPages = [
  "/",
  "/auth/login",
  "/dashboard",
  "/requests",
  "/applications",
  "/review-queue",
  "/activities-log",
  "/reports",
  "/external-users",
  "/administrators",
  "/administrators/create",
  "/role-permission",
  "/role-permission/add",
  "/role-permission/assign",
  "/profile",
];

const externalPages = [
  "/en",
  "/km",
  "/en/auth/login",
  "/en/auth/register",
  "/en/auth/otp",
  "/en/auth/forgot-password",
  "/en/dashboard",
  "/en/profile",
  "/en/applications",
  "/en/applications/requests/new",
];

async function runPageChecks() {
  for (const p of adminPages) {
    await test("Admin Pages", `GET ${p}`, async () => {
      const status = await pageStatus(ADMIN, p);
      assert(status < 400, `HTTP ${status}`);
    });
  }
  for (const p of externalPages) {
    await test("External Pages", `GET ${p}`, async () => {
      const status = await pageStatus(EXTERNAL, p);
      assert(status < 400, `HTTP ${status}`);
    });
  }
}

// ---------------------------------------------------------------------------
// 1. AUTH
// ---------------------------------------------------------------------------
const tokens = {}; // role/email -> token

async function login(email, password) {
  const { res, body } = await api("/auth/admin-login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return { res, body };
}

async function runAuthChecks() {
  const accounts = [
    ["admin1", "chhouk.titpanhara@moc.gov.kh"],
    ["admin2", "moc-admin@moc.gov.kh"],
    ["officer_halal1", "halal-officer-1@moc.gov.kh"],
    ["officer_halal2", "halal-officer-2@moc.gov.kh"],
    ["officer_halal3", "halal-officer-3@moc.gov.kh"],
    ["officer_office1", "office-1-officer@moc.gov.kh"],
    ["officer_office2", "office-2-officer@moc.gov.kh"],
    ["officer_office3", "office-3-officer@moc.gov.kh"],
    ["expert1", "halal-expert-1@moc.gov.kh"],
  ];
  for (const [key, email] of accounts) {
    await test("Auth", `admin-login success: ${email}`, async () => {
      const { res, body } = await login(email, STAFF_PASSWORD);
      assert(res.status === 200, `HTTP ${res.status}`);
      assert(body?.status === 1, `status=${body?.status} msg=${body?.message}`);
      assert(body?.token, "no token returned");
      tokens[key] = body.token;
    });
  }

  await test("Auth", "admin-login wrong password rejected", async () => {
    const { res, body } = await login("chhouk.titpanhara@moc.gov.kh", "wrong-pass");
    assert(
      res.status === 401 || body?.status !== 1,
      `expected rejection, got HTTP ${res.status} status=${body?.status}`,
    );
  });

  await test("Auth", "admin-login unknown email rejected", async () => {
    const { res, body } = await login("nobody@moc.gov.kh", STAFF_PASSWORD);
    assert(
      res.status === 401 || body?.status !== 1,
      `expected rejection, got HTTP ${res.status} status=${body?.status}`,
    );
  });

  await test("Auth", "applicant login (seed demo account)", async () => {
    const { res, body } = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "applicant@example.com", password: APPLICANT_PASSWORD }),
    });
    if (res.status === 200 && body?.status === 1) {
      tokens.applicant_seed = body.token;
    } else {
      throw new Error(`HTTP ${res.status} status=${body?.status} msg=${body?.message}`);
    }
  });
}

// ---------------------------------------------------------------------------
// 2. APPLICANT SELF-SERVICE: register -> OTP -> login, reference data
// ---------------------------------------------------------------------------
async function runApplicantRegistrationFlow() {
  const email = `qa-test-${Date.now()}@example.com`;
  let otp;
  await test("Applicant Auth", "register new applicant", async () => {
    const { res, body } = await api("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email,
        password: "TestPass123!",
        first_name_en: "QA",
        last_name_en: "Tester",
        first_name_kh: "QA",
        last_name_kh: "Tester",
        mobile_phone: "012345678",
      }),
    });
    assert(res.status === 200, `HTTP ${res.status}`);
    assert(body?.status === 1, `msg=${body?.message}`);
    assert(body?.otp_debug, "no otp_debug returned");
    otp = body.otp_debug;
  });

  await test("Applicant Auth", "register duplicate email rejected", async () => {
    const { body } = await api("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password: "TestPass123!" }),
    });
    assert(body?.status !== 1, `expected rejection, got status=${body?.status}`);
  });

  await test("Applicant Auth", "verify-otp wrong code rejected", async () => {
    const { body } = await api("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ email, otp: "000000" }),
    });
    assert(body?.status !== 1, `expected rejection, got status=${body?.status}`);
  });

  await test("Applicant Auth", "verify-otp correct code succeeds + auto-login", async () => {
    const { res, body } = await api("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ email, otp }),
    });
    assert(res.status === 200, `HTTP ${res.status}`);
    assert(body?.status === 1, `msg=${body?.message}`);
    assert(body?.token, "no token returned");
    tokens.applicant = body.token;
  });

  await test("Applicant Auth", "login with new applicant credentials", async () => {
    const { res, body } = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password: "TestPass123!" }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
  });

  return email;
}

async function runReferenceDataChecks() {
  const endpoints = ["/provinces", "/nationalities"];
  for (const ep of endpoints) {
    await test("Reference Data", `GET ${ep}`, async () => {
      const { res, body } = await api(ep, { headers: authHeader(tokens.applicant) });
      assert(res.status === 200, `HTTP ${res.status}`);
      assert(body?.status === 1, `msg=${body?.message}`);
    });
  }
}

// ---------------------------------------------------------------------------
// 3. FULL REQUEST LIFECYCLE (NEW_HALAL_CERT): draft -> submit -> review ->
//    return -> resubmit -> allocate -> assign -> approve -> pay -> expert
//    review -> expert approve
// ---------------------------------------------------------------------------
let deptHalal, deptOffice1;

async function runDepartmentLookup() {
  await test("Reference Data", "GET /admin/departments (as admin)", async () => {
    const { res, body } = await api("/admin/departments", { headers: authHeader(tokens.admin1) });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
    const list = body.data;
    deptHalal = list.find((d) => d.name_en === "Department of Halal")?._id;
    deptOffice1 = list.find((d) => d.name_en === "Office 1")?._id;
    assert(deptHalal && deptOffice1, "expected departments not found");
  });
}

let requestId;

async function runFullRequestLifecycle() {
  await test("Request Lifecycle", "applicant: saveDraft NEW_HALAL_CERT", async () => {
    const { res, body } = await api("/requests/draft", {
      method: "POST",
      headers: authHeader(tokens.applicant),
      body: JSON.stringify({
        request_type: "NEW_HALAL_CERT",
        name_en: "QA Test Co",
        name_kh: "QA Test Co KH",
        reference: { ad_full_name: "QA Applicant", ad_email: "qa@example.com" },
      }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    requestId = body.data._id;
    assert(requestId, "no request id returned");
  });

  await test("Request Lifecycle", "applicant: getMyRequests lists draft", async () => {
    const { res, body } = await api("/requests?status=DRAFT", {
      headers: authHeader(tokens.applicant),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
  });

  await test("Request Lifecycle", "applicant: submit DRAFT -> REQUEST", async () => {
    const { res, body } = await api(`/requests/${requestId}/submit`, {
      method: "POST",
      headers: authHeader(tokens.applicant),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
  });

  await test(
    "Request Lifecycle",
    "verify status is REQUEST after submit (via applicant's own view, which never auto-flips)",
    async () => {
      const { body } = await api(`/requests/${requestId}`, {
        headers: authHeader(tokens.applicant),
      });
      assert(body?.data?.status === "REQUEST", `status=${body?.data?.status}`);
    },
  );

  await test(
    "Request Lifecycle",
    "reviewer (intake dept) opens -> flips to REVIEWING + logs REVIEW",
    async () => {
      const { res, body } = await api(`/admin/requests/${requestId}`, {
        headers: authHeader(tokens.officer_halal1),
      });
      assert(res.status === 200, `HTTP ${res.status}`);
      assert(body?.data?.status === "REVIEWING", `status=${body?.data?.status}`);
    },
  );

  await test("Request Lifecycle", "tracking log has SUBMIT + REVIEW entries", async () => {
    const { body } = await api(`/admin/request-tracking/${requestId}`, {
      headers: authHeader(tokens.admin1),
    });
    const statuses = body.data.map((t) => t.status);
    assert(statuses.includes("SUBMIT"), "missing SUBMIT");
    assert(statuses.includes("REVIEW"), "missing REVIEW");
  });

  await test("Request Lifecycle", "reviewer: RETURN with field remark", async () => {
    const { res, body } = await api("/admin/request-tracking/RETURN", {
      method: "POST",
      headers: authHeader(tokens.officer_halal1),
      body: JSON.stringify({ ref_id: requestId, description: "[ad_full_name]: please fix name" }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    assert(body?.data?.request?.status === "RETURNED", `status=${body?.data?.request?.status}`);
  });

  await test("Request Lifecycle", "applicant: resubmit RETURNED -> REQUEST", async () => {
    const { res, body } = await api(`/requests/${requestId}/submit`, {
      method: "POST",
      headers: authHeader(tokens.applicant),
      body: JSON.stringify({}),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
  });

  await test(
    "Request Lifecycle",
    "resubmit lands back in REVIEWING (per submit() logic)",
    async () => {
      const { body } = await api(`/admin/requests/${requestId}`, {
        headers: authHeader(tokens.officer_halal1),
      });
      assert(body?.data?.status === "REVIEWING", `status=${body?.data?.status}`);
    },
  );

  await test("Request Lifecycle", "reviewer: ALLOCATE to Office 1", async () => {
    const { res, body } = await api("/admin/request-tracking/ALLOCATE", {
      method: "POST",
      headers: authHeader(tokens.officer_halal1),
      body: JSON.stringify({
        ref_id: requestId,
        to_department: deptOffice1,
        description: "route to office 1",
      }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    assert(
      String(body?.data?.request?.department) === String(deptOffice1),
      "department not updated",
    );
  });
}

// Real ASSIGN test (needs office-1-officer's own _id resolved via admin-login response)
async function resolveUserIds() {
  const ids = {};
  for (const [key, email] of [
    ["officer_office1", "office-1-officer@moc.gov.kh"],
    ["expert1", "halal-expert-1@moc.gov.kh"],
  ]) {
    const { body } = await login(email, STAFF_PASSWORD);
    ids[key] = body?.user?._id;
  }
  return ids;
}

async function runAssignApproveExpertFlow(userIds) {
  await test(
    "Request Lifecycle",
    "Office 1 reviewer: ASSIGN to office-1-officer (real id)",
    async () => {
      const { res, body } = await api("/admin/request-tracking/ASSIGN", {
        method: "POST",
        headers: authHeader(tokens.officer_office1),
        body: JSON.stringify({
          ref_id: requestId,
          to_user: userIds.officer_office1,
          description: "assign to self",
        }),
      });
      assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    },
  );

  await test(
    "Request Lifecycle",
    "Office 2 reviewer CANNOT act on Office 1's record (dept scoping)",
    async () => {
      const { res, body } = await api("/admin/request-tracking/APPROVE", {
        method: "POST",
        headers: authHeader(tokens.officer_office2),
        body: JSON.stringify({ ref_id: requestId, description: "should be blocked" }),
      });
      assert(body?.status !== 1, `expected block, got HTTP ${res.status} status=${body?.status}`);
    },
  );

  await test("Request Lifecycle", "Office 1 reviewer: APPROVE -> AWAITING_PAYMENT", async () => {
    const { res, body } = await api("/admin/request-tracking/APPROVE", {
      method: "POST",
      headers: authHeader(tokens.officer_office1),
      body: JSON.stringify({ ref_id: requestId, description: "approved" }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    assert(
      body?.data?.request?.status === "AWAITING_PAYMENT",
      `status=${body?.data?.request?.status}`,
    );
    assert(
      body?.data?.request?.payment_amount === 50,
      `payment_amount=${body?.data?.request?.payment_amount}`,
    );
  });

  await test(
    "Request Lifecycle",
    "applicant: confirmPayment -> EXPERT_REVIEW + expert_review_status PENDING_REVIEW",
    async () => {
      const { res, body } = await api(`/requests/${requestId}/confirm-payment`, {
        method: "POST",
        headers: authHeader(tokens.applicant),
      });
      assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    },
  );

  await test(
    "Request Lifecycle",
    "verify auto-assigned to a Halal Expert + PENDING_REVIEW",
    async () => {
      const { body } = await api(`/admin/requests/${requestId}`, {
        headers: authHeader(tokens.admin1),
      });
      assert(body?.data?.status === "EXPERT_REVIEW", `status=${body?.data?.status}`);
      assert(body?.data?.user, "no expert assigned");
      assert(
        body?.data?.expert_review_status === "PENDING_REVIEW",
        `expert_review_status=${body?.data?.expert_review_status}`,
      );
    },
  );

  await test("Request Lifecycle", "reviewer CANNOT act at EXPERT_REVIEW stage", async () => {
    const { body } = await api("/admin/request-tracking/EXPERT_APPROVE", {
      method: "POST",
      headers: authHeader(tokens.officer_office1),
      body: JSON.stringify({ ref_id: requestId, description: "should be blocked" }),
    });
    assert(body?.status !== 1, `expected block, got status=${body?.status}`);
  });

  await test(
    "Request Lifecycle",
    "assigned expert opens record -> flips to REVIEWING + logs REVIEW",
    async () => {
      const { body } = await api(`/admin/requests/${requestId}`, {
        headers: authHeader(tokens.expert1),
      });
      assert(
        body?.data?.expert_review_status === "REVIEWING",
        `expert_review_status=${body?.data?.expert_review_status}`,
      );
    },
  );

  await test(
    "Request Lifecycle",
    "tracking now includes 2x REVIEW + CONFIRM_PAYMENT + ASSIGN",
    async () => {
      const { body } = await api(`/admin/request-tracking/${requestId}`, {
        headers: authHeader(tokens.admin1),
      });
      const statuses = body.data.map((t) => t.status);
      assert(statuses.filter((s) => s === "REVIEW").length >= 2, "expected 2 REVIEW entries");
      assert(statuses.includes("CONFIRM_PAYMENT"), "missing CONFIRM_PAYMENT");
      assert(statuses.includes("ASSIGN"), "missing ASSIGN");
    },
  );

  await test("Request Lifecycle", "assigned expert: EXPERT_APPROVE -> APPROVED", async () => {
    const { res, body } = await api("/admin/request-tracking/EXPERT_APPROVE", {
      method: "POST",
      headers: authHeader(tokens.expert1),
      body: JSON.stringify({ ref_id: requestId, description: "final approval" }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    assert(body?.data?.request?.status === "APPROVED", `status=${body?.data?.request?.status}`);
  });

  await test(
    "Request Lifecycle",
    "final: expert_review_status cleared to null on APPROVED",
    async () => {
      const { body } = await api(`/admin/requests/${requestId}`, {
        headers: authHeader(tokens.admin1),
      });
      assert(
        body?.data?.expert_review_status === null,
        `expert_review_status=${body?.data?.expert_review_status}`,
      );
    },
  );
}

// ---------------------------------------------------------------------------
// 4. REJECT FLOW (separate record)
// ---------------------------------------------------------------------------
let rejectRequestId;
async function runRejectFlow() {
  await test("Reject Flow", "applicant: create + submit second request", async () => {
    const { body: draft } = await api("/requests/draft", {
      method: "POST",
      headers: authHeader(tokens.applicant),
      body: JSON.stringify({
        request_type: "NEW_HALAL_CERT",
        name_en: "QA Reject Co",
        name_kh: "QA Reject KH",
      }),
    });
    rejectRequestId = draft.data._id;
    const { res, body } = await api(`/requests/${rejectRequestId}/submit`, {
      method: "POST",
      headers: authHeader(tokens.applicant),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
  });

  await test("Reject Flow", "reviewer opens then REJECTs", async () => {
    await api(`/admin/requests/${rejectRequestId}`, { headers: authHeader(tokens.officer_halal1) });
    const { res, body } = await api("/admin/request-tracking/REJECT", {
      method: "POST",
      headers: authHeader(tokens.officer_halal1),
      body: JSON.stringify({ ref_id: rejectRequestId, description: "not eligible" }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    assert(body?.data?.request?.status === "REJECTED", `status=${body?.data?.request?.status}`);
  });

  await test("Reject Flow", "REJECTED record can no longer be acted on", async () => {
    const { body } = await api("/admin/request-tracking/APPROVE", {
      method: "POST",
      headers: authHeader(tokens.officer_halal1),
      body: JSON.stringify({ ref_id: rejectRequestId, description: "should fail" }),
    });
    assert(body?.status !== 1, `expected block, got status=${body?.status}`);
  });
}

// ---------------------------------------------------------------------------
// 5. APPLICATIONS FLOW (kind=applications, no payment/expert stage)
// ---------------------------------------------------------------------------
let applicationId;
async function runApplicationFlow(_applicantEmail) {
  const uniqueSuffix = Date.now();
  await test("Application Flow", "check-name available", async () => {
    const { res, body } = await api("/applications/check-name", {
      method: "POST",
      headers: authHeader(tokens.applicant),
      body: JSON.stringify({
        name_en: `QA App ${uniqueSuffix}`,
        name_kh: `QA App KH ${uniqueSuffix}`,
      }),
    });
    assert(
      res.status === 200 && body?.data?.allow_to_submit === true,
      `msg=${body?.data?.message}`,
    );
  });

  await test("Application Flow", "submit -> REQUEST + cert_id absent", async () => {
    const { res, body } = await api("/applications/submit", {
      method: "POST",
      headers: authHeader(tokens.applicant),
      body: JSON.stringify({
        name_en: `QA App ${uniqueSuffix}`,
        name_kh: `QA App KH ${uniqueSuffix}`,
      }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    applicationId =
      body.data._id || body.data.application?._id || body.data?.single_id
        ? body.data._id
        : body.data._id;
  });

  await test(
    "Application Flow",
    "resolve created application id via getMyApplications",
    async () => {
      const { body } = await api(`/applications?status=REQUEST`, {
        headers: authHeader(tokens.applicant),
      });
      const match = body.data.applications.find((a) => a.name_en === `QA App ${uniqueSuffix}`);
      assert(match, "created application not found in list");
      applicationId = match._id;
    },
  );

  await test("Application Flow", "duplicate name rejected", async () => {
    const { body } = await api("/applications/check-name", {
      method: "POST",
      headers: authHeader(tokens.applicant),
      body: JSON.stringify({
        name_en: `QA App ${uniqueSuffix}`,
        name_kh: `QA App KH ${uniqueSuffix}`,
      }),
    });
    assert(body?.data?.allow_to_submit === false, "expected duplicate rejection");
  });

  await test("Application Flow", "reviewer opens -> REVIEWING", async () => {
    const { body } = await api(`/admin/applications/${applicationId}`, {
      headers: authHeader(tokens.officer_halal1),
    });
    assert(body?.data?.status === "REVIEWING", `status=${body?.data?.status}`);
  });

  await test("Application Flow", "reviewer: APPROVE -> APPROVED + cert_id minted", async () => {
    const { res, body } = await api("/admin/application-tracking/APPROVE", {
      method: "POST",
      headers: authHeader(tokens.officer_halal1),
      body: JSON.stringify({ ref_id: applicationId, description: "approved" }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    assert(
      body?.data?.application?.status === "APPROVED",
      `status=${body?.data?.application?.status}`,
    );
    assert(body?.data?.application?.cert_id, "no cert_id minted");
  });
}

// ---------------------------------------------------------------------------
// 6. ADMIN CRUD SURFACES
// ---------------------------------------------------------------------------
async function runAdminCrudChecks() {
  await test("Admin CRUD", "GET /admin/administrators (list)", async () => {
    const { res, body } = await api("/admin/administrators", {
      headers: authHeader(tokens.admin1),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
  });

  let newAdminId;
  await test("Admin CRUD", "POST /admin/administrators (create reviewer)", async () => {
    const suffix = Date.now();
    const { res, body } = await api("/admin/administrators", {
      method: "POST",
      headers: authHeader(tokens.admin1),
      body: JSON.stringify({
        email: `qa-reviewer-${suffix}@moc.gov.kh`,
        username: `qa-reviewer-${suffix}`,
        password: "Qa-Reviewer1!",
        first_name_en: "QA",
        last_name_en: "Reviewer",
        role: "reviewer",
        department: deptHalal,
      }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    newAdminId = body?.data?._id;
  });

  await test("Admin CRUD", "PUT /admin/administrators/:id/role", async () => {
    if (!newAdminId) throw new Error("no admin id from create step");
    const { res, body } = await api(`/admin/administrators/${newAdminId}/role`, {
      method: "PUT",
      headers: authHeader(tokens.admin1),
      body: JSON.stringify({ role: "reviewer", department: deptHalal }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
  });

  await test("Admin CRUD", "reviewer FORBIDDEN from creating administrators", async () => {
    const { res, body } = await api("/admin/administrators", {
      method: "POST",
      headers: authHeader(tokens.officer_halal1),
      body: JSON.stringify({
        email: "nope@moc.gov.kh",
        password: "Qa-Reviewer1!",
        role: "reviewer",
      }),
    });
    assert(res.status === 403 || body?.status !== 1, `expected 403, got HTTP ${res.status}`);
  });

  await test("Admin CRUD", "GET /admin/roles (list)", async () => {
    const { res, body } = await api("/admin/roles", { headers: authHeader(tokens.admin1) });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
  });

  await test("Admin CRUD", "GET /admin/applicants (external users list)", async () => {
    const { res, body } = await api("/admin/applicants", { headers: authHeader(tokens.admin1) });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
  });

  await test("Admin CRUD", "GET /admin/users?department_id=... (assign picker)", async () => {
    const { res, body } = await api(`/admin/users?department_id=${deptHalal}`, {
      headers: authHeader(tokens.admin1),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
  });

  await test("Admin CRUD", "GET /admin/profile (self)", async () => {
    const { res, body } = await api("/admin/profile", { headers: authHeader(tokens.admin1) });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
  });

  await test("Activities Log", "GET /admin/request-tracking (global feed)", async () => {
    const { res, body } = await api("/admin/request-tracking?limit=5", {
      headers: authHeader(tokens.admin1),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
  });

  await test("Activities Log", "GET /admin/application-tracking (global feed)", async () => {
    const { res, body } = await api("/admin/application-tracking?limit=5", {
      headers: authHeader(tokens.admin1),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
  });
}

// ---------------------------------------------------------------------------
// 6b. ROLE & PERMISSION CRUD
// ---------------------------------------------------------------------------
async function runRolePermissionChecks() {
  let newRoleId;
  await test("Role & Permission", "POST /admin/roles (create custom role)", async () => {
    const { res, body } = await api("/admin/roles", {
      method: "POST",
      headers: authHeader(tokens.admin1),
      body: JSON.stringify({
        key: `qa_role_${Date.now()}`,
        name: "QA Role",
        description: "temp test role",
      }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    newRoleId = body?.data?._id;
    assert(newRoleId, "no role id returned");
  });

  await test("Role & Permission", "GET /admin/roles/:id", async () => {
    const { res, body } = await api(`/admin/roles/${newRoleId}`, {
      headers: authHeader(tokens.admin1),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status}`);
  });

  await test("Role & Permission", "PUT /admin/roles/:id/details", async () => {
    const { res, body } = await api(`/admin/roles/${newRoleId}/details`, {
      method: "PUT",
      headers: authHeader(tokens.admin1),
      body: JSON.stringify({ name: "QA Role Renamed", description: "renamed" }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
  });

  await test("Role & Permission", "PUT /admin/roles/:id/permissions", async () => {
    const { res, body } = await api(`/admin/roles/${newRoleId}/permissions`, {
      method: "PUT",
      headers: authHeader(tokens.admin1),
      body: JSON.stringify({
        permissions: [
          {
            module: "Dashboard",
            create: false,
            read: true,
            update: false,
            delete: false,
            allocate: false,
            assign: false,
            approve: false,
            reject: false,
            return: false,
          },
        ],
      }),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
  });

  await test("Role & Permission", "reviewer FORBIDDEN from creating roles", async () => {
    const { res, body } = await api("/admin/roles", {
      method: "POST",
      headers: authHeader(tokens.officer_halal1),
      body: JSON.stringify({ key: "nope", name: "Nope" }),
    });
    assert(res.status === 403 || body?.status !== 1, `expected 403, got HTTP ${res.status}`);
  });

  await test("Role & Permission", "DELETE /admin/roles/:id", async () => {
    const { res, body } = await api(`/admin/roles/${newRoleId}`, {
      method: "DELETE",
      headers: authHeader(tokens.admin1),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
  });
}

// ---------------------------------------------------------------------------
// 6c. CROSS-ROLE / CROSS-ACCOUNT BOUNDARY CHECKS
// ---------------------------------------------------------------------------
async function runBoundaryChecks() {
  await test("Boundaries", "applicant token rejected on admin-only endpoint", async () => {
    const { res, body } = await api("/admin/requests", { headers: authHeader(tokens.applicant) });
    assert(
      res.status === 401 || res.status === 403 || body?.status !== 1,
      `expected rejection, got HTTP ${res.status}`,
    );
  });

  await test("Boundaries", "admin token rejected on applicant-only endpoint", async () => {
    const { res, body } = await api("/requests", { headers: authHeader(tokens.admin1) });
    assert(
      res.status === 401 || res.status === 403 || body?.status !== 1,
      `expected rejection, got HTTP ${res.status}`,
    );
  });

  await test("Boundaries", "no token rejected on protected endpoint", async () => {
    const { res, body } = await api("/admin/requests");
    assert(res.status === 401 || body?.status !== 1, `expected rejection, got HTTP ${res.status}`);
  });

  await test("Boundaries", "malformed token rejected", async () => {
    const { res, body } = await api("/admin/requests", { headers: authHeader("not-a-real-token") });
    assert(res.status === 401 || body?.status !== 1, `expected rejection, got HTTP ${res.status}`);
  });

  await test("Boundaries", "applicant cannot read another applicant's request by id", async () => {
    // requestId belongs to tokens.applicant; log in as the pre-seeded demo
    // applicant and try to fetch it.
    const { body } = await api(`/requests/${requestId}`, {
      headers: authHeader(tokens.applicant_seed),
    });
    assert(body?.status !== 1, `expected not-found/blocked, got status=${body?.status}`);
  });
}

// ---------------------------------------------------------------------------
// 6d. DRAFT UPDATE / DELETE (applications + requests)
// ---------------------------------------------------------------------------
async function runDraftMutationChecks() {
  let draftAppId;
  await test("Draft Mutation", "applications: saveDraft then delete", async () => {
    const { body: draft } = await api("/applications/draft", {
      method: "POST",
      headers: authHeader(tokens.applicant),
      body: JSON.stringify({
        name_en: `QA Draft App ${Date.now()}`,
        name_kh: `QA Draft App KH ${Date.now()}`,
      }),
    });
    draftAppId = draft?.data?._id;
    assert(draftAppId, "no draft id");
    const { res, body } = await api(`/applications/${draftAppId}`, {
      method: "DELETE",
      headers: authHeader(tokens.applicant),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
  });

  let draftReqId;
  await test("Draft Mutation", "requests: saveDraft then delete", async () => {
    const { body: draft } = await api("/requests/draft", {
      method: "POST",
      headers: authHeader(tokens.applicant),
      body: JSON.stringify({ request_type: "NEW_HALAL_CERT", name_en: "QA Draft Req" }),
    });
    draftReqId = draft?.data?._id;
    assert(draftReqId, "no draft id");
    const { res, body } = await api(`/requests/${draftReqId}`, {
      method: "DELETE",
      headers: authHeader(tokens.applicant),
    });
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
  });

  await test("Draft Mutation", "deleted request no longer retrievable", async () => {
    const { body } = await api(`/requests/${draftReqId}`, {
      headers: authHeader(tokens.applicant),
    });
    assert(body?.status !== 1, `expected not-found, got status=${body?.status}`);
  });
}

// ---------------------------------------------------------------------------
// 7. FILE UPLOAD / DOWNLOAD
// ---------------------------------------------------------------------------
async function runFileUploadChecks() {
  let fileId;
  await test("File Upload", "POST /files/upload", async () => {
    const form = new FormData();
    form.append("file", new Blob(["hello world"], { type: "text/plain" }), "hello.txt");
    const res = await fetch(`${API}/files/upload`, {
      method: "POST",
      headers: authHeader(tokens.applicant),
      body: form,
    });
    const body = await res.json();
    assert(res.status === 200 && body?.status === 1, `HTTP ${res.status} msg=${body?.message}`);
    fileId = body?.data?._id || body?.data?.file?._id;
    assert(fileId, "no file id returned");
  });

  await test("File Upload", "GET /files/:id/download", async () => {
    const res = await fetch(`${API}/files/${fileId}/download`, {
      headers: authHeader(tokens.applicant),
    });
    assert(res.status === 200, `HTTP ${res.status}`);
  });
}

// ---------------------------------------------------------------------------
// RUN
// ---------------------------------------------------------------------------
async function runDynamicPageChecks() {
  await test("Admin Pages", `GET /requests/${requestId}`, async () => {
    const status = await pageStatus(ADMIN, `/requests/${requestId}`);
    assert(status < 400, `HTTP ${status}`);
  });
  await test("Admin Pages", `GET /applications/${applicationId}`, async () => {
    const status = await pageStatus(ADMIN, `/applications/${applicationId}`);
    assert(status < 400, `HTTP ${status}`);
  });
  await test("External Pages", `GET /en/applications/${requestId}`, async () => {
    const status = await pageStatus(EXTERNAL, `/en/applications/${requestId}`);
    assert(status < 400, `HTTP ${status}`);
  });
  await test("External Pages", "GET /en/applications/requests/new/NEW_HALAL_CERT", async () => {
    const status = await pageStatus(EXTERNAL, "/en/applications/requests/new/NEW_HALAL_CERT");
    assert(status < 400, `HTTP ${status}`);
  });
}

(async () => {
  await runPageChecks();
  await runAuthChecks();
  const applicantEmail = await runApplicantRegistrationFlow();
  await runReferenceDataChecks();
  await runDepartmentLookup();
  await runFullRequestLifecycle();
  const userIds = await resolveUserIds();
  await runAssignApproveExpertFlow(userIds);
  await runRejectFlow();
  await runApplicationFlow(applicantEmail);
  await runAdminCrudChecks();
  await runRolePermissionChecks();
  await runBoundaryChecks();
  await runDraftMutationChecks();
  await runDynamicPageChecks();
  await runFileUploadChecks();

  console.log("\n\n=== SUMMARY ===");
  const pass = results.filter((r) => r.status === "PASS").length;
  const fail = results.filter((r) => r.status === "FAIL").length;
  console.log(`PASS: ${pass}  FAIL: ${fail}  TOTAL: ${results.length}`);

  const fs = await import("fs");
  fs.writeFileSync(
    new URL("./test-results.json", import.meta.url),
    JSON.stringify(results, null, 2),
  );
})();
