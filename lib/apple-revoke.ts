import { createSign } from "crypto";

/**
 * Revokes a user's Sign in with Apple grant when they delete their account,
 * as Apple asks. Needs APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY
 * (the .p8 key text). Without them it does nothing.
 */
function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function clientSecret(teamId: string, keyId: string, privateKey: string, clientId: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "ES256", kid: keyId }));
  const payload = b64url(JSON.stringify({ iss: teamId, iat: now, exp: now + 300, aud: "https://appleid.apple.com", sub: clientId }));
  const signer = createSign("SHA256");
  signer.update(`${header}.${payload}`);
  const sig = signer.sign({ key: privateKey, dsaEncoding: "ieee-p1363" });
  return `${header}.${payload}.${b64url(sig)}`;
}

export async function revokeAppleGrant(authorizationCode: string): Promise<boolean> {
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  const keyId = process.env.APPLE_KEY_ID?.trim();
  const key = process.env.APPLE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  const clientId = process.env.APPLE_CLIENT_ID?.trim() || "com.tipachef.app";
  if (!teamId || !keyId || !key || !authorizationCode) return false;

  try {
    const secret = clientSecret(teamId, keyId, key, clientId);
    const tokenRes = await fetch("https://appleid.apple.com/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: secret, code: authorizationCode, grant_type: "authorization_code" }),
    });
    const tokens = (await tokenRes.json().catch(() => ({}))) as { refresh_token?: string; access_token?: string };
    const token = tokens.refresh_token ?? tokens.access_token;
    if (!token) return false;

    const revokeRes = await fetch("https://appleid.apple.com/auth/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: secret,
        token,
        token_type_hint: tokens.refresh_token ? "refresh_token" : "access_token",
      }),
    });
    return revokeRes.ok;
  } catch (err) {
    console.error("Apple revoke failed", err instanceof Error ? err.message : err);
    return false;
  }
}
