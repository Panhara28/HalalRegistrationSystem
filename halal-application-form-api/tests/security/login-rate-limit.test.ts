import request from "supertest";
import { expect, it, vi } from "vitest";
import { useDatabase } from "../helpers/db";
import { PASSWORD, createApplicant } from "../helpers/factories";

// The limiters read this when the app is imported, so it is set before that.
const LIMIT = vi.hoisted(() => {
  process.env.AUTH_RATE_LIMIT_PER_ACCOUNT = "3";
  return 3;
});

import app from "../../src/app";

useDatabase();

const attempt = async (path: string, body: object) =>
  (await request(app).post(path).send(body)).status;

const useUpLimit = async (path: string, body: (n: number) => object) => {
  for (let n = 0; n < LIMIT; n++) expect(await attempt(path, body(n))).not.toBe(429);
};

it("limits applicant logins per username, not per network", async () => {
  await createApplicant({ username: "sokdara" });
  await createApplicant({ username: "chanthy" });
  await useUpLimit("/v1/auth/login", () => ({ username: "sokdara", password: "wrong" }));

  for (const username of ["sokdara", " SokDara ", "sok\u200bdara", "ｓokdara"]) {
    expect(await attempt("/v1/auth/login", { username, password: PASSWORD })).toBe(429);
  }
  // Someone else on the same IP address can still sign in.
  expect(await attempt("/v1/auth/login", { username: "chanthy", password: PASSWORD })).toBe(200);
});

it("cannot be avoided by changing the field the applicant login ignores", async () => {
  await useUpLimit("/v1/auth/login", (n) => ({
    username: "target",
    email: `decoy-${n}@test.local`,
    password: "wrong",
  }));

  const body = { username: "target", email: "decoy@test.local", password: "wrong" };
  expect(await attempt("/v1/auth/login", body)).toBe(429);
});

it("cannot be avoided by adding a username to a staff login", async () => {
  await useUpLimit("/v1/auth/admin-login", (n) => ({
    email: "staff@test.local",
    username: `decoy-${n}`,
    password: "wrong",
  }));

  const body = { email: "staff@test.local", username: "decoy", password: "wrong" };
  expect(await attempt("/v1/auth/admin-login", body)).toBe(429);
});
