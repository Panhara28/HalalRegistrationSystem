// Lets the API client ask the UI to get the user signed in again when the
// session has expired, without leaving the page: the failed request waits for
// the answer (the page and everything typed on it stay as they are) and is
// retried once the user has extended the session.

type Handler = () => Promise<boolean>;

let handler: Handler | null = null;
let pending: Promise<boolean> | null = null;

export function registerSessionExpiredHandler(next: Handler | null) {
  handler = next;
}

// Resolves true once the session was extended, false if the user signed out
// (or there is no dialog mounted). Requests that fail together share one
// dialog.
export function requestReauth(): Promise<boolean> {
  if (!handler) return Promise.resolve(false);
  if (!pending) {
    pending = handler().finally(() => {
      pending = null;
    });
  }
  return pending;
}

// Whether a dialog is mounted to ask the user (so the client doesn't renew silently).
export const hasSessionExpiredHandler = () => handler !== null;
