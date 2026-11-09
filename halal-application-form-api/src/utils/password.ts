// One password rule for every place a password is set (register, reset,
// change, admin-created accounts). Matches what the external app's forms
// already tell applicants: 8+ characters with upper, lower, digit, symbol.
export const MIN_PASSWORD_LENGTH = 8;
// bcrypt only hashes the first 72 bytes — anything longer is silently cut.
const MAX_PASSWORD_BYTES = 72;

export const PASSWORD_RULE_MESSAGE =
  "Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number and a symbol.";

// Returns null when the password is acceptable, otherwise the message to show.
export function passwordProblem(password: unknown): string | null {
  if (typeof password !== "string") return PASSWORD_RULE_MESSAGE;
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    return "Password is too long.";
  }
  const strong =
    password.length >= MIN_PASSWORD_LENGTH &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password);
  return strong ? null : PASSWORD_RULE_MESSAGE;
}
