import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleApi } from '../src/server/api';
import type { D1Database, D1Prepared, NorthstarEnv } from '../src/server/types';

const origin = 'https://northstar.example';
const sub = { id: 'sub_own', customer: 'cus_owner', metadata: { product_id: 'monthly' }, status: 'active', cancel_at_period_end: false };
const checkoutEmail = 'owner@example.com';
let sqlite: DatabaseSync | undefined;
afterEach(() => { sqlite?.close(); sqlite = undefined; vi.unstubAllGlobals(); });

function setup() {
  sqlite = new DatabaseSync(':memory:');
  for (const file of ['0001_admin', '0002_customer_billing']) sqlite.exec(readFileSync('migrations/' + file + '.sql', 'utf8'));
  sqlite.prepare("INSERT INTO customers (id,email,created_at) VALUES (?,?,?)").run(sub.customer, checkoutEmail, '2027-01-01');
  sqlite.prepare("INSERT INTO subscriptions (id,customer_id,status,price_cents,created_at) VALUES (?,?,?,?,?)").run(sub.id, sub.customer, 'active', 5500, '2027-01-01');
  let link = '';
  const call = vi.fn(async (input: string, options?: RequestInit) => {
    const url = new URL(input);
    if (url.origin === 'https://api.resend.com') {
      const message = JSON.parse(String(options?.body));
      expect(message.to).toEqual([checkoutEmail]);
      link = /#verify=([a-f0-9]{64})/.exec(message.text)?.[1] || '';
      return Response.json({ id: 'email_stub' });
    }
    if (url.pathname === '/v1/subscriptions/sub_own') {
      if (options?.method === 'POST') {
        const body = new URLSearchParams(String(options.body));
        return Response.json({ ...sub, cancel_at_period_end: body.has('cancel_at_period_end') });
      }
      return Response.json(sub);
    }
    if (url.pathname === '/v1/setup_intents') return Response.json({ client_secret: 'fixture_value' });
    if (url.pathname.startsWith('/v1/setup_intents/')) {
      const customer = url.pathname.endsWith('seti_own') ? sub.customer : 'cus_other';
      return Response.json({ status: 'succeeded', customer, payment_method: 'pm_stub',
        metadata: { northstar_subscription: sub.id }, created: Math.floor(Date.now() / 1000) });
    }
    throw Error('Unexpected mock operation');
  });
  vi.stubGlobal('fetch', call);
  const db: D1Database = {
    prepare(query) {
      const stmt = sqlite!.prepare(query);
      const bind = (args: SQLInputValue[]): D1Prepared => ({
        bind: (...args) => bind(args as SQLInputValue[]),
        async first<T>() { return (stmt.get(...args) ?? null) as T | null; },
        async all<T>() { return { results: stmt.all(...args) as T[] }; },
        async run() { return stmt.run(...args); },
      });
      return bind([]);
    },
  };
  const env: NorthstarEnv = { DB: db, STRIPE_SECRET_KEY: 'fixture', STRIPE_PUBLISHABLE_KEY: 'pk_test_fixture',
    BILLING_ORIGIN: origin, BILLING_EMAIL_FROM: 'billing@example.com', BILLING_EMAIL_API_KEY: 'fixture' };
  const request = (action: string, body?: object, cookie?: string, from = origin, at = origin) => handleApi(new Request(at + '/api/billing/' + action, {
    method: body ? 'POST' : 'GET', headers: { origin: from, ...(cookie ? { cookie } : {}), 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  }), env);
  async function login() {
    expect((await request('request-link', { email: checkoutEmail })).status).toBe(200);
    expect(link).not.toBe('');
    return request('verify', { token: link });
  }
  return { request, call, login, get link() { return link; } };
}

describe('Northstar Crate on-site billing', () => {
  it('uses a single-use email link and a revocable secure session', async () => {
    const fixture = setup();
    expect((await fixture.request('account')).status).toBe(401);
    const unknown = await fixture.request('request-link', { email: 'unknown@example.com' });
    expect(unknown.status).toBe(200);
    expect(fixture.call).not.toHaveBeenCalled();
    const verified = await fixture.login();
    const header = verified.headers.get('set-cookie') || '';
    expect(header).toContain('HttpOnly; Secure; SameSite=Strict');
    expect((await fixture.request('verify', { token: fixture.link })).status).toBe(401);
    const cookie = header.split(';')[0];
    const account = await fixture.request('account', undefined, cookie);
    expect(await account.json()).toMatchObject({ plans: [{ id: 'sub_own', status: 'active' }] });
    expect((await fixture.request('logout', {}, cookie)).status).toBe(200);
    expect((await fixture.request('account', undefined, cookie)).status).toBe(401);
  });

  it('sends a sign-in link from www when billing is configured on the apex', async () => {
    const fixture = setup();
    const www = 'https://www.northstar.example';
    expect((await fixture.request('request-link', { email: checkoutEmail }, undefined, www, www)).status).toBe(200);
    expect(fixture.link).not.toBe('');
    expect((await fixture.request('request-link', { email: checkoutEmail }, undefined, 'https://shop.northstar.example', 'https://shop.northstar.example')).status).toBe(503);
  });

  it('schedules cancellation only for the signed-in subscriber and from this site', async () => {
    const fixture = setup();
    const cookie = (await fixture.login()).headers.get('set-cookie')!.split(';')[0];
    expect((await fixture.request('cancel', { subscriptionId: 'sub_other' }, cookie)).status).toBe(404);
    expect((await fixture.request('cancel', { subscriptionId: sub.id }, cookie, 'https://elsewhere.example')).status).toBe(403);
    const response = await fixture.request('cancel', { subscriptionId: sub.id }, cookie);
    expect(await response.json()).toMatchObject({ plan: { cancelAtPeriodEnd: true } });
  });

  it('saves a Stripe-verified card for the subscriber without a portal or charge', async () => {
    const fixture = setup();
    const cookie = (await fixture.login()).headers.get('set-cookie')!.split(';')[0];
    const start = await fixture.request('card-start', { subscriptionId: sub.id }, cookie);
    expect(await start.json()).toMatchObject({ clientSecret: 'fixture_value' });
    expect((await fixture.request('card-save', { subscriptionId: sub.id, setupIntentId: 'seti_other' }, cookie)).status).toBe(400);
    expect((await fixture.request('card-save', { subscriptionId: sub.id, setupIntentId: 'seti_own' }, cookie)).status).toBe(200);
    const calls = fixture.call.mock.calls;
    expect(calls.some(([url, options]) => url.endsWith('/subscriptions/sub_own') && options?.body === 'default_payment_method=pm_stub')).toBe(true);
    expect(calls.some(([url]) => /billing_portal|payment_intents/.test(url))).toBe(false);
  });
});
