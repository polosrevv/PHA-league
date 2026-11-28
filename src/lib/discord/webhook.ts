// Posts a message to the league's Discord scores channel through a channel webhook.
// If Discord is down or no webhook is set, the game still saves; the post is just skipped.
export function siteUrl(): string {
  return (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000').replace(/\/$/, '');
}

export async function postToDiscord(payload: object): Promise<void> {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) return;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'PHA Scores', ...payload }),
    });
    if (!res.ok) console.error('Discord post failed:', res.status, await res.text());
  } catch (error) {
    console.error('Discord post failed:', error);
  }
}
