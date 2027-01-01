import { nonempty, type NorthstarEnv } from './types';

function parsedOrigin(origin: string): URL | null {
  try {
    const url = new URL(origin);
    if (origin !== url.origin) return null;
    if (url.protocol === 'https:') return url;
    if (url.protocol === 'http:' && (url.hostname === '127.0.0.1' || url.hostname === 'localhost')) return url;
    return null;
  } catch {
    return null;
  }
}

export function billingConfigured(env: NorthstarEnv): boolean {
  const origin = nonempty(env.BILLING_ORIGIN);
  return Boolean(origin && parsedOrigin(origin) && env.DB);
}

export function billingEmailConfigured(env: NorthstarEnv): boolean {
  const from = nonempty(env.BILLING_EMAIL_FROM);
  return Boolean(billingConfigured(env) && from && nonempty(env.BILLING_EMAIL_API_KEY) && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from));
}

/** Apex and www are the same site. Local preview may use HTTP on localhost. */
export function billingSite(value: string, billingOrigin: string): boolean {
  let actual: URL;
  const allowed = parsedOrigin(billingOrigin);
  try {
    actual = new URL(value);
  } catch {
    return false;
  }
  if (!allowed) return false;
  if (allowed.protocol === 'http:') {
    const local = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);
    return actual.protocol === 'http:' && local.has(actual.hostname) && local.has(allowed.hostname) && actual.port === allowed.port;
  }
  if (actual.protocol !== 'https:') return false;
  const hosts = new Set([allowed.host]);
  if (allowed.host.startsWith('www.')) hosts.add(allowed.host.slice(4));
  else hosts.add(`www.${allowed.host}`);
  return hosts.has(actual.host);
}
