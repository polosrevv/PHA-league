// "Sign in with Discord" (Discord's official OAuth 2.0). Visitors sign in on discord.com,
// so their password never touches this site. We only ask for "identify":
// their Discord user id, username, display name and avatar.
import type { SessionUser } from './session';

export type OAuthConfig = { clientId: string; clientSecret: string; redirectUri: string };

const AUTHORIZE_URL = 'https://discord.com/oauth2/authorize';
const TOKEN_URL = 'https://discord.com/api/oauth2/token';
const USERINFO_URL = 'https://discord.com/api/users/@me';

// Reads the app's Discord credentials from environment variables.
// Falls back to DISCORD_APP_ID for clientId and `<origin>/auth/discord/callback` for redirectUri.
export function getOAuthConfig(fallbackOrigin?: string): OAuthConfig | null {
  const clientId = process.env.DISCORD_CLIENT_ID || process.env.DISCORD_APP_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const redirectUri = process.env.DISCORD_REDIRECT_URI || (fallbackOrigin ? `${fallbackOrigin}/auth/discord/callback` : '');
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}

// The discord.com page we send the user to.
export function buildAuthorizeUrl(config: OAuthConfig, opts: { state: string; challenge: string }): string {
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: 'identify',
    response_type: 'code',
    state: opts.state,
    code_challenge: opts.challenge,
    code_challenge_method: 'S256',
  });
  return `${AUTHORIZE_URL}?${params}`;
}

// Turns Discord's /users/@me answer into our user. Null if it's missing a proper user id.
export function parseDiscordUser(json: unknown): SessionUser | null {
  const info = json as { id?: unknown; username?: unknown; global_name?: unknown; avatar?: unknown } | null;
  if (!info || typeof info.id !== 'string' || !/^\d+$/.test(info.id)) return null;
  const username = typeof info.username === 'string' ? info.username : '';
  const displayName =
    typeof info.global_name === 'string' && info.global_name ? info.global_name : username;
  const avatarUrl =
    typeof info.avatar === 'string' && /^[a-zA-Z0-9_]+$/.test(info.avatar)
      ? `https://cdn.discordapp.com/avatars/${info.id}/${info.avatar}.png?size=128`
      : undefined;
  return { discordUserId: info.id, username, displayName, ...(avatarUrl ? { avatarUrl } : {}) };
}

// After the user approves, Discord sends back a one-time code. We trade it (server to server,
// with our secret and the PKCE verifier) for an access token, then ask who the user is.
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
  return parseDiscordUser(await infoRes.json());
}
