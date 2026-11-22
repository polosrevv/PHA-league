import { generateKeyPairSync, sign } from 'node:crypto';
import { NextRequest } from 'next/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { POST } from '@/app/api/discord/route';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');

beforeAll(() => {
  process.env.DISCORD_PUBLIC_KEY = Buffer.from(publicKey.export({ format: 'jwk' }).x!, 'base64url').toString('hex');
});

function signedRequest(payload: object, tamper = false) {
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = sign(null, Buffer.from(timestamp + body), privateKey).toString('hex');
  return new NextRequest('http://localhost/api/discord', {
    method: 'POST',
    body: tamper ? body.replace('1', '2') : body,
    headers: { 'x-signature-ed25519': signature, 'x-signature-timestamp': timestamp },
  });
}

describe('/api/discord', () => {
  it('answers Discord\'s PING with a PONG', async () => {
    const res = await POST(signedRequest({ type: 1 }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ type: 1 });
  });

  it('rejects requests that are not really from Discord', async () => {
    expect((await POST(signedRequest({ type: 1 }, true))).status).toBe(401);
  });

  it('answers a /standings command with an embed', async () => {
    const res = await POST(signedRequest({ type: 2, data: { name: 'standings' } }));
    const json = await res.json();
    expect(json.type).toBe(4);
    expect(json.data.embeds[0].title).toBe('Standings');
  });
});
