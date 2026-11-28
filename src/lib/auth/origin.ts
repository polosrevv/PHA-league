// Resolves the public site origin for auth redirects, even behind a reverse proxy like Render.
// In production, SITE_URL (or RENDER_EXTERNAL_URL) takes precedence over proxy headers so a
// spoofed Host header cannot send visitors to the wrong domain.
type OriginInput = {
  requestUrl: string;
  nodeEnv?: string;
  siteUrl?: string;
  renderUrl?: string;
  forwardedProto?: string | null;
  forwardedHost?: string | null;
  host?: string | null;
};

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

function parseOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function publicOrigin(input: OriginInput): string {
  const isProd = input.nodeEnv === 'production';

  if (isProd) {
    const configured = parseOrigin(input.siteUrl);
    if (configured && !LOCAL_HOST.test(new URL(configured).host)) return configured;
    const render = parseOrigin(input.renderUrl);
    if (render) return render;
  }

  const rawHost = (input.forwardedHost ?? input.host ?? '').split(',')[0].trim();
  const proto = input.forwardedProto?.split(',')[0].trim().toLowerCase();
  if (rawHost && !rawHost.startsWith('0.0.0.0')) {
    const scheme = proto === 'http' || proto === 'https' ? proto : isProd ? 'https' : 'http';
    const fromHeaders = parseOrigin(`${scheme}://${rawHost}`);
    if (fromHeaders) return fromHeaders;
  }

  return parseOrigin(input.requestUrl) ?? 'http://localhost:3000';
}
