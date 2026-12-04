import type { D1Database, NorthstarEnv } from '../types';
import {
  currentCycle,
  type Customer,
  type Order,
  type OrderKind,
  type OrderStatus,
  type Replacement,
  type Signup,
  type SubStatus,
  type Subscription,
} from './model';
import { buildDemo } from './seed';

export interface Overview {
  revenueCents: number;
  activeSubscribers: number;
  canceledSubscribers: number;
  pastDueSubscribers: number;
  boxesToShip: number;
  replacementCount: number;
  revenueByMonth: { month: string; cents: number }[];
  statusCounts: Record<OrderStatus, number>;
  recent: Order[];
}

export interface CustomerRow extends Customer {
  subscriptionStatus: SubStatus | 'none';
  lifetimeCents: number;
  orderCount: number;
}

export interface PackingRow {
  orderId: string;
  name: string;
  email: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  kind: OrderKind;
  status: OrderStatus;
}

export interface AdminStore {
  demo: boolean;
  overview(cycle?: string): Promise<Overview>;
  orders(status?: OrderStatus | 'all'): Promise<Order[]>;
  order(id: string): Promise<{ order: Order; replacements: Replacement[] } | null>;
  updateStatus(id: string, status: OrderStatus): Promise<boolean>;
  updateTracking(id: string, carrier: string, trackingNumber: string): Promise<boolean>;
  updateNotes(id: string, notes: string): Promise<boolean>;
  addReplacement(orderId: string, type: 'damaged' | 'lost', note: string): Promise<boolean>;
  packing(cycle: string): Promise<PackingRow[]>;
  customers(query?: string): Promise<CustomerRow[]>;
  customer(id: string): Promise<{ customer: CustomerRow; orders: Order[]; subscription: Subscription | null } | null>;
  subscriptions(): Promise<{ active: number; canceled: number; pastDue: number; rows: Array<Subscription & { name: string; email: string }> }>;
  gifts(): Promise<Order[]>;
  signups(): Promise<Signup[]>;
  upsertOrder(order: Order): Promise<void>;
  upsertCustomer(customer: Customer): Promise<void>;
  upsertSubscription(subscription: Subscription): Promise<void>;
  addSignup(email: string, source: string, createdAt: string): Promise<void>;
}

export function createDemoStore(data = buildDemo()): AdminStore {
  const state = structuredClone(data);
  return memoryStore(true, state);
}

function memoryStore(demo: boolean, state: ReturnType<typeof buildDemo>): AdminStore {
  const find = (id: string) => state.orders.find((order) => order.id === id);
  return {
    demo,
    async overview(cycle = currentCycle()) {
      const statusCounts = emptyStatus();
      for (const order of state.orders) statusCounts[order.status] += 1;
      const months = new Map<string, number>();
      for (const order of state.orders) {
        const month = order.createdAt.slice(0, 7);
        months.set(month, (months.get(month) || 0) + order.amountCents);
      }
      const revenueByMonth = fillMonths(months);
      return {
        revenueCents: state.orders.reduce((sum, order) => sum + order.amountCents, 0),
        activeSubscribers: state.subscriptions.filter((item) => item.status === 'active').length,
        canceledSubscribers: state.subscriptions.filter((item) => item.status === 'canceled').length,
        pastDueSubscribers: state.subscriptions.filter((item) => item.status === 'past_due').length,
        boxesToShip: (await this.packing(cycle)).length,
        replacementCount: state.replacements.length,
        revenueByMonth,
        statusCounts,
        recent: [...state.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8),
      };
    },
    async orders(status = 'all') {
      return [...state.orders]
        .filter((order) => status === 'all' || order.status === status)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async order(id) {
      const order = find(id);
      if (!order) return null;
      return { order, replacements: state.replacements.filter((item) => item.orderId === id) };
    },
    async updateStatus(id, status) {
      const order = find(id);
      if (!order) return false;
      order.status = status;
      if (status === 'shipped' && !order.shippedAt) order.shippedAt = new Date().toISOString();
      return true;
    },
    async updateTracking(id, carrier, trackingNumber) {
      const order = find(id);
      if (!order) return false;
      order.carrier = carrier;
      order.trackingNumber = trackingNumber;
      if (order.status === 'new' || order.status === 'packed') order.status = 'shipped';
      if (!order.shippedAt) order.shippedAt = new Date().toISOString();
      return true;
    },
    async updateNotes(id, notes) {
      const order = find(id);
      if (!order) return false;
      order.notes = notes;
      return true;
    },
    async addReplacement(orderId, type, note) {
      if (!find(orderId)) return false;
      state.replacements.push({
        id: `rep_${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        type,
        note,
        createdAt: new Date().toISOString(),
      });
      const order = find(orderId);
      if (order) order.status = 'issue';
      return true;
    },
    async packing(cycle) {
      const active = new Set(state.subscriptions.filter((item) => item.status === 'active').map((item) => item.customerId));
      return state.orders
        .filter((order) => order.kind === 'monthly' && order.cycle === cycle && active.has(order.customerId) && (order.status === 'new' || order.status === 'packed'))
        .map(toPacking);
    },
    async customers(query = '') {
      const needle = query.trim().toLowerCase();
      return state.customers
        .map((customer) => toCustomerRow(state, customer))
        .filter((customer) => !needle || `${customer.name} ${customer.email}`.toLowerCase().includes(needle))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    async customer(id) {
      const customer = state.customers.find((item) => item.id === id);
      if (!customer) return null;
      return {
        customer: toCustomerRow(state, customer),
        orders: state.orders.filter((order) => order.customerId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        subscription: state.subscriptions.find((item) => item.customerId === id) ?? null,
      };
    },
    async subscriptions() {
      const rows = state.subscriptions
        .map((item) => {
          const customer = state.customers.find((person) => person.id === item.customerId);
          return { ...item, name: customer?.name || '', email: customer?.email || '' };
        })
        .sort((a, b) => a.currentPeriodEnd.localeCompare(b.currentPeriodEnd));
      return {
        active: rows.filter((item) => item.status === 'active').length,
        canceled: rows.filter((item) => item.status === 'canceled').length,
        pastDue: rows.filter((item) => item.status === 'past_due').length,
        rows,
      };
    },
    async gifts() {
      return state.orders.filter((order) => order.kind !== 'monthly').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async signups() {
      return [...state.signups].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async upsertOrder(order) {
      const index = state.orders.findIndex((item) => item.id === order.id);
      if (index === -1) state.orders.push(order);
    },
    async upsertCustomer(customer) {
      const index = state.customers.findIndex((item) => item.id === customer.id);
      if (index === -1) state.customers.push(customer);
      else state.customers[index] = { ...state.customers[index], ...customer };
    },
    async upsertSubscription(subscription) {
      const index = state.subscriptions.findIndex((item) => item.id === subscription.id);
      if (index === -1) state.subscriptions.push(subscription);
      else state.subscriptions[index] = subscription;
    },
    async addSignup(email, source, createdAt) {
      if (state.signups.some((item) => item.email === email)) return;
      state.signups.push({ email, source, createdAt });
    },
  };
}

function fillMonths(months: Map<string, number>): { month: string; cents: number }[] {
  const keys = [...months.keys()].sort();
  if (!keys.length) return [];
  const [startYear, startMonth] = keys[0].split('-').map(Number);
  const [endYear, endMonth] = keys[keys.length - 1].split('-').map(Number);
  const filled: { month: string; cents: number }[] = [];
  let year = startYear;
  let month = startMonth;
  while (year < endYear || (year === endYear && month <= endMonth)) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    filled.push({ month: key, cents: months.get(key) || 0 });
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return filled;
}

function emptyStatus(): Record<OrderStatus, number> {
  return { new: 0, packed: 0, shipped: 0, delivered: 0, issue: 0 };
}

function toPacking(order: Order): PackingRow {
  return {
    orderId: order.id,
    name: order.recipientName,
    email: order.email,
    phone: order.phone,
    line1: order.line1,
    line2: order.line2,
    city: order.city,
    state: order.state,
    postalCode: order.postalCode,
    kind: order.kind,
    status: order.status,
  };
}

function toCustomerRow(state: ReturnType<typeof buildDemo>, customer: Customer): CustomerRow {
  const orders = state.orders.filter((order) => order.customerId === customer.id);
  const subscription = state.subscriptions.find((item) => item.customerId === customer.id);
  return {
    ...customer,
    subscriptionStatus: subscription?.status ?? 'none',
    lifetimeCents: orders.reduce((sum, order) => sum + order.amountCents, 0),
    orderCount: orders.length,
  };
}

let sharedDemo: AdminStore | null = null;

export function resetDemoStore(): void {
  sharedDemo = null;
}

export async function ingestStripePayment(env: NorthstarEnv, object: Record<string, unknown>): Promise<void> {
  if (!env.DB) return;
  const store = getStore(env);
  const email = typeof object.receipt_email === 'string' ? object.receipt_email : '';
  const metadata = object.metadata && typeof object.metadata === 'object' ? (object.metadata as Record<string, unknown>) : {};
  const productId = typeof metadata.product_id === 'string' ? metadata.product_id : '';
  const kind = productId === 'gift' || productId === 'gift-3' || productId === 'gift-6' ? productId : 'monthly';
  const shipping = object.shipping && typeof object.shipping === 'object' ? (object.shipping as Record<string, unknown>) : {};
  const address = shipping.address && typeof shipping.address === 'object' ? (shipping.address as Record<string, unknown>) : {};
  const name = typeof shipping.name === 'string' ? shipping.name : email;
  const customerId = typeof object.customer === 'string' ? object.customer : email ? `guest:${email}` : '';
  const id = typeof object.id === 'string' ? object.id : '';
  if (!id || !customerId) return;
  const created = typeof object.created === 'number' ? new Date(object.created * 1000).toISOString() : new Date().toISOString();
  await store.upsertCustomer({ id: customerId, email, name, phone: typeof shipping.phone === 'string' ? shipping.phone : '', createdAt: created });
  await store.upsertOrder({
    id,
    customerId,
    email,
    kind,
    status: 'new',
    amountCents: typeof object.amount === 'number' ? object.amount : 0,
    buyerName: name,
    recipientName: name,
    line1: typeof address.line1 === 'string' ? address.line1 : '',
    line2: typeof address.line2 === 'string' ? address.line2 : '',
    city: typeof address.city === 'string' ? address.city : '',
    state: typeof address.state === 'string' ? address.state : '',
    postalCode: typeof address.postal_code === 'string' ? address.postal_code : '',
    phone: typeof shipping.phone === 'string' ? shipping.phone : '',
    cycle: typeof metadata.ship_start === 'string' ? metadata.ship_start : currentCycle(),
    carrier: '',
    trackingNumber: '',
    notes: '',
    createdAt: created,
    shippedAt: '',
  });
}

export async function ingestStripeSubscription(env: NorthstarEnv, object: Record<string, unknown>): Promise<void> {
  if (!env.DB) return;
  const id = typeof object.id === 'string' ? object.id : '';
  const customerId = typeof object.customer === 'string' ? object.customer : '';
  if (!id || !customerId) return;
  const raw = typeof object.status === 'string' ? object.status : '';
  const status = raw === 'active' || raw === 'trialing' ? 'active' : raw === 'canceled' || raw === 'incomplete_expired' ? 'canceled' : 'past_due';
  const end = typeof object.current_period_end === 'number' ? new Date(object.current_period_end * 1000).toISOString() : '';
  const created = typeof object.created === 'number' ? new Date(object.created * 1000).toISOString() : new Date().toISOString();
  await getStore(env).upsertSubscription({ id, customerId, status, priceCents: 5500, currentPeriodEnd: end, createdAt: created });
}

export async function ingestSignup(env: NorthstarEnv, email: string, source: string): Promise<void> {
  if (!env.DB) return;
  await getStore(env).addSignup(email, source, new Date().toISOString());
}

export function getStore(env: NorthstarEnv): AdminStore {
  if (env.DB) return createD1Store(env.DB);
  if (!sharedDemo) sharedDemo = createDemoStore();
  return sharedDemo;
}

function createD1Store(db: D1Database): AdminStore {
  return {
    demo: false,
    async overview(cycle = currentCycle()) {
      const orders = await allOrders(db);
      const subs = await allSubs(db);
      const replacements = await db.prepare('SELECT id FROM replacements').all<{ id: string }>();
      const statusCounts = emptyStatus();
      for (const order of orders) statusCounts[order.status] += 1;
      const months = new Map<string, number>();
      for (const order of orders) {
        const month = order.createdAt.slice(0, 7);
        months.set(month, (months.get(month) || 0) + order.amountCents);
      }
      return {
        revenueCents: orders.reduce((sum, order) => sum + order.amountCents, 0),
        activeSubscribers: subs.filter((item) => item.status === 'active').length,
        canceledSubscribers: subs.filter((item) => item.status === 'canceled').length,
        pastDueSubscribers: subs.filter((item) => item.status === 'past_due').length,
        boxesToShip: (await this.packing(cycle)).length,
        replacementCount: replacements.results.length,
        revenueByMonth: fillMonths(months),
        statusCounts,
        recent: [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8),
      };
    },
    async orders(status = 'all') {
      const rows = status === 'all'
        ? await db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all<DbOrder>()
        : await db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY created_at DESC').bind(status).all<DbOrder>();
      return rows.results.map(mapOrder);
    },
    async order(id) {
      const row = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<DbOrder>();
      if (!row) return null;
      const replacements = await db.prepare('SELECT * FROM replacements WHERE order_id = ? ORDER BY created_at DESC').bind(id).all<DbReplacement>();
      return { order: mapOrder(row), replacements: replacements.results.map(mapReplacement) };
    },
    async updateStatus(id, status) {
      const existing = await db.prepare('SELECT id FROM orders WHERE id = ?').bind(id).first();
      if (!existing) return false;
      const shippedAt = status === 'shipped' ? new Date().toISOString() : '';
      await db.prepare(`UPDATE orders SET status = ?, shipped_at = CASE WHEN ? != '' AND shipped_at = '' THEN ? ELSE shipped_at END WHERE id = ?`).bind(status, shippedAt, shippedAt, id).run();
      return true;
    },
    async updateTracking(id, carrier, trackingNumber) {
      const existing = await db.prepare('SELECT status, shipped_at FROM orders WHERE id = ?').bind(id).first<{ status: string; shipped_at: string }>();
      if (!existing) return false;
      const status = existing.status === 'new' || existing.status === 'packed' ? 'shipped' : existing.status;
      const shippedAt = existing.shipped_at || new Date().toISOString();
      await db.prepare('UPDATE orders SET carrier = ?, tracking_number = ?, status = ?, shipped_at = ? WHERE id = ?').bind(carrier, trackingNumber, status, shippedAt, id).run();
      return true;
    },
    async updateNotes(id, notes) {
      const result = await db.prepare('UPDATE orders SET notes = ? WHERE id = ?').bind(notes, id).run();
      return Boolean(result);
    },
    async addReplacement(orderId, type, note) {
      const existing = await db.prepare('SELECT id FROM orders WHERE id = ?').bind(orderId).first();
      if (!existing) return false;
      await db.prepare('INSERT INTO replacements (id, order_id, type, note, created_at) VALUES (?, ?, ?, ?, ?)').bind(`rep_${crypto.randomUUID().slice(0, 8)}`, orderId, type, note, new Date().toISOString()).run();
      await db.prepare(`UPDATE orders SET status = 'issue' WHERE id = ?`).bind(orderId).run();
      return true;
    },
    async packing(cycle) {
      const rows = await db.prepare(
        `SELECT orders.* FROM orders
         JOIN subscriptions ON subscriptions.customer_id = orders.customer_id
         WHERE orders.kind = 'monthly' AND orders.cycle = ? AND subscriptions.status = 'active'
           AND orders.status IN ('new', 'packed')
         ORDER BY orders.state, orders.recipient_name`,
      ).bind(cycle).all<DbOrder>();
      return rows.results.map(mapOrder).map(toPacking);
    },
    async customers(query = '') {
      const rows = await db.prepare('SELECT * FROM customers ORDER BY name').all<DbCustomer>();
      const orders = await allOrders(db);
      const subs = await allSubs(db);
      const needle = query.trim().toLowerCase();
      return rows.results
        .map((row) => mapCustomerRow(row, orders, subs))
        .filter((customer) => !needle || `${customer.name} ${customer.email}`.toLowerCase().includes(needle));
    },
    async customer(id) {
      const row = await db.prepare('SELECT * FROM customers WHERE id = ?').bind(id).first<DbCustomer>();
      if (!row) return null;
      const orders = (await db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC').bind(id).all<DbOrder>()).results.map(mapOrder);
      const sub = await db.prepare('SELECT * FROM subscriptions WHERE customer_id = ?').bind(id).first<DbSub>();
      const allSubsForRow = sub ? [mapSub(sub)] : [];
      return { customer: mapCustomerRow(row, orders, allSubsForRow), orders, subscription: sub ? mapSub(sub) : null };
    },
    async subscriptions() {
      const rows = (await db.prepare(
        `SELECT subscriptions.*, customers.name, customers.email
         FROM subscriptions JOIN customers ON customers.id = subscriptions.customer_id
         ORDER BY subscriptions.current_period_end`,
      ).all<DbSub & { name: string; email: string }>()).results.map((row) => ({ ...mapSub(row), name: row.name, email: row.email }));
      return {
        active: rows.filter((item) => item.status === 'active').length,
        canceled: rows.filter((item) => item.status === 'canceled').length,
        pastDue: rows.filter((item) => item.status === 'past_due').length,
        rows,
      };
    },
    async gifts() {
      const rows = await db.prepare(`SELECT * FROM orders WHERE kind != 'monthly' ORDER BY created_at DESC`).all<DbOrder>();
      return rows.results.map(mapOrder);
    },
    async signups() {
      const rows = await db.prepare('SELECT * FROM signups ORDER BY created_at DESC').all<DbSignup>();
      return rows.results.map((row) => ({ email: row.email, source: row.source, createdAt: row.created_at }));
    },
    async upsertOrder(order) {
      await db.prepare(
        `INSERT INTO orders (id, customer_id, email, kind, status, amount_cents, buyer_name, recipient_name, line1, line2, city, state, postal_code, phone, cycle, carrier, tracking_number, notes, created_at, shipped_at)
         VALUES (?, ?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', '', ?, '')
         ON CONFLICT(id) DO NOTHING`,
      ).bind(order.id, order.customerId, order.email, order.kind, order.amountCents, order.buyerName, order.recipientName, order.line1, order.line2, order.city, order.state, order.postalCode, order.phone, order.cycle, order.createdAt).run();
    },
    async upsertCustomer(customer) {
      await db.prepare(
        `INSERT INTO customers (id, email, name, phone, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name, phone = excluded.phone`,
      ).bind(customer.id, customer.email, customer.name, customer.phone, customer.createdAt).run();
    },
    async upsertSubscription(subscription) {
      await db.prepare(
        `INSERT INTO subscriptions (id, customer_id, status, price_cents, current_period_end, created_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET status = excluded.status, current_period_end = excluded.current_period_end, price_cents = excluded.price_cents`,
      ).bind(subscription.id, subscription.customerId, subscription.status, subscription.priceCents, subscription.currentPeriodEnd, subscription.createdAt).run();
    },
    async addSignup(email, source, createdAt) {
      await db.prepare(
        `INSERT INTO signups (email, source, created_at) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING`,
      ).bind(email, source, createdAt).run();
    },
  };
}

interface DbOrder {
  id: string;
  customer_id: string;
  email: string;
  kind: OrderKind;
  status: OrderStatus;
  amount_cents: number;
  buyer_name: string;
  recipient_name: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postal_code: string;
  phone: string;
  cycle: string;
  carrier: string;
  tracking_number: string;
  notes: string;
  created_at: string;
  shipped_at: string;
}
interface DbCustomer { id: string; email: string; name: string; phone: string; created_at: string }
interface DbSub { id: string; customer_id: string; status: SubStatus; price_cents: number; current_period_end: string; created_at: string }
interface DbReplacement { id: string; order_id: string; type: 'damaged' | 'lost'; note: string; created_at: string }
interface DbSignup { email: string; source: string; created_at: string }

function mapOrder(row: DbOrder): Order {
  return {
    id: row.id,
    customerId: row.customer_id,
    email: row.email,
    kind: row.kind,
    status: row.status,
    amountCents: row.amount_cents,
    buyerName: row.buyer_name,
    recipientName: row.recipient_name,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    phone: row.phone,
    cycle: row.cycle,
    carrier: row.carrier,
    trackingNumber: row.tracking_number,
    notes: row.notes,
    createdAt: row.created_at,
    shippedAt: row.shipped_at,
  };
}
function mapSub(row: DbSub): Subscription {
  return { id: row.id, customerId: row.customer_id, status: row.status, priceCents: row.price_cents, currentPeriodEnd: row.current_period_end, createdAt: row.created_at };
}
function mapReplacement(row: DbReplacement): Replacement {
  return { id: row.id, orderId: row.order_id, type: row.type, note: row.note, createdAt: row.created_at };
}
function mapCustomerRow(row: DbCustomer, orders: Order[], subs: Subscription[]): CustomerRow {
  const mine = orders.filter((order) => order.customerId === row.id);
  const subscription = subs.find((item) => item.customerId === row.id);
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone,
    createdAt: row.created_at,
    subscriptionStatus: subscription?.status ?? 'none',
    lifetimeCents: mine.reduce((sum, order) => sum + order.amountCents, 0),
    orderCount: mine.length,
  };
}
async function allOrders(db: D1Database): Promise<Order[]> {
  return (await db.prepare('SELECT * FROM orders').all<DbOrder>()).results.map(mapOrder);
}
async function allSubs(db: D1Database): Promise<Subscription[]> {
  return (await db.prepare('SELECT * FROM subscriptions').all<DbSub>()).results.map(mapSub);
}
