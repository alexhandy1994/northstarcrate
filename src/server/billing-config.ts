import { nonempty, type NorthstarEnv } from './types';

export function billingConfigured(env: NorthstarEnv): boolean {
  const origin = nonempty(env.BILLING_ORIGIN);
  const from = nonempty(env.BILLING_EMAIL_FROM);
  if (!origin || !from || !nonempty(env.BILLING_EMAIL_API_KEY) || !env.DB) return false;
  try {
    const url = new URL(origin);
    return url.protocol === 'https:' && origin === url.origin &&
      /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from);
  } catch {
    return false;
  }
}

/** Apex and www are the same site. The sign-in link still uses BILLING_ORIGIN. */
export function billingSite(value: string, billingOrigin: string): boolean {
  let actual: URL;
  let allowed: URL;
  try {
    actual = new URL(value);
    allowed = new URL(billingOrigin);
  } catch {
    return false;
  }
  if (actual.protocol !== 'https:' || allowed.protocol !== 'https:' || allowed.origin !== billingOrigin) return false;
  const hosts = new Set([allowed.host]);
  if (allowed.host.startsWith('www.')) hosts.add(allowed.host.slice(4));
  else hosts.add(`www.${allowed.host}`);
  return hosts.has(actual.host);
}
