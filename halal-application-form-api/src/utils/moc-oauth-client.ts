import { MOCOAuthClient } from "moc-oauth-client";

// Server-side only — CLIENT_SECRET must never reach the admin app's browser
// bundle. See src/controllers/auth/moc-oauth.controller.ts for usage.
//
// Lazily constructed: the constructor throws synchronously if any
// MOC_OAUTH_* var is missing, and this file is imported transitively at
// server boot (via routes -> moc-oauth.controller). Building it eagerly
// would crash the entire API on startup in any environment where these
// vars aren't set yet, not just the AAS login feature. Lazy init confines
// that failure to the moment someone actually hits an /auth/moc-oauth/*
// route, where the controller's try/catch turns it into a normal error
// response instead of an outage.
let client: MOCOAuthClient | null = null;

export function getMocOAuthClient(): MOCOAuthClient {
  if (!client) {
    client = new MOCOAuthClient({
      baseUrl: process.env.MOC_OAUTH_BASE_URL,
      clientId: process.env.MOC_OAUTH_CLIENT_ID,
      clientSecret: process.env.MOC_OAUTH_CLIENT_SECRET,
      redirectUri: process.env.MOC_OAUTH_REDIRECT_URI,
    });
  }
  return client;
}
