import { requestReauth } from "@/lib/session-expired";

const ACCESS_TOKEN_KEY = "moc_access_token";
const REFRESH_TOKEN_KEY = "moc_refresh_token";
const USER_KEY = "moc_user";
const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24;
const AUTH_COOKIE_MAX_AGE_REMEMBERED = 60 * 60 * 24 * 30;

export type ApiEnvelope<T> = {
  status?: number;
  message?: string;
  data?: T;
  company?: T;
  request?: T;
  token?: string;
  refresh_token?: string;
  expiresIn?: number;
  user?: unknown;
};

export function getAccessToken() {
  if (typeof window === "undefined") return null;
  const storedToken = window.localStorage.getItem(ACCESS_TOKEN_KEY);
  if (storedToken) return storedToken;

  const cookieToken = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${ACCESS_TOKEN_KEY}=`))
    ?.split("=")[1];

  return cookieToken ? decodeURIComponent(cookieToken) : null;
}

export function getRefreshToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function saveAuthSession(response: ApiEnvelope<unknown>, rememberMe = false) {
  if (typeof window === "undefined") return;

  if (response.token) {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, response.token);
    const maxAge = rememberMe ? AUTH_COOKIE_MAX_AGE_REMEMBERED : AUTH_COOKIE_MAX_AGE;
    document.cookie = `${ACCESS_TOKEN_KEY}=${encodeURIComponent(response.token)}; Max-Age=${maxAge}; Path=/; SameSite=Lax`;
  }
  if (response.refresh_token) {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, response.refresh_token);
  }
  if (response.user) {
    window.localStorage.setItem(USER_KEY, JSON.stringify(response.user));
  }
}

// The username (or email) of the signed-in applicant, for the session-expired dialog.
export function getStoredLoginName(): string {
  if (typeof window === "undefined") return "";
  try {
    const user = JSON.parse(window.localStorage.getItem(USER_KEY) ?? "null");
    return String(user?.username || user?.email || "");
  } catch {
    return "";
  }
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;

  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  document.cookie = `${ACCESS_TOKEN_KEY}=; Max-Age=0; Path=/; SameSite=Lax`;
}

type ApiFetchOptions = RequestInit & {
  auth?: boolean;
  retryOnUnauthorized?: boolean;
};

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}) {
  const { retryOnUnauthorized = true, ...fetchOptions } = options;
  // Only a signed-in request can "expire" (sign-in and registration calls
  // answer 401 for wrong credentials).
  const hadSession = fetchOptions.auth !== false && !!getAccessToken();
  const response = await performApiFetch<T>(path, fetchOptions);

  if (
    response.result.status === 0 &&
    response.result.message === "Unauthorized" &&
    retryOnUnauthorized
  ) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiFetch<T>(path, { ...fetchOptions, retryOnUnauthorized: false });
    }
    // Couldn't renew quietly: ask the user to extend the session in a dialog,
    // then run this request again, so nothing on the page is lost.
    if (hadSession && (await requestReauth())) {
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

  const response = await fetch(path, {
    ...init,
    headers: requestHeaders,
  });
  const rawBody = await response.text();
  const result = parseApiBody<T>(rawBody);

  return { response, result };
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  options: ApiFetchOptions = {},
) {
  return apiFetch<T>(path, {
    ...options,
    method: options.method ?? "POST",
    body: formData,
  });
}

export async function apiDownload(path: string, options: ApiFetchOptions = {}) {
  const { auth = true, headers, retryOnUnauthorized = true, ...init } = options;
  const requestHeaders = new Headers(headers);

  if (auth) {
    const token = getAccessToken();
    if (token && !requestHeaders.has("Authorization")) {
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(path, {
    ...init,
    headers: requestHeaders,
  });

  if (response.status === 401 && auth && retryOnUnauthorized) {
    if ((await refreshAccessToken()) || (await requestReauth())) {
      return apiDownload(path, { ...options, retryOnUnauthorized: false });
    }
  }

  if (!response.ok) {
    throw new Error(`Download failed with status ${response.status}`);
  }

  return response.blob();
}

async function refreshAccessToken() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  try {
    const response = await performApiFetch<unknown>("/refresh-token", {
      method: "POST",
      auth: false,
      headers: {
        Authorization: `Bearer ${refreshToken}`,
      },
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

function parseApiBody<T>(rawBody: string): ApiEnvelope<T> {
  if (!rawBody) return {};

  try {
    return JSON.parse(rawBody) as ApiEnvelope<T>;
  } catch {
    // Non-JSON body (e.g. an HTML/RSC error page from a missing backend
    // route) isn't a usable error message — let the caller fall back to
    // its generic "Request failed with status N" instead of dumping raw
    // page markup in the UI.
    return {};
  }
}
