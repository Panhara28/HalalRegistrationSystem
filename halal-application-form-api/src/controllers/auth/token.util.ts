import jwt from "jsonwebtoken";

// A token must live at least this long, or the setting is treated as a mistake.
const MIN_LIFETIME_SECONDS = 60;

// Reads a lifetime setting such as "2h" or "24h". jsonwebtoken reads a bare
// numeric *string* as milliseconds ("7200" = 7.2 seconds), so a value written as
// plain seconds used to give tokens that were already expired when issued —
// sign-in worked, then every request answered 401 and the session could never
// be extended. A bare number is now read as seconds, and a lifetime under a
// minute (or an unreadable value) falls back to the default with a warning.
function lifetimeFrom(name: string, value: string | undefined, fallback: string): string | number {
  const raw = (value ?? "").trim();
  if (!raw) return fallback;
  const candidate: string | number = /^\d+$/.test(raw) ? Number(raw) : raw;
  try {
    const probe = jwt.decode(
      jwt.sign({}, "probe", { expiresIn: candidate } as jwt.SignOptions),
    ) as {
      iat: number;
      exp: number;
    };
    if (probe.exp - probe.iat >= MIN_LIFETIME_SECONDS) return candidate;
  } catch {
    // fall through to the warning below
  }
  console.warn(
    `[config] ${name}="${raw}" is not a usable lifetime (use e.g. 2h, 24h or a number of seconds of at least ${MIN_LIFETIME_SECONDS}); using ${fallback}.`,
  );
  return fallback;
}

const ACCESS_LIFETIME = lifetimeFrom(
  "ACCESS_TOKEN_EXPIRES_IN",
  process.env.ACCESS_TOKEN_EXPIRES_IN,
  "2h",
);
// The refresh token outlives the access token so "Extend session" works.
const REFRESH_LIFETIME = lifetimeFrom(
  "REFRESH_TOKEN_EXPIRES_IN",
  process.env.REFRESH_TOKEN_EXPIRES_IN,
  "24h",
);

export function signAccessToken(id: string, kind: "applicant" | "user") {
  return jwt.sign(
    { id, kind },
    process.env.secret as string,
    {
      expiresIn: ACCESS_LIFETIME,
    } as jwt.SignOptions,
  );
}

export function signRefreshToken(id: string, kind: "applicant" | "user") {
  return jwt.sign(
    { id, kind },
    process.env.refresh_secret as string,
    {
      expiresIn: REFRESH_LIFETIME,
    } as jwt.SignOptions,
  );
}
