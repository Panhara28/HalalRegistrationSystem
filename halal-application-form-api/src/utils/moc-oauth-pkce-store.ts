import OauthPkceModel from "../models/oauth-pkce.model";

// Backed by Mongo, not in-process memory — see oauth-pkce.model.ts for why:
// the API runs as multiple stateless instances behind a load balancer with
// no session affinity, so the request that stores the code_verifier and the
// one that needs it back can land on different instances.
const TTL_MS = 5 * 60 * 1000;

export async function storeCodeVerifier(nonce: string, codeVerifier: string) {
  await OauthPkceModel.create({
    nonce,
    code_verifier: codeVerifier,
    expires_at: new Date(Date.now() + TTL_MS),
  });
}

// One-time read — a nonce/state value is only ever valid for a single callback.
export async function consumeCodeVerifier(nonce: string): Promise<string | null> {
  const entry = await OauthPkceModel.findOneAndDelete({ nonce });
  if (!entry || entry.expires_at.getTime() < Date.now()) return null;
  return entry.code_verifier;
}
