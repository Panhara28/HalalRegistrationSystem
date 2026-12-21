import bcrypt from "bcrypt";
import crypto from "crypto";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../src/app";
import ApplicantModel from "../../src/models/applicant.model";
import SmsSendModel from "../../src/models/sms-send.model";
import { ROLES } from "../../src/utils/constants";
import { normalizePhone } from "../../src/utils/sms";
import { useDatabase } from "../helpers/db";
import { PASSWORD, bearer, createApplicant, createUser } from "../helpers/factories";

useDatabase();

// The SMS service, replaced: what it was sent, and whether it works.
let texts: { url: string; key: string | null; recipient: string; body: string; label: string }[];
let smsDown: boolean;
beforeEach(() => {
  texts = [];
  smsDown = false;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("NOMSA_API_KEY", "nomsa-key");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (smsDown) return Response.json({ code: "internal" }, { status: 500 });
    texts.push({
      url,
      key: new Headers(init.headers).get("authorization"),
      ...JSON.parse(String(init.body)),
    });
    return Response.json({}, { status: 201 });
  });
});
const lastCode = () => texts[texts.length - 1].body.slice(0, 6);
// As if the last SMS was sent over a minute ago.
const wait = () =>
  SmsSendModel.collection.updateMany({}, { $set: { createdAt: new Date(Date.now() - 61_000) } });

const post = (path: string, body: unknown) =>
  request(app)
    .post(path)
    .send(body as object);

const registration = (overrides: Record<string, unknown> = {}) => ({
  email: "new@test.local",
  password: "Strong-Pass1!",
  first_name_en: "New",
  last_name_en: "Applicant",
  mobile_phone: "012 345 678",
  ...overrides,
});

describe("registration", () => {
  it("does not reveal the verification code in the response", async () => {
    const res = await post("/v1/auth/register", registration());

    expect(res.body.status).toBe(1);
    expect(res.body).not.toHaveProperty("otp_debug");
  });

  it.each(["123123", "password", "alllowercase1!", "NoSymbols123", "Sh0rt!"])(
    "refuses the weak password %s",
    async (password) => {
      const res = await post("/v1/auth/register", registration({ password }));

      expect(res.body.status).not.toBe(1);
      expect(await ApplicantModel.countDocuments()).toBe(0);
    },
  );

  it("keeps an unverified account from signing in", async () => {
    await post("/v1/auth/register", registration());

    const res = await post("/v1/auth/login", {
      email: "new@test.local",
      password: "Strong-Pass1!",
    });

    expect(res.status).toBe(403);
    expect(res.body).not.toHaveProperty("token");
  });
});

describe("registration code by SMS", () => {
  const verify = (otp: string) => post("/v1/auth/verify-otp", { email: "new@test.local", otp });
  const resend = () => post("/v1/auth/resend-otp", { email: "new@test.local" });

  it("texts the code, which signs the applicant in", async () => {
    const res = await post("/v1/auth/register", registration());

    expect(res.body).toMatchObject({ status: 1, phone_hint: "678" });
    expect(texts).toEqual([
      {
        url: "https://api.nomsa.gov.kh/v1/transactional/sms/send",
        key: "Bearer nomsa-key",
        recipient: "+85512345678",
        label: "nomsa-moc",
        body: expect.stringMatching(/^\d{6} is your Halal Registration code/),
      },
    ]);
    expect(JSON.stringify(res.body)).not.toContain(lastCode());
    expect((await verify(lastCode())).body).toMatchObject({
      status: 1,
      token: expect.any(String),
    });
  });

  it("creates no account when the SMS can't be sent", async () => {
    smsDown = true;
    expect((await post("/v1/auth/register", registration())).body.status).toBe(-1);
    expect(await ApplicantModel.countDocuments()).toBe(0);
  });

  it("refuses to register without SMS or debug codes", async () => {
    vi.stubEnv("NOMSA_API_KEY", "");
    expect((await post("/v1/auth/register", registration())).body.status).toBe(-1);
    expect(await ApplicantModel.countDocuments()).toBe(0);
  });

  it("sends a new code after a minute, and only the new one works", async () => {
    await post("/v1/auth/register", registration());
    const first = lastCode();
    expect((await resend()).body.status).toBe(-1);
    expect(texts).toHaveLength(1);

    await wait();
    expect((await resend()).body.status).toBe(1);
    expect(texts).toHaveLength(2);
    if (lastCode() !== first) expect((await verify(first)).body.status).not.toBe(1);
    expect((await verify(lastCode())).body.status).toBe(1);
    expect((await resend()).body.status).not.toBe(1);
  });

  it("limits the messages to one phone, whatever the account", async () => {
    for (let n = 0; n < 12; n++) {
      await post("/v1/auth/register", registration({ email: `a${n}@test.local` }));
      await wait();
    }
    expect(texts).toHaveLength(10);
  });

  it("lets an unverified account register again with another phone", async () => {
    await post("/v1/auth/register", registration({ username: "sokdara" }));
    const again = registration({ username: "sokdara", mobile_phone: "098765432" });
    expect((await post("/v1/auth/register", again)).body.status).toBe(1);
    expect(texts[1].recipient).toBe("+85598765432");
    expect(await ApplicantModel.countDocuments()).toBe(1);

    await verify(lastCode());
    const other = registration({ mobile_phone: "011222333", password: "Other-Pass1!" });
    expect((await post("/v1/auth/register", other)).body.status).toBe(0);
    expect(texts).toHaveLength(2);
  });

  it.each([
    ["012345678", "+85512345678"],
    ["097 123 4567", "+855971234567"],
    ["85512345678", "+85512345678"],
    ["+855 (0)12-345-678", "+85512345678"],
    ["+6591234567", "+6591234567"],
    ["023 123 456", null],
    ["12345", null],
    ["", null],
    [undefined, null],
  ])("reads the phone number %s as %s", (value, expected) => {
    expect(normalizePhone(value)).toBe(expected);
  });
});

describe("username", () => {
  it("is saved at registration and used to sign in, capitals ignored", async () => {
    const res = await post("/v1/auth/register", registration({ username: "Sok.Dara" }));
    expect(res.body.status).toBe(1);
    const stored = await ApplicantModel.findOne({ email: "new@test.local" });
    expect(stored?.username).toBe("Sok.Dara");
    await ApplicantModel.updateOne({ _id: stored!._id }, { $set: { is_verified: true } });

    for (const username of ["Sok.Dara", "sok.dara", " SOK.DARA "]) {
      const login = await post("/v1/auth/login", { username, password: "Strong-Pass1!" });
      expect(login.body.status).toBe(1);
    }
    expect((await post("/v1/auth/login", { username: "sok.dara", password: "nope" })).status).toBe(
      401,
    );
    // An account's email still works too.
    const byEmail = await post("/v1/auth/login", {
      username: "new@test.local",
      password: "Strong-Pass1!",
    });
    expect(byEmail.body.status).toBe(1);
  });

  it("is refused when taken (capitals ignored) or malformed", async () => {
    await post("/v1/auth/register", registration({ username: "sokdara" }));

    const taken = await post(
      "/v1/auth/register",
      registration({ email: "other@test.local", username: "SokDara" }),
    );
    expect(taken.body.status).not.toBe(1);
    expect(taken.body.message).toMatch(/taken/i);

    for (const username of ["ab", "has space", "a".repeat(31), "bad/char"]) {
      const bad = await post(
        "/v1/auth/register",
        registration({ email: `x${username.length}@test.local`, username }),
      );
      expect(bad.body.status).not.toBe(1);
    }
    expect(await ApplicantModel.countDocuments()).toBe(1);
  });
});

describe("login", () => {
  it("issues tokens for the right password and never returns the password hash", async () => {
    const { applicant } = await createApplicant();

    const res = await post("/v1/auth/login", { email: applicant.email, password: PASSWORD });

    expect(res.body.status).toBe(1);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).not.toHaveProperty("password");
  });

  it("signs in whatever the capital letters or spaces around the email", async () => {
    const { applicant } = await createApplicant();
    const typed = [applicant.email.toUpperCase(), ` ${applicant.email} `];
    for (const email of typed) {
      const res = await post("/v1/auth/login", { email, password: PASSWORD });
      expect(res.body.status).toBe(1);
    }
    // ...but the password is still exact.
    expect(
      (await post("/v1/auth/login", { email: applicant.email, password: PASSWORD.toUpperCase() }))
        .status,
    ).toBe(401);
  });

  it("refuses a wrong password and a query object in place of the email", async () => {
    const { applicant } = await createApplicant();

    expect(
      (await post("/v1/auth/login", { email: applicant.email, password: "wrong" })).status,
    ).toBe(401);
    const injected = await post("/v1/auth/login", { email: { $ne: null }, password: PASSWORD });
    expect(injected.body).not.toHaveProperty("token");
  });

  it("keeps staff and applicant logins separate", async () => {
    const { user } = await createUser(ROLES.ADMIN);

    const res = await post("/v1/auth/login", { email: user.email, password: PASSWORD });

    expect(res.status).toBe(401);
  });
});

describe("password reset", () => {
  const hash = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
  const pendingReset = async () => {
    const { applicant } = await createApplicant({
      reset_password_token: hash("a".repeat(64)),
      reset_password_expires_at: new Date(Date.now() + 60_000),
    });
    return applicant;
  };
  const passwordStillWorks = async (id: unknown) => {
    const saved = await ApplicantModel.findById(id).select("+password");
    return bcrypt.compare(PASSWORD, saved!.password);
  };

  it("does not reveal the reset token in the response", async () => {
    const { applicant } = await createApplicant();

    const res = await post("/v1/forgot-password", {
      email: applicant.email,
      username: "applicant",
    });

    expect(res.body).not.toHaveProperty("reset_token_debug");
  });

  it("issues no token for a one-letter or blank username", async () => {
    const { applicant } = await createApplicant();

    for (const username of [" ", "a", "  a "]) {
      const res = await post("/v1/forgot-password", { email: applicant.email, username });
      expect(res.body.status).not.toBe(1);
    }
    const saved = await ApplicantModel.findById(applicant._id).select("+reset_password_token");
    expect(saved!.reset_password_token ?? null).toBeNull();
  });

  it("cannot be hijacked with a query object in place of the token", async () => {
    const victim = await pendingReset();

    const res = await post("/v1/reset-forgot-password", {
      token: { $ne: null },
      new_password: "Attacker-Pass1!",
    });

    expect(res.body.status).not.toBe(1);
    expect(await passwordStillWorks(victim._id)).toBe(true);
  });

  it("refuses an expired token and a weak new password", async () => {
    const victim = await pendingReset();
    const expired = await createApplicant({
      reset_password_token: hash("b".repeat(64)),
      reset_password_expires_at: new Date(Date.now() - 60_000),
    });

    const weak = await post("/v1/reset-forgot-password", {
      token: "a".repeat(64),
      new_password: "123123",
    });
    const late = await post("/v1/reset-forgot-password", {
      token: "b".repeat(64),
      new_password: "Brand-New-Pass1!",
    });

    expect(weak.body.status).not.toBe(1);
    expect(late.body.status).not.toBe(1);
    expect(await passwordStillWorks(victim._id)).toBe(true);
    expect(await passwordStillWorks(expired.applicant._id)).toBe(true);
  });

  it("sets the new password with a valid token, once", async () => {
    const applicant = await pendingReset();
    const body = { token: "a".repeat(64), new_password: "Brand-New-Pass1!" };

    expect((await post("/v1/reset-forgot-password", body)).body.status).toBe(1);
    expect((await post("/v1/reset-forgot-password", body)).body.status).not.toBe(1);

    const login = await post("/v1/auth/login", {
      email: applicant.email,
      password: body.new_password,
    });
    expect(login.body.status).toBe(1);
  });
});

describe("staff-only routes", () => {
  it("only lets an admin create staff accounts, and enforces the password rule", async () => {
    const admin = await createUser(ROLES.ADMIN);
    const reviewer = await createUser(ROLES.REVIEWER);
    const account = {
      first_name_en: "New",
      last_name_en: "Officer",
      username: "new-officer",
      email: "new-officer@test.local",
      password: "Officer-Pass1!",
    };
    const create = (token: string, body: object) =>
      request(app).post("/v1/admin/administrators").set(bearer(token)).send(body);

    expect((await create(reviewer.token, account)).status).toBe(403);
    expect((await create(admin.token, { ...account, password: "123123" })).body.status).not.toBe(1);
    expect((await create(admin.token, account)).body.status).toBe(1);
  });

  it("does not echo internal error details to the client", async () => {
    const admin = await createUser(ROLES.ADMIN);

    const res = await request(app)
      .get("/v1/admin/administrators/not-an-id")
      .set(bearer(admin.token));

    expect(JSON.stringify(res.body)).not.toMatch(/ObjectId|Cast to|mongo/i);
  });
});
