// Discord sends slash commands here (set this URL as the app's "Interactions Endpoint URL").
// Every request is checked against the app's public key; anything that isn't really from Discord gets 401.
import { NextResponse, type NextRequest } from 'next/server';
import { readDB } from '@/data/store';
import { respondToCommand } from '@/lib/discord/commands';
import { verifyDiscordRequest } from '@/lib/discord/verify';
import { siteUrl } from '@/lib/discord/webhook';

export async function POST(request: NextRequest) {
  const publicKey = process.env.DISCORD_PUBLIC_KEY;
  if (!publicKey) return new NextResponse('Discord is not set up on this site.', { status: 503 });

  const body = await request.text();
  const ok = verifyDiscordRequest(
    body,
    request.headers.get('x-signature-ed25519'),
    request.headers.get('x-signature-timestamp'),
    publicKey,
  );
  if (!ok) return new NextResponse('invalid request signature', { status: 401 });

  const interaction = JSON.parse(body);
  if (interaction.type === 1) return NextResponse.json({ type: 1 }); // PING -> PONG
  if (interaction.type === 2) return NextResponse.json(respondToCommand(interaction, await readDB(), siteUrl()));
  return new NextResponse('unsupported interaction', { status: 400 });
}
