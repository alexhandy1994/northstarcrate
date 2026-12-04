import { getProduct, type CatalogProduct } from '../config/products';
import type { NormalizedAddress } from './shipping';
import { nonempty, type NorthstarEnv } from './types';

export interface Payer {
  name: string;
  email: string;
  phone: string;
}

export const STRIPE_API_VERSION = '2026-11-18.endive';

const CHECKOUT_HOST = 'checkout.stripe.com';
const PORTAL_HOST = 'billing.stripe.com';

export function priceIdFor(env: NorthstarEnv, product: CatalogProduct): string | undefined {
  return nonempty(env[product.priceEnv]);
}

export function publishableKey(env: NorthstarEnv): string | undefined {
  const key = nonempty(env.STRIPE_PUBLISHABLE_KEY);
  if (!key?.startsWith('pk_')) return undefined;
  return key;
}

export function checkoutConfigured(env: NorthstarEnv, product: CatalogProduct): boolean {
  return Boolean(nonempty(env.STRIPE_SECRET_KEY) && publishableKey(env) && priceIdFor(env, product));
}

export function redactSecrets(input: string): string {
  return input.replace(/(?:sk|rk)_(?:live|test)_[A-Za-z0-9]+/g, '[redacted]').slice(0, 300);
}

function randomLetters(count: number): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  const bytes = crypto.getRandomValues(new Uint8Array(count));
  let out = '';
  for (const byte of bytes) out += alphabet[byte % 26];
  return out;
}

export function integrationIdentifier(productId: string): string {
  const slug = productId.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return `northstar_${slug}_${randomLetters(8)}`;
}

function encodeForm(fields: Array<[string, string]>): string {
  return fields
    .map(([key, value]) => {
      if (value.includes('{CHECKOUT_SESSION_ID}')) {
        const [before, after = ''] = value.split('{CHECKOUT_SESSION_ID}');
        return `${encodeURIComponent(key)}=${encodeURIComponent(before)}{CHECKOUT_SESSION_ID}${encodeURIComponent(after)}`;
      }
      return `${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
    })
    .join('&');
}

function httpsHost(value: unknown, host: string): string | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.hostname === host) return url.toString();
  } catch {
    return undefined;
  }
  return undefined;
}

async function stripeRequest(
  env: NorthstarEnv,
  path: string,
  init: { method: 'GET' | 'POST'; body?: string; idempotencyKey?: string },
): Promise<{ ok: boolean; status: number; json: Record<string, unknown> }> {
  const secret = nonempty(env.STRIPE_SECRET_KEY);
  if (!secret) throw new Error('Stripe is not configured');
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret}`,
    'Stripe-Version': nonempty(env.STRIPE_API_VERSION) || STRIPE_API_VERSION,
  };
  if (init.body !== undefined) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  if (init.idempotencyKey) headers['Idempotency-Key'] = init.idempotencyKey;
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: init.method,
    headers,
    body: init.body,
    signal: AbortSignal.timeout(12_000),
  });
  const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: response.ok, status: response.status, json };
}

export function stripeErrorMessage(payload: Record<string, unknown>, fallback: string): string {
  const error = payload.error;
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    const message = redactSecrets(error.message);
    return message ? `${fallback} ${message}` : fallback;
  }
  return fallback;
}

export function checkoutFormBody(product: CatalogProduct, origin: string, price: string): string {
  const fields: Array<[string, string]> = [
    ['mode', product.billing],
    ['line_items[0][price]', price],
    ['line_items[0][quantity]', '1'],
    ['success_url', `${origin}/success?session_id={CHECKOUT_SESSION_ID}`],
    ['cancel_url', `${origin}/cancel`],
    ['client_reference_id', product.id],
    ['allow_promotion_codes', 'true'],
    ['billing_address_collection', 'required'],
    ['shipping_address_collection[allowed_countries][0]', 'US'],
    ['phone_number_collection[enabled]', 'true'],
    ['metadata[product_id]', product.id],
    ['metadata[product_name]', product.name],
    ['metadata[ship_start]', '2027-01'],
    ['integration_identifier', integrationIdentifier(product.id)],
    [
      'custom_text[submit][message]',
      'Preorder: your card is charged today. The first crate ships in January 2027.',
    ],
    [
      'custom_text[shipping_address][message]',
      'We ship to the contiguous United States only. We can’t ship to Alaska or Hawaii.',
    ],
  ];

  if (product.billing === 'subscription') {
    fields.push(
      ['subscription_data[metadata][product_id]', product.id],
      ['subscription_data[metadata][ship_start]', '2027-01'],
      ['subscription_data[description]', 'Northstar Crate monthly box. First ship January 2027.'],
    );
  } else {
    fields.push(
      ['customer_creation', 'always'],
      ['payment_intent_data[metadata][product_id]', product.id],
      ['payment_intent_data[metadata][ship_start]', '2027-01'],
      ['payment_intent_data[description]', `Northstar Crate ${product.name}`],
    );
  }

  return encodeForm(fields);
}

function shippingFields(prefix: string, payer: Payer, address: NormalizedAddress): Array<[string, string]> {
  const fields: Array<[string, string]> = [
    [`${prefix}[name]`, payer.name],
    [`${prefix}[phone]`, payer.phone],
    [`${prefix}[address][line1]`, address.line1],
    [`${prefix}[address][city]`, address.city],
    [`${prefix}[address][state]`, address.state],
    [`${prefix}[address][postal_code]`, address.postalCode],
    [`${prefix}[address][country]`, 'US'],
  ];
  if (address.line2) fields.push([`${prefix}[address][line2]`, address.line2]);
  return fields;
}

export function giftIntentFields(product: CatalogProduct, payer: Payer, address: NormalizedAddress): Array<[string, string]> {
  return [
    ['amount', String(product.amountCents)],
    ['currency', 'usd'],
    ['receipt_email', payer.email],
    ['description', `Northstar Crate ${product.name}. First ship January 2027.`],
    ['metadata[product_id]', product.id],
    ['metadata[product_name]', product.name],
    ['metadata[billing]', 'payment'],
    ['metadata[ship_start]', '2027-01'],
    ...shippingFields('shipping', payer, address),
  ];
}

export function customerFields(payer: Payer, address: NormalizedAddress, product: CatalogProduct): Array<[string, string]> {
  return [
    ['name', payer.name],
    ['email', payer.email],
    ['phone', payer.phone],
    ['metadata[product_id]', product.id],
    ...shippingFields('shipping', payer, address),
  ];
}

export function subscriptionFields(customerId: string, price: string, product: CatalogProduct): Array<[string, string]> {
  return [
    ['customer', customerId],
    ['items[0][price]', price],
    ['items[0][quantity]', '1'],
    ['payment_behavior', 'default_incomplete'],
    ['payment_settings[save_default_payment_method]', 'on_subscription'],
    ['billing_mode[type]', 'flexible'],
    ['expand[0]', 'latest_invoice.confirmation_secret'],
    ['description', 'Northstar Crate monthly box. First ship January 2027.'],
    ['metadata[product_id]', product.id],
    ['metadata[product_name]', product.name],
    ['metadata[billing]', 'subscription'],
    ['metadata[ship_start]', '2027-01'],
  ];
}

function clientSecretFromSubscription(json: Record<string, unknown>): string | undefined {
  const invoice = json.latest_invoice;
  if (!invoice || typeof invoice !== 'object') return undefined;
  const confirmation = 'confirmation_secret' in invoice ? invoice.confirmation_secret : undefined;
  if (confirmation && typeof confirmation === 'object' && 'client_secret' in confirmation && typeof confirmation.client_secret === 'string') {
    return confirmation.client_secret;
  }
  const paymentIntent = 'payment_intent' in invoice ? invoice.payment_intent : undefined;
  if (paymentIntent && typeof paymentIntent === 'object' && 'client_secret' in paymentIntent && typeof paymentIntent.client_secret === 'string') {
    return paymentIntent.client_secret;
  }
  return undefined;
}

export async function createGiftPayment(
  env: NorthstarEnv,
  product: CatalogProduct,
  payer: Payer,
  address: NormalizedAddress,
  idempotencyKey: string,
): Promise<{ clientSecret: string } | { error: string; status: number }> {
  try {
    const result = await stripeRequest(env, 'payment_intents', {
      method: 'POST',
      body: encodeForm(giftIntentFields(product, payer, address)),
      idempotencyKey,
    });
    const clientSecret = typeof result.json.client_secret === 'string' ? result.json.client_secret : '';
    if (!result.ok || !clientSecret.startsWith('pi_')) {
      console.error('stripe_payment_intent_failed', result.status, stripeErrorCode(result.json));
      return { error: stripeErrorMessage(result.json, 'Stripe couldn’t start this payment.'), status: 502 };
    }
    return { clientSecret };
  } catch (error) {
    console.error('stripe_payment_intent_unreachable', error instanceof Error ? error.name : 'error');
    return { error: 'We couldn’t reach Stripe. Try again in a minute.', status: 502 };
  }
}

export async function createMonthlySubscription(
  env: NorthstarEnv,
  product: CatalogProduct,
  payer: Payer,
  address: NormalizedAddress,
  idempotencyKey: string,
): Promise<{ clientSecret: string; customerId: string } | { error: string; status: number }> {
  const price = priceIdFor(env, product);
  if (!price) return { error: 'Checkout isn’t configured for this crate yet.', status: 200 };
  try {
    const customer = await stripeRequest(env, 'customers', {
      method: 'POST',
      body: encodeForm(customerFields(payer, address, product)),
      idempotencyKey: `${idempotencyKey}_customer`,
    });
    const customerId = typeof customer.json.id === 'string' ? customer.json.id : '';
    if (!customer.ok || !customerId.startsWith('cus_')) {
      console.error('stripe_customer_failed', customer.status, stripeErrorCode(customer.json));
      return { error: stripeErrorMessage(customer.json, 'Stripe couldn’t save this delivery address.'), status: 502 };
    }
    const subscription = await stripeRequest(env, 'subscriptions', {
      method: 'POST',
      body: encodeForm(subscriptionFields(customerId, price, product)),
      idempotencyKey: `${idempotencyKey}_subscription`,
    });
    const clientSecret = clientSecretFromSubscription(subscription.json);
    if (!subscription.ok || !clientSecret) {
      console.error('stripe_subscription_failed', subscription.status, stripeErrorCode(subscription.json));
      return { error: stripeErrorMessage(subscription.json, 'Stripe couldn’t start this subscription.'), status: 502 };
    }
    const paymentIntentId = clientSecret.split('_secret_')[0];
    if (paymentIntentId.startsWith('pi_')) {
      await stripeRequest(env, `payment_intents/${paymentIntentId}`, {
        method: 'POST',
        body: encodeForm([
          ['receipt_email', payer.email],
          ['metadata[product_id]', product.id],
          ['metadata[billing]', 'subscription'],
          ['metadata[ship_start]', '2027-01'],
          ...shippingFields('shipping', payer, address),
        ]),
        idempotencyKey: `${idempotencyKey}_intent`,
      });
    }
    return { clientSecret, customerId };
  } catch (error) {
    console.error('stripe_subscription_unreachable', error instanceof Error ? error.name : 'error');
    return { error: 'We couldn’t reach Stripe. Try again in a minute.', status: 502 };
  }
}

export async function retrievePaymentIntent(
  env: NorthstarEnv,
  paymentIntentId: string,
): Promise<{ ok: true; intent: Record<string, unknown> } | { ok: false; error: string; status: number }> {
  if (!/^pi_[A-Za-z0-9_]+$/.test(paymentIntentId)) {
    return { ok: false, error: 'That payment link doesn’t look right.', status: 400 };
  }
  try {
    const result = await stripeRequest(env, `payment_intents/${encodeURIComponent(paymentIntentId)}`, { method: 'GET' });
    if (!result.ok) {
      console.error('stripe_intent_lookup_failed', result.status, stripeErrorCode(result.json));
      return { ok: false, error: 'We couldn’t look up that payment.', status: 502 };
    }
    return { ok: true, intent: result.json };
  } catch (error) {
    console.error('stripe_intent_lookup_unreachable', error instanceof Error ? error.name : 'error');
    return { ok: false, error: 'We couldn’t reach Stripe.', status: 502 };
  }
}

export async function createCheckoutSession(
  env: NorthstarEnv,
  product: CatalogProduct,
  origin: string,
  idempotencyKey: string,
): Promise<{ url: string } | { error: string; status: number }> {
  const price = priceIdFor(env, product);
  if (!price) return { error: 'Checkout isn’t configured for this crate yet.', status: 200 };
  try {
    const result = await stripeRequest(env, 'checkout/sessions', {
      method: 'POST',
      body: checkoutFormBody(product, origin, price),
      idempotencyKey,
    });
    const url = httpsHost(result.json.url, CHECKOUT_HOST);
    if (!result.ok || !url) {
      console.error('stripe_checkout_failed', result.status, stripeErrorCode(result.json));
      return {
        error: stripeErrorMessage(result.json, 'Stripe couldn’t start checkout.'),
        status: 502,
      };
    }
    return { url };
  } catch (error) {
    console.error('stripe_checkout_unreachable', error instanceof Error ? error.name : 'error');
    return { error: 'We couldn’t reach Stripe. Try again in a minute.', status: 502 };
  }
}

export async function retrieveCheckoutSession(
  env: NorthstarEnv,
  sessionId: string,
): Promise<{ ok: true; session: Record<string, unknown> } | { ok: false; error: string; status: number }> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    return { ok: false, error: 'That checkout link doesn’t look right.', status: 400 };
  }
  try {
    const result = await stripeRequest(env, `checkout/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'GET',
    });
    if (!result.ok) {
      console.error('stripe_session_failed', result.status, stripeErrorCode(result.json));
      return { ok: false, error: 'We couldn’t look up that checkout.', status: 502 };
    }
    return { ok: true, session: result.json };
  } catch (error) {
    console.error('stripe_session_unreachable', error instanceof Error ? error.name : 'error');
    return { ok: false, error: 'We couldn’t reach Stripe.', status: 502 };
  }
}

export async function createPortalSession(
  env: NorthstarEnv,
  customerId: string,
  returnUrl: string,
): Promise<{ url: string } | { error: string; status: number }> {
  if (!customerId.startsWith('cus_')) return { error: 'No billing profile on that checkout.', status: 400 };
  try {
    const result = await stripeRequest(env, 'billing_portal/sessions', {
      method: 'POST',
      body: encodeForm([
        ['customer', customerId],
        ['return_url', returnUrl],
      ]),
    });
    const url = httpsHost(result.json.url, PORTAL_HOST);
    if (!result.ok || !url) {
      console.error('stripe_portal_failed', result.status, stripeErrorCode(result.json));
      return { error: 'The billing portal isn’t available yet. Email hello@northstarcrate.com.', status: 502 };
    }
    return { url };
  } catch (error) {
    console.error('stripe_portal_unreachable', error instanceof Error ? error.name : 'error');
    return { error: 'We couldn’t reach Stripe.', status: 502 };
  }
}

function stripeErrorCode(payload: Record<string, unknown>): string {
  const error = payload.error;
  if (error && typeof error === 'object') {
    if ('code' in error && typeof error.code === 'string') return error.code;
    if ('type' in error && typeof error.type === 'string') return error.type;
  }
  return 'unknown';
}

export function productFromSession(session: Record<string, unknown>): CatalogProduct | undefined {
  const metadata = session.metadata;
  const id =
    metadata && typeof metadata === 'object' && 'product_id' in metadata && typeof metadata.product_id === 'string'
      ? metadata.product_id
      : typeof session.client_reference_id === 'string'
        ? session.client_reference_id
        : '';
  return getProduct(id);
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
  toleranceSeconds = 300,
  nowSeconds = Date.now() / 1000,
): Promise<boolean> {
  if (!header || !secret) return false;
  const parts = header.split(',').map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith('t='))?.slice(2);
  const signatures = parts.filter((part) => part.startsWith('v1=')).map((part) => part.slice(3).toLowerCase());
  if (!timestamp || signatures.length === 0) return false;
  const timestampNumber = Number(timestamp);
  if (!Number.isFinite(timestampNumber)) return false;
  if (Math.abs(nowSeconds - timestampNumber) > toleranceSeconds) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`));
  const expected = [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return signatures.some((signature) => timingSafeEqual(signature, expected));
}
