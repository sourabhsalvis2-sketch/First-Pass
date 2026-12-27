import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';

export const SESSION_COOKIE = 'adm';
export const SESSION_MS = 16 * 60 * 60 * 1000; // sign-in lasts a whole match day
const KEYLEN = 64;

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(password, salt, KEYLEN).toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const parts = (stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const key = scryptSync(password, parts[1], KEYLEN);
  const expected = Buffer.from(parts[2], 'hex');
  return expected.length === key.length && timingSafeEqual(key, expected);
}

// Short fingerprint of the stored hash. Changing the password changes it, which invalidates old sessions.
export function pwVersion(hash) {
  return createHash('sha256').update(hash).digest('hex').slice(0, 16);
}

function hmac(data) {
  return createHmac('sha256', process.env.SESSION_SECRET).update(data).digest('hex');
}

// Token: exp.accountId.pwVersion.nonce.signature
export function createSessionToken(accountId, pv) {
  const data = `${Date.now() + SESSION_MS}.${accountId}.${pv}.${randomBytes(12).toString('hex')}`;
  return `${data}.${hmac(data)}`;
}

// Returns { id, pv } when the token is genuine and not expired, otherwise null.
export function readSessionToken(token) {
  if (!token || !process.env.SESSION_SECRET) return null;
  const parts = token.split('.');
  if (parts.length !== 5) return null;
  const [exp, id, pv, nonce, sig] = parts;
  const data = `${exp}.${id}.${pv}.${nonce}`;
  const expected = Buffer.from(hmac(data));
  const got = Buffer.from(sig);
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null;
  if (Number(exp) <= Date.now()) return null;
  return { id: Number(id), pv };
}
