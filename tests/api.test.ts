import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { products, formatPrice, getProduct } from '../src/config/products';
import { handleApi } from '../src/server/api';
import { shippingError } from '../src/server/shipping';
import { giftIntentFields, subscriptionFields, verifyStripeSignature } from '../src/server/stripe';
import { getStore } from '../src/server/admin/store';
import type { D1Database, D1Prepared, KvLike, NorthstarEnv } from '../src/server/types';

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
    expect(getProduct('hennepin')?.amountCents).toBe(5500);
    expect(getProduct('state')?.amountCents).toBe(7900);
    expect(getProduct('superior')?.amountCents).toBe(9900);
    expect(getProduct('monthly')?.id).toBe('hennepin');
    expect(getProduct('gift')?.id).toBe('state');
    expect(getProduct('gift-premium')?.id).toBe('superior');
    expect(getProduct('gift-3')).toBeUndefined();
    expect(getProduct('gift-6')).toBeUndefined();
    expect(getProduct('hennepin')?.billing).toBe('subscription');
    expect(products.every((product) => product.billing === 'subscription')).toBe(true);
    expect(formatPrice(5500)).toBe('$55');
    expect(formatPrice(6550)).toBe('$65.50');
  });
});

const deliverable = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '6125550134',
  line1: '123 Nicollet Mall',
  city: 'Minneapolis',
  state: 'MN',
  postalCode: '55401',
  country: 'US',
};

describe('shipping', () => {
  it('accepts a lower-48 address and rejects the places we do not ship', () => {
    expect(shippingError(deliverable)).toBeNull();
    expect(shippingError({ ...deliverable, state: 'AK', city: 'Anchorage', postalCode: '99501' })).toMatch(/lower 48/i);
    expect(shippingError({ ...deliverable, state: 'HI', city: 'Honolulu', postalCode: '96813' })).toMatch(/lower 48/i);
    expect(shippingError({ ...deliverable, state: 'PR', city: 'San Juan', postalCode: '00901' })).toMatch(/lower 48/i);
    expect(shippingError({ ...deliverable, state: 'AE', city: 'APO', postalCode: '09012' })).toMatch(/lower 48/i);
    expect(shippingError({ ...deliverable, city: 'FPO' })).toMatch(/lower 48/i);
    expect(shippingError({ ...deliverable, state: 'MN', postalCode: '99501' })).toMatch(/lower 48/i);
  });
});

describe('checkout', () => {
  it('stays in demo mode without keys and does not call Stripe', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await handleApi(post('/api/checkout/prepare', { productId: 'monthly', ...deliverable }), {});
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ configured: false, code: 'not_configured' });
    expect(body.message).toMatch(/isn't configured/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects Alaska before creating a payment', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await handleApi(
      post('/api/shipping', { ...deliverable, state: 'AK', city: 'Anchorage', postalCode: '99501' }),
      { STRIPE_SECRET_KEY: 'restricted_key_for_tests', STRIPE_PUBLISHABLE_KEY: 'pk_test_publishable' },
    );
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('builds a gift PaymentIntent and a monthly subscription without payment method types', () => {
    const gift = getProduct('gift');
    const monthly = getProduct('monthly');
    expect(gift && monthly).toBeTruthy();
    const intent = new URLSearchParams(
      giftIntentFields(gift!, deliverable, {
        line1: deliverable.line1,
        line2: '',
        city: deliverable.city,
        state: 'MN',
        postalCode: '55401',
        country: 'US',
      })
        .map(([key, value]) => `${key}=${value}`)
        .join('&'),
    );
    expect(intent.get('amount')).toBe('7900');
    expect(intent.get('currency')).toBe('usd');
    expect(intent.get('metadata[billing]')).toBe('payment');
    expect(JSON.stringify(giftIntentFields(gift!, deliverable, {
      line1: '1',
      line2: '',
      city: 'Minneapolis',
      state: 'MN',
      postalCode: '55401',
      country: 'US',
    }))).not.toContain('payment_method_types');
    const subscription = subscriptionFields('cus_123', 'price_monthly_test', monthly!).map(([key]) => key);
    expect(subscription).toContain('payment_behavior');
    expect(subscription).toContain('expand[0]');
    expect(subscription.join(' ')).not.toContain('payment_method_types');
  });

  it('starts a monthly subscription for The State Box', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const path = String(url);
      if (path.includes('/v1/customers')) {
        return new Response(JSON.stringify({ id: 'cus_123' }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (path.includes('/v1/subscriptions')) {
        return new Response(JSON.stringify({
          id: 'sub_123',
          latest_invoice: { confirmation_secret: { client_secret: 'pi_123_secret_abc' } },
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response(JSON.stringify({ id: 'pi_123' }), { status: 200, headers: { 'content-type': 'application/json' } });
    });
    vi.stubGlobal('fetch', fetchMock);
    const env: NorthstarEnv = {
      STRIPE_SECRET_KEY: 'restricted_key_for_tests',
      STRIPE_PUBLISHABLE_KEY: 'pk_test_publishable',
      STRIPE_PRICE_GIFT: 'price_gift_test',
    };
    const response = await handleApi(post('/api/checkout/prepare', { productId: 'gift', ...deliverable }), env);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ configured: true, clientSecret: 'pi_123_secret_abc', billing: 'subscription' });
    expect(fetchMock.mock.calls.some((call) => String(call[0]).includes('/v1/subscriptions'))).toBe(true);
  });
});

describe('customer billing handoff', () => {
  it('requires proof of payment ownership and returns no customer information', async () => {
    const intent = { client_secret: 'pi_invoice_secret_sample', status: 'succeeded', receipt_email: 'fan@example.com', metadata: { product_id: 'gift' } };
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(intent)));
    const env = { STRIPE_SECRET_KEY: 'sandbox_example' };
    const id = { paymentIntentId: 'pi_invoice' };
    expect((await handleApi(post('/api/payment-status', id), env)).status).toBe(403);
    const response = await handleApi(post('/api/payment-status', { ...id, clientSecret: intent.client_secret }), env);
    expect(await response.json()).toEqual({ ok: true, paymentStatus: 'succeeded', productName: 'The State Box' });
  });

  it('does not enable live checkout with only Stripe keys and prices', async () => {
    const env = { STRIPE_SECRET_KEY: 'example', STRIPE_PUBLISHABLE_KEY: 'pk_live_example', STRIPE_PRICE_GIFT: 'price_example' };
    const response = await handleApi(new Request(ORIGIN + '/api/config'), env);
    expect(await response.json()).toEqual({ configured: false, publishableKey: null, accounts: false });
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

  it('writes the first monthly box and its paid renewal to D1 once and flags missing shipping addresses', async () => {
    const sql = new DatabaseSync(':memory:');
    try {
      sql.exec(readFileSync('migrations/0001_admin.sql', 'utf8'));
      const db: D1Database = {
        prepare(query) {
          const statement = sql.prepare(query);
          const bound = (values: SQLInputValue[]): D1Prepared => ({
            bind: (...input) => bound(input as SQLInputValue[]),
            async first<T>() { return (statement.get(...values) ?? null) as T | null; },
            async all<T>() { return { results: statement.all(...values) as T[] }; },
            async run() { return statement.run(...values); },
          });
          return bound([]);
        },
      };
      const { kv } = memoryKv();
      const env: NorthstarEnv = { DB: db, NORTHSTAR_KV: kv, STRIPE_WEBHOOK_SECRET: secret };
      const send = async (eventId: string, type: string, object: object) => {
        const body = JSON.stringify({ id: eventId, type, data: { object } });
        return handleApi(new Request(ORIGIN + '/api/webhook', {
          method: 'POST', body, headers: { 'stripe-signature': await sign(body, secret) },
        }), env);
      };
      const metadata = { product_id: 'monthly', ship_start: '2027-01', billing_start_month: '2026-12' };
      const base = {
        customer: 'cus_fixture', amount_paid: 5500, currency: 'usd', status: 'paid',
        customer_email: 'fan@example.com', customer_name: 'Ada', customer_phone: '6125550134',
        customer_shipping: { name: 'Ada', address: { line1: '123 Main', city: 'Minneapolis', state: 'MN', postal_code: '55401', country: 'US' } },
        parent: { type: 'subscription_details', subscription_details: { subscription: 'sub_fixture', metadata } },
        created: Date.parse('2027-01-10') / 1000,
        lines: { data: [{ parent: { type: 'subscription_item_details', subscription_item_details: { proration: false } }, period: { start: Date.parse('2027-01-10') / 1000 } }] },
      };
      const first = { ...base, id: 'in_first', billing_reason: 'subscription_create' };
      const renewal = { ...base, id: 'in_renewal', billing_reason: 'subscription_cycle' };
      expect((await send('evt_first', 'invoice.paid', first)).status).toBe(200);
      expect((await send('evt_renewal', 'invoice.paid', renewal)).status).toBe(200);
      expect((await send('evt_renewal_replay', 'invoice.paid', renewal)).status).toBe(200);
      await send('evt_monthly_intent', 'payment_intent.succeeded', { id: 'pi_monthly', metadata, receipt_email: 'fan@example.com' });
      await send('evt_failed_invoice', 'invoice.payment_failed', { ...renewal, id: 'in_failed' });
      await send('evt_missing_shipping', 'invoice.paid', { ...renewal, id: 'in_missing', customer_shipping: null });
      await send('evt_gift', 'payment_intent.succeeded', { id: 'pi_gift', metadata: { product_id: 'gift', ship_start: '2027-01' }, amount: 7900, receipt_email: 'gift@example.com', shipping: base.customer_shipping });
      await send('evt_subscription', 'customer.subscription.updated', { id: 'sub_fixture', customer: 'cus_fixture', status: 'active', metadata });
      expect(sql.prepare('SELECT id, cycle, status, amount_cents FROM orders ORDER BY id').all()).toEqual([
        { id: 'in_first', cycle: '2027-01', status: 'new', amount_cents: 5500 },
        { id: 'in_missing', cycle: '2027-02', status: 'issue', amount_cents: 5500 },
        { id: 'in_renewal', cycle: '2027-02', status: 'new', amount_cents: 5500 },
        { id: 'pi_gift', cycle: '2027-01', status: 'new', amount_cents: 7900 },
      ]);
      expect(await getStore(env).packing('2027-02')).toHaveLength(1);
    } finally { sql.close(); }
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
