import { billingConfigured, billingSite } from './billing-config';
import { isEmail, json, readFields } from './http';
import { encodeForm, publishableKey, stripeRequest } from './stripe';
import { nonempty, type NorthstarEnv } from './types';

const sessionCookie = '__Host-northstar_billing';
const loginSeconds = 15 * 60;
const sessionSeconds = 8 * 60 * 60;
const validToken = (value: string) => /^[a-f0-9]{64}$/.test(value);
const subId = (value: string) => /^sub_[A-Za-z0-9_]{1,120}$/.test(value);
const intentId = (value: string) => /^seti_[A-Za-z0-9_]{1,120}$/.test(value);
const note = (message: string, status: number) => json({ message }, status);
const accepted = () => json({ message: 'If that email has a subscription, a sign-in link is on its way.' });
const hex = (bytes: Uint8Array) => Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('');
const token = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const digest = async (value: string) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
const now = () => Math.floor(Date.now() / 1000);
const cookie = (value: string, seconds: number) => `${sessionCookie}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`;
const str = (value: unknown) => typeof value === 'string' ? value : '';
const obj = (value: unknown) => value && typeof value === 'object' ? value as Record<string, unknown> : {};

type Row = { id: string; customer_id: string };

async function customerSubs(env: NorthstarEnv, email: string) {
  return (await env.DB!.prepare(
    'SELECT subscriptions.id, subscriptions.customer_id FROM subscriptions JOIN customers ON customers.id = subscriptions.customer_id WHERE lower(customers.email) = ? ORDER BY subscriptions.created_at DESC LIMIT 25',
  ).bind(email).all<Row>()).results.filter((row) => subId(row.id) && /^cus_[A-Za-z0-9_]{1,120}$/.test(row.customer_id));
}

async function limit(env: NorthstarEnv, key: string, max: number) {
  const bucket = Math.floor(now() / loginSeconds);
  const row = await env.DB!.prepare(
    'INSERT INTO billing_rate (digest,bucket,count) VALUES (?,?,1) ON CONFLICT(digest,bucket) DO UPDATE SET count=count+1 RETURNING count',
  ).bind(await digest(key), bucket).first<{ count: number }>();
  return !!row && row.count <= max;
}

async function signIn(env: NorthstarEnv, request: Request, email: string): Promise<Response> {
  const db = env.DB!;
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  if (!await limit(env, 'ip:' + ip, 15) || !isEmail(email) || !await limit(env, 'email:' + email, 3)) return accepted();
  await db.prepare('DELETE FROM billing_tokens WHERE expires_at <= ?').bind(now()).run();
  await db.prepare('DELETE FROM billing_rate WHERE bucket < ?').bind(Math.floor(now() / loginSeconds) - 1).run();
  if (!(await customerSubs(env, email)).length) return accepted();
  const key = token();
  const hashed = await digest(key);
  await db.prepare('INSERT INTO billing_tokens (digest,email,expires_at,kind) VALUES (?,?,?,?)')
    .bind(hashed, email, now() + loginSeconds, 'login').run();
  const url = env.BILLING_ORIGIN + '/billing#verify=' + key;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'manual',
      headers: { authorization: 'Bearer ' + env.BILLING_EMAIL_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.BILLING_EMAIL_FROM, to: [email], subject: 'Sign in to Northstar Crate billing',
        text: `Open this link, then choose Continue to billing. It expires in 15 minutes.\n\n${url}\n\nIf you didn’t ask for this link, you can ignore this email.` }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return accepted();
    console.error('billing_signin_delivery_status', response.status);
  } catch { console.error('billing_signin_delivery_network_error'); }
  await db.prepare('DELETE FROM billing_tokens WHERE digest=?').bind(hashed).run();
  console.error('billing_signin_delivery_failed');
  return accepted();
}

async function consume(env: NorthstarEnv, key: string) {
  if (!validToken(key)) return note('That sign-in link is invalid or expired. Request a new one.', 401);
  const db = env.DB!;
  const row = await db.prepare("DELETE FROM billing_tokens WHERE digest=? AND kind='login' AND expires_at>? RETURNING email")
    .bind(await digest(key), now()).first<{ email: string }>();
  if (!row) return note('That sign-in link is invalid or expired. Request a new one.', 401);
  const session = token();
  await db.prepare('INSERT INTO billing_tokens (digest,email,expires_at,kind) VALUES (?,?,?,?)')
    .bind(await digest(session), row.email, now() + sessionSeconds, 'session').run();
  const response = json({ message: 'Signed in.' });
  response.headers.set('set-cookie', cookie(session, sessionSeconds));
  return response;
}

async function getSession(request: Request, env: NorthstarEnv) {
  const key = request.headers.get('cookie')?.split(';').map((v) => v.trim()).find((v) => v.startsWith(sessionCookie + '='))?.slice(sessionCookie.length + 1) || '';
  if (!validToken(key)) return null;
  const hashed = await digest(key);
  const row = await env.DB!.prepare("SELECT email FROM billing_tokens WHERE digest=? AND kind='session' AND expires_at>?")
    .bind(hashed, now()).first<{ email: string }>();
  return row ? { email: row.email, hashed } : null;
}

async function subscription(env: NorthstarEnv, row: Row) {
  const result = await stripeRequest(env, 'subscriptions/' + row.id, { method: 'GET' });
  const productId = obj(result.json.metadata).product_id;
  if (!result.ok || result.json.customer !== row.customer_id || (productId !== 'monthly' && productId !== 'gift' && productId !== 'gift-premium')) return null;
  return result.json;
}

function view(item: Record<string, unknown>, id: string) {
  const items = obj(item.items).data;
  const periodEnd = (Array.isArray(items) ? obj(items[0]).current_period_end : undefined) ?? item.current_period_end;
  return { id, status: str(item.status), cancelAtPeriodEnd: item.cancel_at_period_end === true,
    periodEnd: typeof periodEnd === 'number' ? periodEnd : null };
}

export async function handleBilling(request: Request, env: NorthstarEnv, action: string): Promise<Response> {
  const configured = nonempty(env.BILLING_ORIGIN);
  if (!configured || !billingConfigured(env) || !nonempty(env.STRIPE_SECRET_KEY) || !billingSite(request.url, configured)) {
    return note('Online billing is not available here yet. Contact hello@northstarcrate.com.', 503);
  }
  const method = action === 'account' ? 'GET' : 'POST';
  if (request.method !== method) return note('Method not allowed.', 405);
  if (method === 'POST' && !billingSite(request.headers.get('origin') || '', configured)) return note('Open billing on the Northstar Crate site.', 403);
  const fields = method === 'POST' ? await readFields(request, 4096) : {};
  if (fields instanceof Response) return fields;
  if (action === 'request-link') return signIn(env, request, (fields.email || '').trim().toLowerCase());
  if (action === 'verify') return consume(env, fields.token || '');
  const session = await getSession(request, env);
  if (!session) return note('Sign in to manage your subscription.', 401);
  if (action === 'logout') {
    await env.DB!.prepare("DELETE FROM billing_tokens WHERE digest=? AND kind='session'").bind(session.hashed).run();
    const response = json({ message: 'Signed out.' });
    response.headers.set('set-cookie', cookie('', 0));
    return response;
  }
  const rows = await customerSubs(env, session.email);
  if (action === 'account') {
    const plans = [];
    for (const row of rows) {
      const item = await subscription(env, row);
      if (!item) return note('We couldn’t load your subscriptions. Try again shortly.', 502);
      plans.push(view(item, row.id));
    }
    return json({ email: session.email, plans, publishableKey: publishableKey(env) });
  }
  if (!['cancel','card-start','card-save'].includes(action)) return note('Not found.', 404);
  const row = rows.find((r) => r.id === fields.subscriptionId);
  if (!row) return note('Subscription not found.', 404);
  if (!await limit(env, 'billing:' + session.email, 15)) return note('Too many attempts. Try again in a few minutes.', 429);
  const item = await subscription(env, row);
  if (!item || !['active','trialing','past_due'].includes(str(item.status))) return note('That subscription cannot be changed online.', 409);
  const update = async (form: [string, string][], key?: string) => stripeRequest(env, 'subscriptions/' + row.id,
    { method: 'POST', body: encodeForm(form), idempotencyKey: key });
  if (action === 'cancel') {
    const result = item.cancel_at_period_end === true ? { ok: true, json: item } : await update([['cancel_at_period_end','true']]);
    if (!result.ok) return note('We couldn’t schedule cancellation. Try again or contact us.', 502);
    return json({ plan: view(result.json, row.id) });
  }
  if (action === 'card-start') {
    const result = await stripeRequest(env, 'setup_intents', { method: 'POST', body: encodeForm([
      ['customer', row.customer_id], ['usage','off_session'],
      ['metadata[northstar_subscription]',row.id],
    ]) });
    const secret = str(result.json.client_secret);
    if (!result.ok || !secret) return note('We couldn’t start the card update.', 502);
    return json({ clientSecret: secret });
  }
  const id = fields.setupIntentId || '';
  if (!intentId(id)) return note('Card verification is incomplete.', 400);
  const result = await stripeRequest(env, 'setup_intents/' + id, { method: 'GET' });
  const setup = result.json;
  const pm = str(setup.payment_method);
  const created = Number(setup.created);
  if (!result.ok || setup.status !== 'succeeded' || setup.customer !== row.customer_id ||
      obj(setup.metadata).northstar_subscription !== row.id || !/^pm_[A-Za-z0-9_]{1,120}$/.test(pm) ||
      !Number.isFinite(created) || created > now() || created < now() - 900) return note('Card verification is incomplete or expired.', 400);
  const saved = await update([['default_payment_method',pm]], 'northstar_card_' + id);
  if (!saved.ok) return note('We couldn’t save the new card. Try again or contact us.', 502);
  return json({ message: 'Payment method updated for future renewals.' });
}
