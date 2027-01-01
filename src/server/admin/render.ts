import { formatPrice } from '../../config/products';
import { escapeHtml } from '../http';
import { boxFromPrice, CARRIERS, kindLabel, trackingUrl, type Order, type OrderStatus } from './model';
import type { CustomerRow, Overview, PackingRow } from './store';
import type { Replacement, Signup, Subscription } from './model';

const NAV = [
  ['/admin', 'Overview'],
  ['/admin/orders', 'Orders'],
  ['/admin/packing', 'Packing'],
  ['/admin/customers', 'Customers'],
  ['/admin/subscriptions', 'Subscriptions'],
  ['/admin/boxes', 'State and Superior'],
  ['/admin/signups', 'Signups'],
  ['/admin/studio', 'Edit site'],
];

export function loginPage(error = ''): Response {
  return html('Sign in', `<form class="card narrow login" method="post" action="/admin/login">
    <img class="login-logo" src="/logo.png" alt="Northstar Crate">
    <p class="eyebrow">Packing desk</p>
    <h1>Sign in</h1>
    <p>Orders, packing, and monthly boxes stay behind this lock.</p>
    ${error ? `<p class="error">${escapeHtml(error)}</p>` : ''}
    <label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required>
    <button class="btn" type="submit">Unlock</button>
  </form>`, { public: true });
}

export function disabledPage(): Response {
  return html('Admin locked', `<div class="card narrow"><h1>Admin is off</h1><p>Set <code>ADMIN_PASSWORD</code>, or put Cloudflare Access in front of <code>/admin</code> and set <code>CF_ACCESS_TEAM_DOMAIN</code> plus <code>CF_ACCESS_AUD</code>. Until then this area returns nothing useful.</p></div>`, { public: true, status: 403 });
}

export function layout(path: string, title: string, body: string, demo: boolean, csrf: string): Response {
  const links = NAV.map(([href, label]) => `<a href="${href}"${path === href || (href !== '/admin' && path.startsWith(href)) ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return html(title, `<div class="app">
    <aside class="side">
      <a class="brand" href="/admin"><img src="/logo.png" alt=""><span><strong>Northstar Crate</strong><small>Packing desk</small></span></a>
      <nav>${links}</nav>
      <form method="post" action="/admin/logout"><input type="hidden" name="csrf" value="${escapeHtml(csrf)}"><button class="text" type="submit">Log out</button></form>
    </aside>
    <div class="main">
      <header class="top"><p class="eyebrow">Operations</p><p class="top-title">${escapeHtml(title)}</p><a class="store" href="/">View storefront</a></header>
      ${demo ? '<p class="demo">Demo data. These are not real orders. Connect D1 and the Stripe webhook before you pack a box.</p>' : ''}
      ${body}
    </div>
  </div>`, { csrf });
}

export function overviewPage(data: Overview, cycle: string): string {
  const max = Math.max(...data.revenueByMonth.map((item) => item.cents), 1);
  const bars = data.revenueByMonth.map((item) => {
    const height = Math.round((item.cents / max) * 100);
    return `<div class="bar"><span style="height:${height}%"></span><b>${escapeHtml(item.month.slice(5))}</b></div>`;
  }).join('');
  const statuses = (Object.entries(data.statusCounts) as Array<[OrderStatus, number]>).map(([status, count]) => `<li><span class="pill ${status}">${status}</span> ${count}</li>`).join('');
  return `<h1>Overview</h1>
  <p class="fine">Hennepin Box, The State Box, and Superior Box all bill monthly.</p>
  <div class="stats">
    <article><p>Revenue</p><strong>${formatPrice(data.revenueCents)}</strong></article>
    <article><p>Active subscribers</p><strong>${data.activeSubscribers}</strong></article>
    <article><p>Boxes to ship · ${escapeHtml(cycle)}</p><strong>${data.boxesToShip}</strong></article>
    <article><p>Replacement requests</p><strong>${data.replacementCount}</strong></article>
  </div>
  <div class="split">
    <section class="card"><h2>Revenue by month</h2><div class="chart">${bars}</div></section>
    <section class="card"><h2>Order status</h2><ul class="status-list">${statuses}</ul>
      <p class="fine">${data.pastDueSubscribers} past due · ${data.canceledSubscribers} canceled</p></section>
  </div>
  <section class="card"><h2>Recent orders</h2>${ordersTable(data.recent)}</section>`;
}

export function ordersPage(orders: Order[], status: string): string {
  const filters = ['all', 'new', 'packed', 'shipped', 'delivered', 'issue'].map((item) =>
    `<a class="${item === status ? 'on' : ''}" href="/admin/orders${item === 'all' ? '' : `?status=${item}`}">${item}</a>`,
  ).join('');
  return `<h1>Orders</h1><div class="filters">${filters}</div>${ordersTable(orders, true)}`;
}

export function orderPage(order: Order, replacements: Replacement[], csrf: string, error = ''): string {
  const track = order.trackingNumber ? `<a href="${trackingUrl(order.carrier || 'USPS', order.trackingNumber)}">${escapeHtml(order.carrier)} ${escapeHtml(order.trackingNumber)}</a>` : 'No tracking yet';
  const logs = replacements.length
    ? replacements.map((item) => `<li><strong>${item.type}</strong> · ${escapeHtml(item.createdAt.slice(0, 10))} · ${escapeHtml(item.note)}</li>`).join('')
    : '<li>None logged.</li>';
  return `<p><a href="/admin/orders">Orders</a></p>
  <h1>${escapeHtml(order.id)}</h1>
  ${error ? `<p class="error">${escapeHtml(error)}</p>` : ''}
  <div class="split">
    <section class="card">
      <p><span class="pill ${order.status}">${order.status}</span> ${escapeHtml(kindLabel(order.kind))} · ${formatPrice(order.amountCents)}</p>
      <p><strong>${escapeHtml(order.recipientName)}</strong><br>${escapeHtml(order.line1)}${order.line2 ? `<br>${escapeHtml(order.line2)}` : ''}<br>${escapeHtml(order.city)}, ${escapeHtml(order.state)} ${escapeHtml(order.postalCode)}</p>
      <p>Buyer ${escapeHtml(order.buyerName)} · <a href="mailto:${escapeHtml(order.email)}">${escapeHtml(order.email)}</a> · ${escapeHtml(order.phone)}</p>
      <p>Cycle ${escapeHtml(order.cycle)} · Tracking ${track}</p>
      <h2>Replacement requests</h2><ul>${logs}</ul>
    </section>
    <section class="card">
      <form method="post">
        <input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
        <input type="hidden" name="action" value="status">
        <label for="status">Status</label>
        <select id="status" name="status">${['new', 'packed', 'shipped', 'delivered', 'issue'].map((item) => `<option${item === order.status ? ' selected' : ''}>${item}</option>`).join('')}</select>
        <button class="btn" type="submit">Update status</button>
      </form>
      <form method="post">
        <input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
        <input type="hidden" name="action" value="tracking">
        <label for="carrier">Carrier</label>
        <select id="carrier" name="carrier">${CARRIERS.map((item) => `<option${item === order.carrier ? ' selected' : ''}>${item}</option>`).join('')}</select>
        <label for="tracking">Tracking number</label>
        <input id="tracking" name="trackingNumber" value="${escapeHtml(order.trackingNumber)}" required>
        <button class="btn" type="submit">Save tracking and mark shipped</button>
      </form>
      <form method="post">
        <input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
        <input type="hidden" name="action" value="notes">
        <label for="notes">Notes</label>
        <textarea id="notes" name="notes">${escapeHtml(order.notes)}</textarea>
        <button class="btn" type="submit">Save notes</button>
      </form>
      <form method="post">
        <input type="hidden" name="csrf" value="${escapeHtml(csrf)}">
        <input type="hidden" name="action" value="replacement">
        <label for="type">Replacement</label>
        <select id="type" name="type"><option value="damaged">Damaged</option><option value="lost">Lost</option></select>
        <label for="rep-note">What happened</label>
        <textarea id="rep-note" name="note" required></textarea>
        <button class="btn" type="submit">Log replacement</button>
      </form>
    </section>
  </div>`;
}

export function packingPage(rows: PackingRow[], cycle: string): string {
  const body = rows.map((row) => `<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(kindLabel(row.kind))}</td><td>${escapeHtml(row.city)}, ${escapeHtml(row.state)}</td><td>${escapeHtml(row.status)}</td><td><a href="/admin/orders/${escapeHtml(row.orderId)}">${escapeHtml(row.orderId)}</a></td></tr>`).join('');
  return `<h1>Packing · ${escapeHtml(cycle)}</h1>
  <p>Active Hennepin, State, and Superior subscribers who still need this cycle’s box. Shipped, delivered, past-due, and canceled subscriptions stay off this list.</p>
  <p><a class="btn" href="/admin/packing.csv">Download Pirate Ship CSV</a></p>
  <table><thead><tr><th>Recipient</th><th>Box</th><th>City</th><th>Status</th><th>Order</th></tr></thead><tbody>${body || '<tr><td colspan="5">Nothing left to pack.</td></tr>'}</tbody></table>`;
}

export function customersPage(rows: CustomerRow[], query: string): string {
  const body = rows.map((row) => `<tr><td><a href="/admin/customers/${escapeHtml(row.id)}">${escapeHtml(row.name)}</a></td><td>${escapeHtml(row.email)}</td><td>${escapeHtml(row.subscriptionStatus)}</td><td>${row.orderCount}</td><td>${formatPrice(row.lifetimeCents)}</td></tr>`).join('');
  return `<h1>Customers</h1>
  <form class="filters" method="get" action="/admin/customers"><label for="q">Search</label><input id="q" name="q" value="${escapeHtml(query)}" placeholder="Name or email"><button class="btn" type="submit">Search</button></form>
  <table><thead><tr><th>Name</th><th>Email</th><th>Subscription</th><th>Orders</th><th>Lifetime</th></tr></thead><tbody>${body || '<tr><td colspan="5">No matches.</td></tr>'}</tbody></table>`;
}

export function customerPage(row: CustomerRow, orders: Order[], subscription: Subscription | null): string {
  const sub = subscription ? `${subscription.status} · next bill ${escapeHtml(subscription.currentPeriodEnd.slice(0, 10))} · ${formatPrice(subscription.priceCents)}` : 'No subscription';
  return `<p><a href="/admin/customers">Customers</a></p><h1>${escapeHtml(row.name)}</h1>
  <p>${escapeHtml(row.email)} · ${escapeHtml(row.phone)} · Lifetime ${formatPrice(row.lifetimeCents)}</p>
  <p>${sub}</p>
  <h2>Orders</h2>${ordersTable(orders, true)}`;
}

export function subscriptionsPage(summary: { active: number; canceled: number; pastDue: number; rows: Array<Subscription & { name: string; email: string }> }): string {
  const body = summary.rows.map((row) => `<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.email)}</td><td>${escapeHtml(boxFromPrice(row.priceCents))}</td><td><span class="pill ${row.status === 'past_due' ? 'issue' : row.status === 'canceled' ? 'delivered' : 'packed'}">${row.status}</span></td><td>${escapeHtml(row.currentPeriodEnd.slice(0, 10))}</td><td>${formatPrice(row.priceCents)}</td></tr>`).join('');
  return `<h1>Subscriptions</h1>
  <p class="fine">Every box bills monthly until the subscriber skips or cancels.</p>
  <div class="stats">
    <article><p>Active</p><strong>${summary.active}</strong></article>
    <article><p>Past due</p><strong>${summary.pastDue}</strong></article>
    <article><p>Canceled</p><strong>${summary.canceled}</strong></article>
  </div>
  <table><thead><tr><th>Name</th><th>Email</th><th>Box</th><th>Status</th><th>Next bill</th><th>Price</th></tr></thead><tbody>${body}</tbody></table>`;
}

export function giftsPage(orders: Order[]): string {
  const body = orders.map((order) => `<tr><td><a href="/admin/orders/${escapeHtml(order.id)}">${escapeHtml(order.id)}</a></td><td>${escapeHtml(kindLabel(order.kind))}</td><td>${escapeHtml(order.recipientName)}<br>${escapeHtml(order.city)}, ${escapeHtml(order.state)}</td><td><span class="pill ${order.status}">${order.status}</span></td><td>${formatPrice(order.amountCents)}</td></tr>`).join('');
  return `<h1>State and Superior</h1><p>These monthly boxes bill again each month, the same way the Hennepin Box does.</p>
  <table><thead><tr><th>Order</th><th>Box</th><th>Recipient</th><th>Status</th><th>Amount</th></tr></thead><tbody>${body || '<tr><td colspan="5">No State or Superior boxes yet.</td></tr>'}</tbody></table>`;
}

export function signupsPage(rows: Signup[]): string {
  const body = rows.map((row) => `<tr><td>${escapeHtml(row.email)}</td><td>${escapeHtml(row.source)}</td><td>${escapeHtml(row.createdAt.slice(0, 10))}</td></tr>`).join('');
  return `<h1>Email signups</h1><p><a class="btn" href="/admin/signups.csv">Download CSV</a></p>
  <table><thead><tr><th>Email</th><th>Source</th><th>Joined</th></tr></thead><tbody>${body}</tbody></table>`;
}

function ordersTable(orders: Order[], link = false): string {
  const body = orders.map((order) => `<tr>
    <td>${link ? `<a href="/admin/orders/${escapeHtml(order.id)}">${escapeHtml(order.id)}</a>` : escapeHtml(order.id)}</td>
    <td>${escapeHtml(order.recipientName)}</td>
    <td>${escapeHtml(kindLabel(order.kind))}</td>
    <td><span class="pill ${order.status}">${order.status}</span></td>
    <td>${formatPrice(order.amountCents)}</td>
    <td>${escapeHtml(order.createdAt.slice(0, 10))}</td>
  </tr>`).join('');
  return `<table><thead><tr><th>Order</th><th>Recipient</th><th>Type</th><th>Status</th><th>Amount</th><th>Created</th></tr></thead><tbody>${body || '<tr><td colspan="6">No orders.</td></tr>'}</tbody></table>`;
}

function html(title: string, body: string, options: { public?: boolean; status?: number; csrf?: string } = {}): Response {
  const wrapped = body.replaceAll('<table', '<div class="table-scroll"><table').replaceAll('</table>', '</table></div>');
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${escapeHtml(title)} · Northstar admin</title><style>${CSS}</style></head><body>${wrapped}</body></html>`;
  return new Response(page, {
    status: options.status ?? 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin',
      'x-frame-options': 'DENY',
      'content-security-policy': "default-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; script-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    },
  });
}

const CSS = `
:root { color-scheme: light; --ink:#001830; --muted:#3d5163; --line:#f0d7a4; --navy:#001830; --paper:#fff8ee; --gold:#fca800; --gold-deep:#e09200; }
* { box-sizing: border-box; }
body { margin:0; background:var(--paper); color:var(--ink); font:15px/1.45 "Atkinson Hyperlegible","Segoe UI",sans-serif; }
body:has(.login) { background:var(--navy); }
a { color:var(--navy); }
h1 { font-family: Newsreader, Palatino, serif; font-size:2rem; font-weight:500; margin:0 0 .55rem; }
h2 { font-family: Newsreader, Palatino, serif; font-size:1.25rem; font-weight:500; margin:0 0 .55rem; }
.app { display:grid; grid-template-columns:240px minmax(0,1fr); min-height:100vh; }
.side { background:var(--navy); color:#fff8ee; padding:1.1rem .9rem; display:flex; flex-direction:column; gap:1rem; position:sticky; top:0; height:100vh; }
.brand { display:flex; gap:.7rem; align-items:center; color:#fff8ee; text-decoration:none; }
.brand img { width:52px; height:46px; object-fit:contain; background:#fff8ee; border-radius:10px; }
.brand strong, .brand small { display:block; }
.brand small { color:#f0d7a4; font-size:.72rem; letter-spacing:.08em; text-transform:uppercase; }
.side nav { display:grid; gap:.25rem; }
.side nav a { text-decoration:none; color:#fff8ee; border-radius:10px; padding:.5rem .65rem; font-weight:700; }
.side nav a[aria-current="page"] { background:#12324d; box-shadow:inset 3px 0 0 var(--gold); }
.side form { margin-top:auto; }
.main { padding:1.1rem 1.25rem 2rem; min-width:0; }
.top { display:flex; flex-wrap:wrap; gap:.4rem 1rem; align-items:baseline; margin-bottom:.8rem; }
.top .eyebrow, .eyebrow { margin:0; color:#8a5a00; font-size:.75rem; font-weight:700; letter-spacing:.12em; text-transform:uppercase; }
.top-title { margin:0; font-family:Newsreader, Palatino, serif; font-size:1.2rem; }
.store { margin-left:auto; font-weight:700; text-decoration:none; }
.demo { background:#fff6d4; border:1px solid var(--line); border-radius:12px; padding:.6rem .75rem; font-weight:700; }
.card, .narrow { background:#fffdf8; border:1px solid var(--line); border-radius:16px; padding:1rem; }
.narrow { width:min(28rem, calc(100% - 2rem)); margin:8vh auto; }
.login { text-align:center; }
.login-logo { width:92px; margin:0 auto .6rem; }
.login label, .login input, .login .btn { text-align:left; }
.login .btn { width:100%; justify-content:center; }
.stats, .split { display:grid; gap:.75rem; margin:.75rem 0; }
.stats { grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); }
.stats article { background:#fffdf8; border:1px solid var(--line); border-radius:14px; padding:.75rem .8rem; }
.stats p { margin:0; color:var(--muted); }
.stats strong { font-family:Newsreader, Palatino, serif; font-size:1.6rem; font-weight:500; }
.split { grid-template-columns:1.3fr .7fr; }
.table-scroll { overflow-x:auto; max-width:100%; }
table { width:100%; border-collapse:collapse; background:#fffdf8; border:1px solid var(--line); border-radius:12px; overflow:hidden; }
th, td { text-align:left; padding:.5rem .6rem; border-bottom:1px solid var(--line); vertical-align:top; }
th { font-size:.75rem; text-transform:uppercase; letter-spacing:.04em; color:var(--muted); }
.pill { display:inline-block; border-radius:999px; padding:.05rem .45rem; background:#e5f4fb; font-weight:700; font-size:.78rem; }
.pill.packed { background:#fff3c4; }
.pill.shipped { background:#daf6ee; }
.pill.delivered { background:#e7eef8; }
.pill.issue, .error { background:#ffe4ea; color:#8d1230; }
.chart { display:flex; align-items:end; gap:.45rem; height:140px; }
.bar { flex:1; display:flex; flex-direction:column; justify-content:end; align-items:center; height:100%; }
.bar span { display:block; width:100%; background:var(--navy); border-radius:6px 6px 0 0; min-height:4px; }
.bar b { font-size:.72rem; font-weight:700; margin-top:.25rem; }
.filters { display:flex; flex-wrap:wrap; gap:.4rem; align-items:center; margin-bottom:.7rem; }
.filters a, .filters .on { border-radius:999px; padding:.25rem .6rem; text-decoration:none; border:1px solid var(--line); background:#fffdf8; color:var(--ink); font-weight:700; }
.filters .on { background:var(--navy); color:#fff8ee; }
label { display:block; font-weight:700; margin:.55rem 0 .2rem; }
input, select, textarea { width:100%; min-height:42px; border:1px solid var(--line); border-radius:10px; padding:.4rem .55rem; font:inherit; background:#fff; }
textarea { min-height:80px; }
.btn, button.btn { display:inline-flex; align-items:center; margin-top:.7rem; background:var(--gold); color:var(--navy); text-decoration:none; border:0; border-radius:4px; padding:.5rem .9rem; font-weight:700; cursor:pointer; }
button.text { background:transparent; border:0; color:var(--gold); font-weight:700; cursor:pointer; }
.fine { color:var(--muted); }
.status-list { list-style:none; padding:0; margin:0; display:grid; gap:.35rem; }
form + form { margin-top:.8rem; padding-top:.8rem; border-top:1px solid var(--line); }
@media (max-width:860px) {
  .app { grid-template-columns:minmax(0,1fr); }
  .side { position:static; height:auto; }
  .side nav { display:flex; overflow-x:auto; }
  .side nav a { white-space:nowrap; }
  .split { grid-template-columns:1fr; }
  table { min-width:640px; }
}
`;
