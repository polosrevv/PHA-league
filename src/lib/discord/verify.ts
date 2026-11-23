// Discord signs every request it sends to our site. We check that signature with the app's
// public key so nobody else can pretend to be Discord.
import { createPublicKey, verify } from 'node:crypto';

// Requests older than this are treated as replays and refused.
const MAX_AGE_SECONDS = 5 * 60;
// Node needs the raw 32-byte key wrapped in this standard header to read it as an Ed25519 key.
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

export function verifyDiscordRequest(
  rawBody: string,
  signatureHex: string | null,
  timestamp: string | null,
  publicKeyHex: string,
): boolean {
  if (!signatureHex || !timestamp || !/^[0-9a-f]+$/i.test(signatureHex)) return false;
  // Discord's timestamp is in seconds. Anything more than 5 minutes off is a replayed old request.
  const ageSeconds = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(ageSeconds) || ageSeconds > MAX_AGE_SECONDS) return false;
  try {
    const key = createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicKeyHex, 'hex')]),
      format: 'der',
      type: 'spki',
    });
    return verify(null, Buffer.from(timestamp + rawBody), key, Buffer.from(signatureHex, 'hex'));
  } catch {
    return false;
  }
}
