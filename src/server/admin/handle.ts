import { sanitizeContent, writeSiteContent } from '../cms';
import { json, sameOrigin } from '../http';
import type { NorthstarEnv } from '../types';
import {
  accessAllows,
  accessConfigured,
  clearSessionCookie,
  clearLoginFailures,
  clientIp,
  createSessionCookie,
  loginLocked,
  passwordConfigured,
  passwordMatches,
  readSession,
  recordLoginFailure,
} from './auth';
import { packingCsv, signupCsv } from './csv';
import { CARRIERS, currentCycle, ORDER_STATUSES, type OrderStatus } from './model';
import {
  customerPage,
  customersPage,
  disabledPage,
  giftsPage,
  layout,
  loginPage,
  orderPage,
  ordersPage,
  overviewPage,
  packingPage,
  signupsPage,
  subscriptionsPage,
} from './render';
import { studioPage } from './studio';
import { getStore } from './store';

export async function handleAdmin(request: Request, env: NorthstarEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/admin';
  if (!accessConfigured(env) && !passwordConfigured(env)) return disabledPage();
  if (!(await accessAllows(request, env))) {
    return loginPage('Cloudflare Access did not allow this request.');
  }
  if (path === '/admin/login') return handleLogin(request, env);
  if (!passwordConfigured(env)) {
    return renderAuthed(request, env, path, url, 'access-only');
  }
  const session = await readSession(request, env);
  if (path === '/admin/logout' && request.method === 'POST') {
    if (!session || !sameOrigin(request)) return new Response('Forbidden', { status: 403 });
    const fields = await formFields(request);
    if (fields.csrf !== session.csrf) return new Response('Forbidden', { status: 403 });
    return redirect('/admin/login', clearSessionCookie(request));
  }
  if (!session) return loginPage();
  return renderAuthed(request, env, path, url, session.csrf);
}

async function handleStudio(request: Request, env: NorthstarEnv, csrf: string): Promise<Response> {
  if (request.method === 'GET') return studioPage(csrf);
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!sameOrigin(request)) return new Response('Forbidden', { status: 403 });
  let body: { csrf?: string; content?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ message: 'Bad request.' }, 400);
  }
  if (passwordConfigured(env) && body.csrf !== csrf) return new Response('Forbidden', { status: 403 });
  const content = sanitizeContent(body.content);
  if (!content) return json({ message: 'Those edits could not be saved.' }, 400);
  await writeSiteContent(env, content);
  return json({ ok: true, stored: env.NORTHSTAR_KV ? 'kv' : 'memory' });
}

async function handleLogin(request: Request, env: NorthstarEnv): Promise<Response> {
  if (!passwordConfigured(env)) return redirect('/admin');
  if (request.method === 'GET') return loginPage();
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!sameOrigin(request)) return loginPage('Open the login page on this site and try again.');
  const ip = clientIp(request);
  const limited = loginLocked(ip);
  if (!limited.ok) return loginPage('Too many attempts. Wait 15 minutes and try again.');
  const fields = await formFields(request);
  if (!(await passwordMatches(env, fields.password || ''))) {
    recordLoginFailure(ip);
    return loginPage('That password didn’t match.');
  }
  clearLoginFailures(ip);
  const { cookie } = await createSessionCookie(env, request);
  return redirect('/admin', cookie);
}

async function renderAuthed(request: Request, env: NorthstarEnv, path: string, url: URL, csrf: string): Promise<Response> {
  if (path === '/admin/studio') return handleStudio(request, env, csrf);
  const store = getStore(env);
  const cycle = url.searchParams.get('cycle') || currentCycle();
  if (path === '/admin/packing.csv') {
    const csv = packingCsv(await store.packing(cycle));
    return file(csv, `northstar-packing-${cycle}.csv`);
  }
  if (path === '/admin/signups.csv') {
    return file(signupCsv(await store.signups()), 'northstar-signups.csv');
  }
  if (request.method === 'POST') {
    if (!sameOrigin(request)) return new Response('Forbidden', { status: 403 });
    const fields = await formFields(request);
    if (passwordConfigured(env) && fields.csrf !== csrf) return new Response('Forbidden', { status: 403 });
    const orderId = path.split('/')[3] || '';
    if (path.startsWith('/admin/orders/') && orderId) {
      const error = await applyOrderAction(store, orderId, fields);
      if (error) {
        const detail = await store.order(orderId);
        if (!detail) return notFound();
        return page(path, 'Order', orderPage(detail.order, detail.replacements, csrf, error), store.demo, csrf);
      }
      return redirect(path);
    }
    return new Response('Not found', { status: 404 });
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
  if (path === '/admin') return page(path, 'Overview', overviewPage(await store.overview(cycle), cycle), store.demo, csrf);
  if (path === '/admin/orders') {
    const status = url.searchParams.get('status') || 'all';
    const filter = ORDER_STATUSES.includes(status as OrderStatus) ? (status as OrderStatus) : 'all';
    return page(path, 'Orders', ordersPage(await store.orders(filter), filter), store.demo, csrf);
  }
  if (path.startsWith('/admin/orders/')) {
    const detail = await store.order(path.split('/')[3] || '');
    if (!detail) return notFound();
    return page(path, detail.order.id, orderPage(detail.order, detail.replacements, csrf), store.demo, csrf);
  }
  if (path === '/admin/packing') return page(path, 'Packing', packingPage(await store.packing(cycle), cycle), store.demo, csrf);
  if (path === '/admin/customers') {
    const query = url.searchParams.get('q') || '';
    return page(path, 'Customers', customersPage(await store.customers(query), query), store.demo, csrf);
  }
  if (path.startsWith('/admin/customers/')) {
    const detail = await store.customer(decodeURIComponent(path.split('/')[3] || ''));
    if (!detail) return notFound();
    return page(path, detail.customer.name, customerPage(detail.customer, detail.orders, detail.subscription), store.demo, csrf);
  }
  if (path === '/admin/subscriptions') return page(path, 'Subscriptions', subscriptionsPage(await store.subscriptions()), store.demo, csrf);
  if (path === '/admin/boxes' || path === '/admin/gifts') return page('/admin/boxes', 'State and Superior', giftsPage(await store.gifts()), store.demo, csrf);
  if (path === '/admin/signups') return page(path, 'Signups', signupsPage(await store.signups()), store.demo, csrf);
  return notFound();
}

async function applyOrderAction(store: ReturnType<typeof getStore>, id: string, fields: Record<string, string>): Promise<string> {
  if (fields.action === 'status') {
    if (!ORDER_STATUSES.includes(fields.status as OrderStatus)) return 'Pick a real status.';
    const ok = await store.updateStatus(id, fields.status as OrderStatus);
    return ok ? '' : 'That order is missing.';
  }
  if (fields.action === 'tracking') {
    const carrier = fields.carrier || '';
    const trackingNumber = (fields.trackingNumber || '').trim();
    if (!CARRIERS.includes(carrier as (typeof CARRIERS)[number])) return 'Pick USPS, UPS, FedEx, or DHL.';
    if (!/^[A-Za-z0-9]{8,40}$/.test(trackingNumber)) return 'Enter a tracking number, 8 to 40 letters or digits.';
    const ok = await store.updateTracking(id, carrier, trackingNumber);
    return ok ? '' : 'That order is missing.';
  }
  if (fields.action === 'notes') {
    const ok = await store.updateNotes(id, (fields.notes || '').slice(0, 2000));
    return ok ? '' : 'That order is missing.';
  }
  if (fields.action === 'replacement') {
    if (fields.type !== 'damaged' && fields.type !== 'lost') return 'Say whether it was damaged or lost.';
    const note = (fields.note || '').trim().slice(0, 1000);
    if (!note) return 'Add a short note for the replacement.';
    const ok = await store.addReplacement(id, fields.type, note);
    return ok ? '' : 'That order is missing.';
  }
  return 'Unknown action.';
}

function page(path: string, title: string, body: string, demo: boolean, csrf: string): Response {
  return layout(path === '/admin/orders' || path.startsWith('/admin/orders/') ? '/admin/orders' : path.startsWith('/admin/customers/') ? '/admin/customers' : path, title, body, demo, csrf);
}

function redirect(location: string, cookie?: string): Response {
  const headers = new Headers({ location, 'cache-control': 'no-store' });
  if (cookie) headers.set('set-cookie', cookie);
  return new Response(null, { status: 303, headers });
}

function file(body: string, filename: string): Response {
  return new Response(body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function notFound(): Response {
  return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
}

async function formFields(request: Request): Promise<Record<string, string>> {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    const data = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(data)) if (typeof value === 'string') out[key] = value;
    return out;
  }
  const form = await request.formData();
  const out: Record<string, string> = {};
  for (const [key, value] of form.entries()) if (typeof value === 'string') out[key] = value;
  return out;
}
