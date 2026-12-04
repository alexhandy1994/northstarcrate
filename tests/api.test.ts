import { execFileSync } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { products, formatPrice, getProduct } from '../src/config/products';
import { handleApi } from '../src/server/api';
import { checkoutFormBody, verifyStripeSignature } from '../src/server/stripe';
import type { KvLike, NorthstarEnv } from '../src/server/types';

const ORIGIN = 'http://127.0.0.1:4317';

function memoryKv(): { kv: KvLike; map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    kv: {
      async get(key) {
        return map.get(key) ?? null;
      },
      async put(key, value) {
        map.set(key, value);
      },
    },
  };
}

function post(path: string, body: unknown, init?: { html?: boolean; origin?: string }): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: {
      origin: init?.origin ?? ORIGIN,
      'content-type': 'application/json',
      accept: init?.html ? 'text/html' : 'application/json',
    },
    body: JSON.stringify(body),
  });
}

async function sign(payload: string, secret: string, timestamp = Math.floor(Date.now() / 1000)): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`));
  const hex = [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `t=${timestamp},v1=${hex}`;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('catalog', () => {
  it('keeps the launch prices in one place', () => {
    expect(getProduct('monthly')?.amountCents).toBe(5500);
    expect(getProduct('gift')?.amountCents).toBe(7900);
    expect(getProduct('gift-3')?.amountCents).toBe(16500);
    expect(getProduct('gift-6')?.amountCents).toBe(33000);
    expect(getProduct('monthly')?.billing).toBe('subscription');
    expect(products.filter((product) => product.id !== 'monthly').every((product) => product.billing === 'payment')).toBe(true);
    expect(formatPrice(5500)).toBe('$55');
    expect(formatPrice(6550)).toBe('$65.50');
  });
});

describe('checkout', () => {
  it('stays in demo mode without keys and does not call Stripe', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await handleApi(post('/api/checkout', { productId: 'monthly' }), {});
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ configured: false, code: 'not_configured' });
    expect(body.message).toMatch(/isn't configured/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects an unknown product and a cross-origin post', async () => {
    const unknown = await handleApi(post('/api/checkout', { productId: 'nope' }), {});
    expect(unknown.status).toBe(400);
    const foreign = await handleApi(post('/api/checkout', { productId: 'monthly' }, { origin: 'https://evil.example' }), {});
    expect(foreign.status).toBe(403);
  });

  it('builds a subscription session without payment method types', () => {
    const monthly = getProduct('monthly');
    expect(monthly).toBeTruthy();
    const body = checkoutFormBody(monthly!, ORIGIN, 'price_monthly_test');
    expect(body).toContain('mode=subscription');
    expect(body).toContain('line_items%5B0%5D%5Bprice%5D=price_monthly_test');
    expect(body).toContain('{CHECKOUT_SESSION_ID}');
    expect(body).not.toContain('%7BCHECKOUT_SESSION_ID%7D');
    expect(body).not.toContain('payment_method_types');
    expect(body).not.toContain('automatic_tax');
    expect(body).toContain('shipping_address_collection%5Ballowed_countries%5D%5B0%5D=US');
    expect(body).toMatch(/integration_identifier=northstar_monthly_[a-z]{8}/);
    const gift = checkoutFormBody(getProduct('gift')!, ORIGIN, 'price_gift_test');
    expect(gift).toContain('mode=payment');
    expect(gift).toContain('customer_creation=always');
    expect(gift).not.toContain('subscription_data');
  });

  it('redirects JSON clients to a Stripe-hosted checkout URL', async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      expect(String((init.headers as Record<string, string>).Authorization)).toBe('Bearer restricted_key_for_tests');
      expect(String((init.headers as Record<string, string>)['Stripe-Version'])).toBe('2026-11-18.endive');
      expect(String(init.body)).not.toContain('payment_method_types');
      return new Response(JSON.stringify({ id: 'cs_test_123', url: 'https://checkout.stripe.com/c/pay/cs_test_123' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const env: NorthstarEnv = { STRIPE_SECRET_KEY: 'restricted_key_for_tests', STRIPE_PRICE_MONTHLY: 'price_monthly_test' };
    const response = await handleApi(post('/api/checkout', { productId: 'monthly' }), env);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.url).toBe('https://checkout.stripe.com/c/pay/cs_test_123');
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

describe('signup and contact', () => {
  it('does not store an address when KV is missing', async () => {
    const response = await handleApi(post('/api/subscribe', { email: 'Fan@Example.com', source: 'home' }), {});
    const body = await response.json();
    expect(body).toMatchObject({ ok: true, stored: false, code: 'not_stored' });
  });

  it('stores a normalized signup and rejects a bad email', async () => {
    const { kv, map } = memoryKv();
    const saved = await handleApi(post('/api/subscribe', { email: 'Fan@Example.com' }), { NORTHSTAR_KV: kv });
    expect(await saved.json()).toMatchObject({ stored: true });
    expect(JSON.parse(map.get('signup:fan@example.com') || '{}').email).toBe('fan@example.com');
    const bad = await handleApi(post('/api/subscribe', { email: 'not-an-email' }), { NORTHSTAR_KV: kv });
    expect(bad.status).toBe(400);
  });

  it('ignores the honeypot field', async () => {
    const { kv, map } = memoryKv();
    const response = await handleApi(post('/api/subscribe', { email: 'fan@example.com', northstar_hp: 'spam' }), {
      NORTHSTAR_KV: kv,
    });
    expect((await response.json()).stored).toBe(true);
    expect(map.size).toBe(0);
  });

  it('keeps a contact message only when KV is bound', async () => {
    const missing = await handleApi(post('/api/contact', { name: 'Ada', email: 'ada@example.com', message: 'Hi' }), {});
    expect((await missing.json()).stored).toBe(false);
    const { kv, map } = memoryKv();
    const saved = await handleApi(
      post('/api/contact', { name: 'Ada', email: 'ada@example.com', message: 'Where is my crate?' }),
      { NORTHSTAR_KV: kv },
    );
    expect((await saved.json()).stored).toBe(true);
    expect([...map.keys()].some((key) => key.startsWith('contact:'))).toBe(true);
  });
});

describe('webhooks', () => {
  const secret = 'webhook_signing_secret_value';

  it('rejects a bad signature and a missing secret', async () => {
    const { kv, map } = memoryKv();
    const payload = JSON.stringify({ id: 'evt_test_1', type: 'checkout.session.completed', data: { object: {} } });
    const missing = await handleApi(
      new Request(`${ORIGIN}/api/webhook`, { method: 'POST', body: payload, headers: { 'stripe-signature': 't=1,v1=abcd' } }),
      { NORTHSTAR_KV: kv },
    );
    expect(missing.status).toBe(503);
    const header = await sign(payload, secret);
    const bad = await handleApi(
      new Request(`${ORIGIN}/api/webhook`, {
        method: 'POST',
        body: payload + ' ',
        headers: { 'stripe-signature': header },
      }),
      { STRIPE_WEBHOOK_SECRET: secret, NORTHSTAR_KV: kv },
    );
    expect(bad.status).toBe(400);
    expect(map.size).toBe(0);
  });

  it('stores a paid order, skips street addresses, and does not fulfill an unpaid session', async () => {
    const { kv, map } = memoryKv();
    const paid = {
      id: 'evt_paid_1',
      type: 'checkout.session.completed',
      livemode: false,
      data: {
        object: {
          id: 'cs_paid_1',
          payment_status: 'paid',
          mode: 'subscription',
          amount_total: 5500,
          currency: 'usd',
          metadata: { product_id: 'monthly' },
          customer_details: { email: 'fan@example.com' },
          shipping_details: { name: 'Ada Lovelace', address: { line1: '123 Secret Street', city: 'Minneapolis', state: 'MN', postal_code: '55401', country: 'US' } },
        },
      },
    };
    const payload = JSON.stringify(paid);
    const response = await handleApi(
      new Request(`${ORIGIN}/api/webhook`, { method: 'POST', body: payload, headers: { 'stripe-signature': await sign(payload, secret) } }),
      { STRIPE_WEBHOOK_SECRET: secret, NORTHSTAR_KV: kv },
    );
    expect(await response.json()).toMatchObject({ received: true, stored: true, fulfilled: true });
    const order = JSON.parse(map.get('order:cs_paid_1') || '{}');
    expect(order.fulfilled).toBe(true);
    expect(order.shipping.city).toBe('Minneapolis');
    expect(JSON.stringify(order)).not.toContain('123 Secret Street');

    const again = await handleApi(
      new Request(`${ORIGIN}/api/webhook`, { method: 'POST', body: payload, headers: { 'stripe-signature': await sign(payload, secret) } }),
      { STRIPE_WEBHOOK_SECRET: secret, NORTHSTAR_KV: kv },
    );
    expect(await again.json()).toMatchObject({ duplicate: true });

    const unpaidPayload = JSON.stringify({
      id: 'evt_unpaid_1',
      type: 'checkout.session.completed',
      data: { object: { id: 'cs_unpaid_1', payment_status: 'unpaid', mode: 'payment', metadata: { product_id: 'gift' } } },
    });
    await handleApi(
      new Request(`${ORIGIN}/api/webhook`, {
        method: 'POST',
        body: unpaidPayload,
        headers: { 'stripe-signature': await sign(unpaidPayload, secret) },
      }),
      { STRIPE_WEBHOOK_SECRET: secret, NORTHSTAR_KV: kv },
    );
    expect(JSON.parse(map.get('order:cs_unpaid_1') || '{}').fulfilled).toBe(false);
  });

  it('asks Stripe to retry when storage is not bound', async () => {
    const payload = JSON.stringify({
      id: 'evt_nostore_1',
      type: 'invoice.paid',
      data: { object: { id: 'in_1', amount_paid: 5500 } },
    });
    const response = await handleApi(
      new Request(`${ORIGIN}/api/webhook`, { method: 'POST', body: payload, headers: { 'stripe-signature': await sign(payload, secret) } }),
      { STRIPE_WEBHOOK_SECRET: secret },
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ code: 'no_storage' });
  });

  it('rejects an old signature', async () => {
    const old = await verifyStripeSignature('{}', await sign('{}', secret, 1_700_000_000), secret, 300, 1_800_000_000);
    expect(old).toBe(false);
    const header = await sign('{}', secret, 1_800_000_000);
    expect(await verifyStripeSignature('{}', header, secret, 300, 1_800_000_010)).toBe(true);
    expect(await verifyStripeSignature('{}', header, 'other_secret', 300, 1_800_000_010)).toBe(false);
  });
});

describe('secrets', () => {
  it('finds no Stripe keys in the repo', () => {
    expect(() => execFileSync('node', ['scripts/check-secrets.mjs'], { stdio: 'pipe' })).not.toThrow();
  });
});
