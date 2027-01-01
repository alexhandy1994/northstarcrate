import {
  clearSession,
  createSession,
  digest,
  findAccount,
  newToken,
  normalizeEmail,
  passwordMatchesAccount,
  passwordProblem,
  readSession,
  saveAccount,
  subscriptionEmailExists,
} from './accounts';
import { getProduct } from '../config/products';
import { billingConfigured, billingEmailConfigured, billingSite } from './billing-config';
import { cleanText, isEmail, json, readFields } from './http';
import { encodeForm, publishableKey, stripeRequest } from './stripe';
import { nonempty, type NorthstarEnv } from './types';

const resetSeconds = 15 * 60;
const rateWindow = 15 * 60;
const validToken = (value: string) => /^[a-f0-9]{64}$/.test(value);
const subId = (value: string) => /^sub_[A-Za-z0-9_]{1,120}$/.test(value);
const intentId = (value: string) => /^seti_[A-Za-z0-9_]{1,120}$/.test(value);
const note = (message: string, status: number) => json({ message }, status);
const now = () => Math.floor(Date.now() / 1000);
const str = (value: unknown) => typeof value === 'string' ? value : '';
const obj = (value: unknown) => value && typeof value === 'object' ? value as Record<string, unknown> : {};
const resetAccepted = () => json({ message: 'If that email can open an account, a password link is on its way.' });

type Row = { id: string; customer_id: string };

async function customerSubs(env: NorthstarEnv, email: string) {
  return (await env.DB!.prepare(
    'SELECT subscriptions.id, subscriptions.customer_id FROM subscriptions JOIN customers ON customers.id = subscriptions.customer_id WHERE lower(customers.email) = ? ORDER BY subscriptions.created_at DESC LIMIT 25',
  ).bind(email).all<Row>()).results.filter((row) => subId(row.id) && /^cus_[A-Za-z0-9_]{1,120}$/.test(row.customer_id));
}

async function limit(env: NorthstarEnv, key: string, max: number) {
  const bucket = Math.floor(now() / rateWindow);
  const row = await env.DB!.prepare(
    'INSERT INTO billing_rate (digest,bucket,count) VALUES (?,?,1) ON CONFLICT(digest,bucket) DO UPDATE SET count=count+1 RETURNING count',
  ).bind(await digest(key), bucket).first<{ count: number }>();
  return !!row && row.count <= max;
}

function withCookie(response: Response, cookie: string): Response {
  response.headers.set('set-cookie', cookie);
  return response;
}

async function signedIn(env: NorthstarEnv, request: Request, email: string, message: string): Promise<Response> {
  return withCookie(json({ message, email }), await createSession(env, request, email));
}

async function login(env: NorthstarEnv, request: Request, email: string, password: string): Promise<Response> {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  if (!isEmail(email) || !await limit(env, 'login-ip:' + ip, 20) || !await limit(env, 'login-email:' + email, 8)) {
    return note('Email or password didn’t match.', 401);
  }
  const account = await findAccount(env, email);
  if (!await passwordMatchesAccount(password, account?.password_hash || null)) {
    return note('Email or password didn’t match.', 401);
  }
  return signedIn(env, request, email, 'Signed in.');
}

async function checkoutAccount(env: NorthstarEnv, request: Request, fields: Record<string, string>): Promise<Response> {
  const email = normalizeEmail(fields.email || '');
  const password = fields.password || '';
  const confirm = fields.confirm || '';
  const name = cleanText(fields.name, 80);
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  if (!isEmail(email) || name.length < 2) return note('Add your name and a real email address.', 400);
  if (!await limit(env, 'checkout-ip:' + ip, 20) || !await limit(env, 'checkout-email:' + email, 8)) {
    return note('Too many attempts. Try again in a few minutes.', 429);
  }
  const session = await readSession(request, env);
  if (session?.email === email) return json({ message: 'Signed in.', email });
  const account = await findAccount(env, email);
  if (account) {
    if (!await passwordMatchesAccount(password, account.password_hash)) {
      return note('That email already has an account. Enter its password, or sign in from Account.', 401);
    }
    return signedIn(env, request, email, 'Signed in.');
  }
  if (await subscriptionEmailExists(env, email)) {
    return note('This email already has a subscription. Set a password from Account, then sign in.', 409);
  }
  const problem = passwordProblem(password, email);
  if (problem) return note(problem, 400);
  if (password !== confirm) return note('The password confirmation doesn’t match.', 400);
  await saveAccount(env, email, password, name);
  return signedIn(env, request, email, 'Account created.');
}

async function sendReset(env: NorthstarEnv, request: Request, email: string): Promise<Response> {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  if (!billingEmailConfigured(env)) return note('Password reset isn’t available here yet. Contact hello@northstarcrate.com.', 503);
  if (!await limit(env, 'reset-ip:' + ip, 10) || !isEmail(email) || !await limit(env, 'reset-email:' + email, 3)) return resetAccepted();
  await env.DB!.prepare('DELETE FROM account_resets WHERE expires_at <= ?').bind(now()).run();
  const account = await findAccount(env, email);
  if (!account && !(await subscriptionEmailExists(env, email))) return resetAccepted();
  const key = newToken();
  const hashed = await digest(key);
  await env.DB!.prepare('INSERT INTO account_resets (digest,email,expires_at) VALUES (?,?,?)')
    .bind(hashed, email, now() + resetSeconds).run();
  const url = env.BILLING_ORIGIN + '/billing#reset=' + key;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'manual',
      headers: { authorization: 'Bearer ' + env.BILLING_EMAIL_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.BILLING_EMAIL_FROM,
        to: [email],
        subject: 'Set your Northstar Crate password',
        text: `Open this link to choose a password for your Northstar Crate account. It expires in 15 minutes.\n\n${url}\n\nIf you didn’t ask for this, you can ignore this email.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return resetAccepted();
    console.error('billing_reset_delivery_status', response.status);
  } catch {
    console.error('billing_reset_delivery_network_error');
  }
  await env.DB!.prepare('DELETE FROM account_resets WHERE digest=?').bind(hashed).run();
  console.error('billing_reset_delivery_failed');
  return resetAccepted();
}

async function resetPassword(env: NorthstarEnv, request: Request, fields: Record<string, string>): Promise<Response> {
  const key = fields.token || '';
  const password = fields.password || '';
  const confirm = fields.confirm || '';
  if (!validToken(key)) return note('That password link is invalid or expired. Request a new one.', 401);
  const hashed = await digest(key);
  const row = await env.DB!.prepare('SELECT email FROM account_resets WHERE digest=? AND expires_at>?')
    .bind(hashed, now()).first<{ email: string }>();
  if (!row) return note('That password link is invalid or expired. Request a new one.', 401);
  const problem = passwordProblem(password, row.email);
  if (problem) return note(problem, 400);
  if (password !== confirm) return note('The password confirmation doesn’t match.', 400);
  await env.DB!.prepare('DELETE FROM account_resets WHERE digest=?').bind(hashed).run();
  const account = await findAccount(env, row.email);
  await saveAccount(env, row.email, password, account?.name || '');
  return signedIn(env, request, row.email, 'Password saved.');
}

async function subscription(env: NorthstarEnv, row: Row) {
  const result = await stripeRequest(env, 'subscriptions/' + row.id, { method: 'GET' });
  const productId = obj(result.json.metadata).product_id;
  if (!result.ok || result.json.customer !== row.customer_id || !getProduct(typeof productId === 'string' ? productId : '')) return null;
  return result.json;
}

function view(item: Record<string, unknown>, id: string) {
  const items = obj(item.items).data;
  const periodEnd = (Array.isArray(items) ? obj(items[0]).current_period_end : undefined) ?? item.current_period_end;
  const productId = str(obj(item.metadata).product_id);
  return {
    id,
    productId,
    status: str(item.status),
    cancelAtPeriodEnd: item.cancel_at_period_end === true,
    periodEnd: typeof periodEnd === 'number' ? periodEnd : null,
  };
}

export async function requireCheckoutSession(request: Request, env: NorthstarEnv, email: string): Promise<Response | null> {
  if (!billingConfigured(env)) return null;
  const session = await readSession(request, env);
  if (session?.email === email) return null;
  return json({ ok: false, code: 'account', message: 'Sign in or create an account before paying.' }, 401);
}

export async function handleBilling(request: Request, env: NorthstarEnv, action: string): Promise<Response> {
  const configured = nonempty(env.BILLING_ORIGIN);
  if (!configured || !billingConfigured(env) || !billingSite(request.url, configured)) {
    return note('Online accounts are not available here yet. Contact hello@northstarcrate.com.', 503);
  }
  const publicActions = new Set(['session', 'account']);
  const method = publicActions.has(action) ? 'GET' : 'POST';
  if (request.method !== method) return note('Method not allowed.', 405);
  if (method === 'POST' && !billingSite(request.headers.get('origin') || '', configured)) {
    return note('Open this page on the Northstar Crate site.', 403);
  }
  const fields = method === 'POST' ? await readFields(request, 4096) : {};
  if (fields instanceof Response) return fields;

  if (action === 'session') {
    const session = await readSession(request, env);
    if (!session) return json({ signedIn: false });
    const account = await findAccount(env, session.email);
    return json({ signedIn: true, email: session.email, name: account?.name || '' });
  }
  if (action === 'login') return login(env, request, normalizeEmail(fields.email || ''), fields.password || '');
  if (action === 'checkout-account') return checkoutAccount(env, request, fields);
  if (action === 'forgot') return sendReset(env, request, normalizeEmail(fields.email || ''));
  if (action === 'reset') return resetPassword(env, request, fields);

  const session = await readSession(request, env);
  if (!session) return note('Sign in to manage your subscription.', 401);
  if (action === 'logout') {
    const response = json({ message: 'Signed out.' });
    return withCookie(response, await clearSession(env, request, session.hashed));
  }
  const rows = nonempty(env.STRIPE_SECRET_KEY) ? await customerSubs(env, session.email) : [];
  if (action === 'account') {
    const plans = [];
    if (nonempty(env.STRIPE_SECRET_KEY)) {
      for (const row of rows) {
        const item = await subscription(env, row);
        if (!item) return note('We couldn’t load your subscriptions. Try again shortly.', 502);
        plans.push(view(item, row.id));
      }
    }
    const account = await findAccount(env, session.email);
    return json({ email: session.email, name: account?.name || '', plans, publishableKey: publishableKey(env) });
  }
  if (!nonempty(env.STRIPE_SECRET_KEY)) return note('Online billing is not available here yet. Contact hello@northstarcrate.com.', 503);
  if (!['cancel', 'card-start', 'card-save'].includes(action)) return note('Not found.', 404);
  const row = rows.find((item) => item.id === fields.subscriptionId);
  if (!row) return note('Subscription not found.', 404);
  if (!await limit(env, 'billing:' + session.email, 15)) return note('Too many attempts. Try again in a few minutes.', 429);
  const item = await subscription(env, row);
  if (!item || !['active', 'trialing', 'past_due'].includes(str(item.status))) return note('That subscription cannot be changed online.', 409);
  const update = async (form: [string, string][], key?: string) => stripeRequest(env, 'subscriptions/' + row.id,
    { method: 'POST', body: encodeForm(form), idempotencyKey: key });
  if (action === 'cancel') {
    const result = item.cancel_at_period_end === true ? { ok: true, json: item } : await update([['cancel_at_period_end', 'true']]);
    if (!result.ok) return note('We couldn’t schedule cancellation. Try again or contact us.', 502);
    return json({ plan: view(result.json, row.id) });
  }
  if (action === 'card-start') {
    const result = await stripeRequest(env, 'setup_intents', { method: 'POST', body: encodeForm([
      ['customer', row.customer_id], ['usage', 'off_session'],
      ['metadata[northstar_subscription]', row.id],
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
  const saved = await update([['default_payment_method', pm]], 'northstar_card_' + id);
  if (!saved.ok) return note('We couldn’t save the new card. Try again or contact us.', 502);
  return json({ message: 'Payment method updated for future renewals.' });
}
