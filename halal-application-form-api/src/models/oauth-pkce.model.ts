import { Document, model, Schema } from "mongoose";

// PKCE code_verifier bridge between GET /auth/moc-oauth/login (which
// generates it) and POST /auth/moc-oauth/callback (which needs it back) —
// keyed by the nonce embedded in the signed `state` JWT. Backed by Mongo
// (not in-process memory) because the API runs as multiple stateless
// instances behind a load balancer with no session affinity: the two
// requests in one login attempt can land on different instances.
export interface IOauthPkce {
  nonce: string;
  code_verifier: string;
  expires_at: Date;
}

export type OauthPkceDocument = Document & IOauthPkce;

const schema = new Schema<OauthPkceDocument>({
  nonce: { type: String, required: true, unique: true },
  code_verifier: { type: String, required: true },
  // TTL index — Mongo auto-deletes the row once expires_at passes.
  expires_at: { type: Date, required: true, expires: 0 },
});

export default model<OauthPkceDocument>("oauth_pkce", schema, "oauth_pkce");
