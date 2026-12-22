import { formatPrice } from '../../config/products';
import { escapeHtml } from '../http';
import { CARRIERS, kindLabel, trackingUrl, type Order, type OrderStatus } from './model';
import type { CustomerRow, Overview, PackingRow } from './store';
import type { Replacement, Signup, Subscription } from './model';

const NAV = [
  ['/admin', 'Overview'],
  ['/admin/orders', 'Orders'],
  ['/admin/packing', 'Packing'],
  ['/admin/customers', 'Customers'],
  ['/admin/subscriptions', 'Subscriptions'],
  ['/admin/gifts', 'Gifts'],
  ['/admin/signups', 'Signups'],
  ['/admin/studio', 'Edit site'],
];

export function loginPage(error = ''): Response {
  return html('Sign in', `<form class="card narrow" method="post" action="/admin/login">
    <p class="eyebrow">Northstar Crate</p>
    <h1>Admin</h1>
    <p>This desk is locked. Use the password from the server environment.</p>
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
  return html(title, `<div class="shell">
    <header class="top">
      <a class="brand" href="/admin"><span class="mark" aria-hidden="true">★</span> Northstar admin</a>
      <nav>${links}</nav>
      <form method="post" action="/admin/logout"><input type="hidden" name="csrf" value="${escapeHtml(csrf)}"><button class="text" type="submit">Log out</button></form>
    </header>
    ${demo ? '<p class="demo">Demo data. These are not real orders. Connect D1 and the Stripe webhook before you pack a box.</p>' : ''}
    ${body}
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
  const body = rows.map((row) => `<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.city)}, ${escapeHtml(row.state)}</td><td>${escapeHtml(row.status)}</td><td><a href="/admin/orders/${escapeHtml(row.orderId)}">${escapeHtml(row.orderId)}</a></td></tr>`).join('');
  return `<h1>Packing · ${escapeHtml(cycle)}</h1>
  <p>Active subscribers who still need this cycle’s box. Shipped, delivered, past-due, and canceled subscriptions stay off this list.</p>
  <p><a class="btn" href="/admin/packing.csv">Download Pirate Ship CSV</a></p>
  <table><thead><tr><th>Recipient</th><th>City</th><th>Status</th><th>Order</th></tr></thead><tbody>${body || '<tr><td colspan="4">Nothing left to pack.</td></tr>'}</tbody></table>`;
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
  const body = summary.rows.map((row) => `<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.email)}</td><td><span class="pill ${row.status === 'past_due' ? 'issue' : row.status === 'canceled' ? 'delivered' : 'packed'}">${row.status}</span></td><td>${escapeHtml(row.currentPeriodEnd.slice(0, 10))}</td><td>${formatPrice(row.priceCents)}</td></tr>`).join('');
  return `<h1>Subscriptions</h1>
  <div class="stats">
    <article><p>Active</p><strong>${summary.active}</strong></article>
    <article><p>Past due</p><strong>${summary.pastDue}</strong></article>
    <article><p>Canceled</p><strong>${summary.canceled}</strong></article>
  </div>
  <table><thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Next bill</th><th>Price</th></tr></thead><tbody>${body}</tbody></table>`;
}

export function giftsPage(orders: Order[]): string {
  const body = orders.map((order) => `<tr><td><a href="/admin/orders/${escapeHtml(order.id)}">${escapeHtml(order.id)}</a></td><td>${escapeHtml(kindLabel(order.kind))}</td><td>${escapeHtml(order.buyerName)}</td><td>${escapeHtml(order.recipientName)}<br>${escapeHtml(order.city)}, ${escapeHtml(order.state)}</td><td><span class="pill ${order.status}">${order.status}</span></td></tr>`).join('');
  return `<h1>Gifts</h1><p>One-time crates and prepaid gifts. Recipients can differ from the buyer.</p>
  <table><thead><tr><th>Order</th><th>Type</th><th>Buyer</th><th>Recipient</th><th>Status</th></tr></thead><tbody>${body}</tbody></table>`;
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
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>${escapeHtml(title)} · Northstar admin</title><style>${CSS}</style></head><body>${body}</body></html>`;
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
:root { color-scheme: light; --ink:#17233a; --muted:#3a4a63; --line:#d5e4f5; --blue:#0c5ed4; --paper:#f4f8ff; --gold:#ffc531; --berry:#c81e45; }
* { box-sizing: border-box; }
body { margin:0; background:var(--paper); color:var(--ink); font:14px/1.45 "Segoe UI","Avenir Next",sans-serif; }
a { color:var(--blue); }
h1 { font-size:1.6rem; margin:0 0 .6rem; }
h2 { font-size:1rem; margin:0 0 .6rem; }
.shell { width:min(1180px, calc(100% - 1.5rem)); margin:0 auto; padding:1rem 0 2rem; }
.top { display:flex; flex-wrap:wrap; gap:.6rem 1rem; align-items:center; margin-bottom:.8rem; }
.brand { color:var(--ink); font-weight:800; text-decoration:none; }
.mark { color:#e0a400; }
nav { display:flex; flex-wrap:wrap; gap:.35rem; }
nav a { text-decoration:none; color:var(--ink); background:#fff; border:1px solid var(--line); border-radius:999px; padding:.25rem .6rem; font-weight:700; }
nav a[aria-current="page"] { background:var(--ink); color:#fff; }
.demo { background:#fff6d4; border:2px solid var(--gold); border-radius:12px; padding:.55rem .75rem; font-weight:700; }
.card, .narrow { background:#fff; border:1px solid var(--line); border-radius:16px; padding:1rem; }
.narrow { width:min(28rem, calc(100% - 2rem)); margin:8vh auto; }
.stats, .split { display:grid; gap:.75rem; margin:.75rem 0; }
.stats { grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); }
.stats article { background:#fff; border:1px solid var(--line); border-radius:14px; padding:.7rem .8rem; }
.stats p { margin:0; color:var(--muted); }
.stats strong { font-size:1.45rem; }
.split { grid-template-columns:1.3fr .7fr; }
table { width:100%; border-collapse:collapse; background:#fff; border-radius:12px; overflow:hidden; }
th, td { text-align:left; padding:.45rem .55rem; border-bottom:1px solid var(--line); vertical-align:top; }
th { font-size:.78rem; text-transform:uppercase; letter-spacing:.03em; color:var(--muted); }
.pill { display:inline-block; border-radius:999px; padding:.05rem .45rem; background:#e8f2ff; font-weight:700; font-size:.78rem; }
.pill.packed { background:#fff3c4; }
.pill.shipped { background:#daf6ee; }
.pill.delivered { background:#e7eef8; }
.pill.issue, .error { background:#ffe4ea; color:#8d1230; }
.chart { display:flex; align-items:end; gap:.45rem; height:140px; }
.bar { flex:1; display:flex; flex-direction:column; justify-content:end; align-items:center; height:100%; }
.bar span { display:block; width:100%; background:var(--blue); border-radius:6px 6px 0 0; min-height:4px; }
.bar b { font-size:.72rem; font-weight:700; margin-top:.25rem; }
.filters { display:flex; flex-wrap:wrap; gap:.4rem; align-items:center; margin-bottom:.7rem; }
.filters a, .filters .on { border-radius:999px; padding:.25rem .6rem; text-decoration:none; border:1px solid var(--line); background:#fff; color:var(--ink); font-weight:700; }
.filters .on { background:var(--ink); color:#fff; }
label { display:block; font-weight:700; margin:.55rem 0 .2rem; }
input, select, textarea { width:100%; min-height:40px; border:1px solid var(--line); border-radius:10px; padding:.4rem .55rem; font:inherit; background:#f8fbff; }
textarea { min-height:80px; }
.btn, button.btn { display:inline-flex; align-items:center; margin-top:.7rem; background:var(--blue); color:#fff; text-decoration:none; border:0; border-radius:999px; padding:.5rem .9rem; font-weight:700; cursor:pointer; }
button.text { background:transparent; border:0; color:var(--blue); font-weight:700; cursor:pointer; }
.fine { color:var(--muted); }
.status-list { list-style:none; padding:0; margin:0; display:grid; gap:.35rem; }
form + form { margin-top:.8rem; padding-top:.8rem; border-top:1px solid var(--line); }
@media (max-width:800px) { .split { grid-template-columns:1fr; } table { display:block; overflow-x:auto; } }
`;
