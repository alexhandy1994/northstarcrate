import { timingSafeEqual } from '../stripe';
import { nonempty, type NorthstarEnv } from '../types';

const COOKIE = 'admin_session';
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const SESSION_SECONDS = 60 * 60 * 12;

const attempts = new Map<string, { count: number; reset: number }>();

export function resetRateLimits(): void {
  attempts.clear();
}

export function accessConfigured(env: NorthstarEnv): boolean {
  return Boolean(nonempty(env.CF_ACCESS_TEAM_DOMAIN) && nonempty(env.CF_ACCESS_AUD));
}

export function passwordConfigured(env: NorthstarEnv): boolean {
  return Boolean(nonempty(env.ADMIN_PASSWORD));
}

export function clientIp(request: Request): string {
  return request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
}

export function loginLocked(ip: string): { ok: true } | { ok: false; retryAfter: number } {
  const now = Date.now();
  const current = attempts.get(ip);
  if (!current || current.reset < now) return { ok: true };
  if (current.count >= MAX_ATTEMPTS) return { ok: false, retryAfter: Math.ceil((current.reset - now) / 1000) };
  return { ok: true };
}

export function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const current = attempts.get(ip);
  if (!current || current.reset < now) {
    attempts.set(ip, { count: 1, reset: now + WINDOW_MS });
    return;
  }
  current.count += 1;
}

export function clearLoginFailures(ip: string): void {
  attempts.delete(ip);
}

export async function passwordMatches(env: NorthstarEnv, password: string): Promise<boolean> {
  const expected = nonempty(env.ADMIN_PASSWORD);
  if (!expected) return false;
  const [left, right] = await Promise.all([digest(expected), digest(password)]);
  return timingSafeEqual(left, right);
}

async function digest(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function sessionKey(env: NorthstarEnv): string {
  return nonempty(env.ADMIN_SESSION_SECRET) || nonempty(env.ADMIN_PASSWORD) || '';
}

export async function createSessionCookie(env: NorthstarEnv, request: Request): Promise<{ cookie: string; csrf: string }> {
  const csrf = crypto.randomUUID();
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ exp: Date.now() + SESSION_SECONDS * 1000, csrf })));
  const sig = await sign(payload, sessionKey(env));
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return {
    csrf,
    cookie: `${COOKIE}=${payload}.${sig}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_SECONDS}${secure}`,
  };
}

export async function readSession(request: Request, env: NorthstarEnv): Promise<{ csrf: string } | null> {
  const raw = readCookie(request, COOKIE);
  if (!raw || !sessionKey(env)) return null;
  const [payload, sig] = raw.split('.');
  if (!payload || !sig) return null;
  const expected = await sign(payload, sessionKey(env));
  if (!timingSafeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(b64urlDecode(payload))) as { exp?: number; csrf?: string };
    if (!data.csrf || !data.exp || data.exp < Date.now()) return null;
    return { csrf: data.csrf };
  } catch {
    return null;
  }
}

export function clearSessionCookie(request: Request): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`;
}

export async function accessAllows(request: Request, env: NorthstarEnv): Promise<boolean> {
  if (!accessConfigured(env)) return true;
  const token = request.headers.get('cf-access-jwt-assertion');
  const team = teamHost(env.CF_ACCESS_TEAM_DOMAIN || '');
  const aud = nonempty(env.CF_ACCESS_AUD);
  if (!token || !team || !aud) return false;
  try {
    return await verifyAccessJwt(token, team, aud);
  } catch {
    return false;
  }
}

async function verifyAccessJwt(token: string, team: string, aud: string): Promise<boolean> {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [headerPart, payloadPart, sigPart] = parts;
  let header: { alg?: string; kid?: string };
  let payload: { exp?: number; aud?: string | string[]; iss?: string };
  try {
    header = JSON.parse(new TextDecoder().decode(b64urlDecode(headerPart))) as { alg?: string; kid?: string };
    payload = JSON.parse(new TextDecoder().decode(b64urlDecode(payloadPart))) as { exp?: number; aud?: string | string[]; iss?: string };
  } catch {
    return false;
  }
  if (header.alg !== 'RS256' || !header.kid) return false;
  if (!payload.exp || payload.exp * 1000 < Date.now()) return false;
  const audience = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audience.includes(aud)) return false;
  if (payload.iss !== `https://${team}`) return false;
  const key = await jwkFor(team, header.kid);
  if (!key) return false;
  const data = new TextEncoder().encode(`${headerPart}.${payloadPart}`);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlDecode(sigPart), data);
}

type AccessJwk = JsonWebKey & { kid?: string };

const jwkCache = new Map<string, { exp: number; keys: AccessJwk[] }>();

async function jwkFor(team: string, kid: string): Promise<CryptoKey | null> {
  const now = Date.now();
  let cached = jwkCache.get(team);
  if (!cached || cached.exp < now) {
    const response = await fetch(`https://${team}/cdn-cgi/access/certs`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const body = (await response.json()) as { keys?: AccessJwk[] };
    cached = { exp: now + 60 * 60 * 1000, keys: body.keys || [] };
    jwkCache.set(team, cached);
  }
  const jwk = cached.keys.find((key) => key.kid === kid);
  if (!jwk) return null;
  return crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
}

function teamHost(value: string): string {
  const trimmed = value.trim().replace(/\/$/, '');
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http')) return new URL(trimmed).host;
  } catch {
    return '';
  }
  return trimmed;
}

function readCookie(request: Request, name: string): string {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return '';
}

async function sign(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return b64url(new Uint8Array(mac));
}

function b64url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function b64urlDecode(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replaceAll('-', '+').replaceAll('_', '/') + '==='.slice((value.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
