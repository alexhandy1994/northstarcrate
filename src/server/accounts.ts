import { isEmail } from './http';
import type { NorthstarEnv } from './types';

const encoder = new TextEncoder();
const iterations = 100_000;
const sessionSeconds = 8 * 60 * 60;
const hostCookie = '__Host-northstar_billing';
const localCookie = 'northstar_billing';
const validToken = (value: string) => /^[a-f0-9]{64}$/.test(value);
const hex = (bytes: Uint8Array) => Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');

export const SESSION_SECONDS = sessionSeconds;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function passwordProblem(password: string, email: string): string | null {
  if (password.length < 10) return 'Use a password with at least 10 characters.';
  if (password.length > 128) return 'Use a password with 128 characters or fewer.';
  if (password.toLowerCase() === email) return 'Choose a password that is not your email address.';
  return null;
}

export async function digest(value: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));
}

export function newToken(): string {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

async function derive(password: string, salt: Uint8Array, rounds: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, key, 256);
  return hex(new Uint8Array(bits));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${iterations}$${hex(salt)}$${await derive(password, salt, iterations)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, rounds, saltHex, hash] = stored.split('$');
  if (scheme !== 'pbkdf2' || !/^\d+$/.test(rounds || '') || !/^[a-f0-9]{32}$/.test(saltHex || '') || !/^[a-f0-9]{64}$/.test(hash || '')) {
    return false;
  }
  const salt = Uint8Array.from(saltHex.match(/../g) || [], (pair) => Number.parseInt(pair, 16));
  const actual = await derive(password, salt, Number(rounds));
  if (actual.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

const dummyHash = 'pbkdf2$100000$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000';

export async function passwordMatchesAccount(password: string, stored: string | null): Promise<boolean> {
  const ok = await verifyPassword(password, stored || dummyHash);
  return Boolean(stored) && ok;
}

function cookieName(request: Request): string {
  return new URL(request.url).protocol === 'https:' ? hostCookie : localCookie;
}

export function sessionCookie(request: Request, value: string, seconds: number): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  const name = cookieName(request);
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure}`;
}

function readCookie(request: Request): string {
  const cookies = request.headers.get('cookie')?.split(';').map((value) => value.trim()) || [];
  for (const name of [hostCookie, localCookie]) {
    const match = cookies.find((value) => value.startsWith(name + '='));
    if (match) return match.slice(name.length + 1);
  }
  return '';
}

export async function readSession(request: Request, env: NorthstarEnv): Promise<{ email: string; hashed: string } | null> {
  const key = readCookie(request);
  if (!validToken(key) || !env.DB) return null;
  const hashed = await digest(key);
  const row = await env.DB.prepare("SELECT email FROM billing_tokens WHERE digest=? AND kind='session' AND expires_at>?")
    .bind(hashed, Math.floor(Date.now() / 1000)).first<{ email: string }>();
  return row ? { email: row.email, hashed } : null;
}

export async function createSession(env: NorthstarEnv, request: Request, email: string): Promise<string> {
  const session = newToken();
  await env.DB!.prepare('INSERT INTO billing_tokens (digest,email,expires_at,kind) VALUES (?,?,?,?)')
    .bind(await digest(session), email, Math.floor(Date.now() / 1000) + sessionSeconds, 'session').run();
  return sessionCookie(request, session, sessionSeconds);
}

export async function clearSession(env: NorthstarEnv, request: Request, hashed: string): Promise<string> {
  await env.DB!.prepare("DELETE FROM billing_tokens WHERE digest=? AND kind='session'").bind(hashed).run();
  return sessionCookie(request, '', 0);
}

export async function findAccount(env: NorthstarEnv, email: string): Promise<{ email: string; password_hash: string; name: string } | null> {
  if (!isEmail(email) || !env.DB) return null;
  return env.DB.prepare('SELECT email, password_hash, name FROM customer_accounts WHERE email=?').bind(email)
    .first<{ email: string; password_hash: string; name: string }>();
}

export async function subscriptionEmailExists(env: NorthstarEnv, email: string): Promise<boolean> {
  if (!env.DB) return false;
  const row = await env.DB.prepare(
    'SELECT subscriptions.id FROM subscriptions JOIN customers ON customers.id = subscriptions.customer_id WHERE lower(customers.email) = ? LIMIT 1',
  ).bind(email).first<{ id: string }>();
  return Boolean(row);
}

export async function saveAccount(env: NorthstarEnv, email: string, password: string, name: string): Promise<void> {
  await env.DB!.prepare(
    `INSERT INTO customer_accounts (email, password_hash, name, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, name = CASE WHEN excluded.name = '' THEN customer_accounts.name ELSE excluded.name END`,
  ).bind(email, await hashPassword(password), name, Math.floor(Date.now() / 1000)).run();
}
