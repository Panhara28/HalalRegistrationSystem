import jwt from "jsonwebtoken";

export function signAccessToken(id: string, kind: "applicant" | "user") {
  return jwt.sign(
    { id, kind },
    process.env.secret as string,
    {
      expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || "2h",
    } as jwt.SignOptions,
  );
}

export function signRefreshToken(id: string, kind: "applicant" | "user") {
  return jwt.sign(
    { id, kind },
    process.env.refresh_secret as string,
    {
      expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "24h",
    } as jwt.SignOptions,
  );
}
