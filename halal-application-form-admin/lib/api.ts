// Near-identical clone of halal-application-form-external's src/lib/api.ts,
// pointed at the admin-scoped endpoints and using separate storage keys so
// this app's session never collides with the external app's in one browser.

import { hasSessionExpiredHandler, requestReauth } from "./session-expired";

// Same-origin: proxy.ts forwards /v1/* to the API (HALAL_API_ORIGIN, read at runtime).
export const API_BASE = "/v1";

const ACCESS_TOKEN_KEY = "halal_admin_access_token";
const REFRESH_TOKEN_KEY = "halal_admin_refresh_token";
const USER_KEY = "halal_admin_user";

export type AdminUser = {
  _id: string;
  email: string;
  role: import("./roles").StaffRole;
  department?: { _id: string; name_kh?: string; name_en?: string } | string | null;
  first_name_kh?: string;
  last_name_kh?: string;
  first_name_en?: string;
  last_name_en?: string;
  [key: string]: unknown;
};

export type ApiEnvelope<T> = {
  status?: number;
  message?: string;
  data?: T;
  token?: string;
  refresh_token?: string;
  user?: AdminUser;
};

export function getAccessToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getStoredUser(): AdminUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminUser;
  } catch {
    return null;
  }
}

// Merge fresh fields into the cached user (e.g. after the user edits their
// own profile) so the nav name/avatar update without a re-login. Fires a
// `halal:user-updated` event so mounted components can re-read it.
export function updateStoredUser(patch: Partial<AdminUser>) {
  if (typeof window === "undefined") return;
  const current = getStoredUser() || ({} as AdminUser);
  const next = { ...current, ...patch };
  window.localStorage.setItem(USER_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("halal:user-updated"));
}

export function saveAuthSession(response: ApiEnvelope<unknown>) {
  if (typeof window === "undefined") return;
  if (response.token) window.localStorage.setItem(ACCESS_TOKEN_KEY, response.token);
  if (response.refresh_token)
    window.localStorage.setItem(REFRESH_TOKEN_KEY, response.refresh_token);
  if (response.user) window.localStorage.setItem(USER_KEY, JSON.stringify(response.user));
}

// Email of the signed-in staff user, for the session-expired dialog.
export function getStoredLoginEmail(): string {
  return String(getStoredUser()?.email ?? "");
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

type ApiFetchOptions = RequestInit & {
  auth?: boolean;
  retryOnUnauthorized?: boolean;
};

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}) {
  const { retryOnUnauthorized = true, ...fetchOptions } = options;
  // Only a signed-in request can "expire" (sign-in calls answer 401 for wrong credentials).
  const hadSession = fetchOptions.auth !== false && !!getAccessToken();
  const response = await performApiFetch<T>(path, fetchOptions);

  if (
    response.result.status === 0 &&
    response.result.message === "Unauthorized" &&
    retryOnUnauthorized
  ) {
    // The session expired: the user extends it (or signs out) in a dialog, then
    // this request runs again, so nothing on the page is lost.
    if (await renewSession(hadSession)) {
      return apiFetch<T>(path, { ...fetchOptions, retryOnUnauthorized: false });
    }
  }

  if (!response.response.ok || (response.result.status != null && response.result.status !== 1)) {
    if (response.result.status === 0 && response.result.message === "Unauthorized") {
      clearAuthSession();
    }
    throw new Error(
      response.result.message || `Request failed with status ${response.response.status}`,
    );
  }

  return response.result;
}

async function performApiFetch<T>(path: string, options: ApiFetchOptions = {}) {
  const { auth = true, headers, ...init } = options;
  const requestHeaders = new Headers(headers);

  if (init.body && !(init.body instanceof FormData) && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getAccessToken();
    if (token && !requestHeaders.has("Authorization")) {
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  // Always prefix API_BASE so the bearer token can never be sent to another origin.
  const url = `${API_BASE}${path}`;
  // Every call here carries a per-user Authorization header, but the API
  // sends no Cache-Control of its own — without this, the browser's default
  // HTTP cache can serve one signed-in user's GET response to the next
  // (same URL, different Authorization), e.g. after switching accounts in
  // one tab without a hard reload.
  const response = await fetch(url, { ...init, headers: requestHeaders, cache: "no-store" });
  const rawBody = await response.text();
  const result = parseApiBody<T>(rawBody);

  return { response, result };
}

// With the session dialog mounted, an expired session asks the user (Extend or
// Sign out); otherwise it is renewed quietly with the refresh token.
async function renewSession(hadSession: boolean) {
  if (hasSessionExpiredHandler()) return hadSession ? requestReauth() : false;
  return refreshAccessToken();
}

// Extends the session with the refresh token - no password needed. False when
// the refresh token has expired too.
export const extendSession = () => refreshAccessToken();

async function refreshAccessToken() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  try {
    const response = await performApiFetch<unknown>("/refresh-token", {
      method: "POST",
      auth: false,
      headers: { Authorization: `Bearer ${refreshToken}` },
      body: JSON.stringify({ refresh_token: refreshToken, is_refresh_token: true }),
    });

    if (response.response.ok && response.result.status === 1 && response.result.token) {
      saveAuthSession(response.result);
      return true;
    }
  } catch {
    // A network error isn't an expired session: keep the tokens.
  }

  return false;
}

export async function apiDownload(path: string, retried = false): Promise<Blob> {
  const token = getAccessToken();
  const url = `${API_BASE}${path}`;
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const response = await fetch(url, { headers, cache: "no-store" });
  if (response.status === 401 && token && !retried) {
    if (await renewSession(true)) return apiDownload(path, true);
  }
  if (!response.ok) throw new Error(`Download failed with status ${response.status}`);
  return response.blob();
}

function parseApiBody<T>(rawBody: string): ApiEnvelope<T> {
  if (!rawBody) return {};
  try {
    return JSON.parse(rawBody) as ApiEnvelope<T>;
  } catch {
    return {};
  }
}
