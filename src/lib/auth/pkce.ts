// PKCE ("proof key for code exchange"): a one-time secret that proves the browser that
// started the Roblox login is the same one that finishes it. Nothing here involves passwords.
import { createHash, randomBytes } from 'node:crypto';

// A random string kept by us (in a short-lived cookie) during the login.
export function createVerifier(): string {
  return randomBytes(32).toString('base64url');
}

// The SHA-256 fingerprint of the verifier, which is sent to Roblox up front.
export function challengeFor(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

// A random value that must come back unchanged from Roblox (stops forged login callbacks).
export function randomState(): string {
  return randomBytes(24).toString('base64url');
}
