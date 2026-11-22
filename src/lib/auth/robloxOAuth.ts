// "Log in with Roblox" (Roblox's official OAuth 2.0). The player signs in on roblox.com,
// so their password never touches this site. We only ask for "openid profile":
// their user id, username and display name.
import type { SessionUser } from './session';

export type OAuthConfig = { clientId: string; clientSecret: string; redirectUri: string };

const AUTHORIZE_URL = 'https://apis.roblox.com/oauth/v1/authorize';
const TOKEN_URL = 'https://apis.roblox.com/oauth/v1/token';
const USERINFO_URL = 'https://apis.roblox.com/oauth/v1/userinfo';

// Reads the app's Roblox credentials from environment variables (see .env.example).
// Returns null until the league has registered the app with Roblox.
export function getOAuthConfig(): OAuthConfig | null {
  const clientId = process.env.ROBLOX_CLIENT_ID;
  const clientSecret = process.env.ROBLOX_CLIENT_SECRET;
  const redirectUri = process.env.ROBLOX_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}

// The roblox.com page we send the player to.
export function buildAuthorizeUrl(config: OAuthConfig, opts: { state: string; challenge: string }): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: 'openid profile',
    response_type: 'code',
    state: opts.state,
    code_challenge: opts.challenge,
    code_challenge_method: 'S256',
  });
  return `${AUTHORIZE_URL}?${params}`;
}

// Turns Roblox's userinfo answer into our user. Null if it's missing a proper user id.
export function parseUserInfo(json: unknown): SessionUser | null {
  const info = json as { sub?: unknown; preferred_username?: unknown; nickname?: unknown; name?: unknown } | null;
  if (!info || typeof info.sub !== 'string' || !/^\d+$/.test(info.sub)) return null;
  const username = typeof info.preferred_username === 'string' ? info.preferred_username : '';
  const displayName =
    typeof info.nickname === 'string' ? info.nickname : typeof info.name === 'string' ? info.name : username;
  return { robloxUserId: Number(info.sub), username, displayName };
}

// After the player approves, Roblox sends back a one-time code. We trade it (server to server,
// with our secret and the PKCE verifier) for an access token, then ask who the player is.
export async function finishLogin(config: OAuthConfig, code: string, verifier: string): Promise<SessionUser | null> {
  const tokenRes = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
    }),
    cache: 'no-store',
  });
  if (!tokenRes.ok) return null;
  const { access_token: accessToken } = (await tokenRes.json()) as { access_token?: string };
  if (!accessToken) return null;

  const infoRes = await fetch(USERINFO_URL, { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' });
  if (!infoRes.ok) return null;
  return parseUserInfo(await infoRes.json());
}
