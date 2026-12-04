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
