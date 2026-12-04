import { site } from '../config/site';
import { getProduct } from '../config/products';
import {
  backPath,
  cleanText,
  honeypotTripped,
  isEmail,
  json,
  readBody,
  readFields,
  resultPage,
  sameOrigin,
  wantsHtml,
} from './http';
import { normalizeAddress, shippingError, type ShippingInput } from './shipping';
import {
  checkoutConfigured,
  createGiftPayment,
  createMonthlySubscription,
  createPortalSession,
  productFromSession,
  publishableKey,
  retrieveCheckoutSession,
  retrievePaymentIntent,
  verifyStripeSignature,
} from './stripe';
import { ingestSignup, ingestStripePayment, ingestStripeSubscription } from './admin/store';
import { nonempty, type KvLike, type NorthstarEnv } from './types';

export const NOT_CONFIGURED_MESSAGE =
  "Checkout isn't configured yet. Add your Stripe keys and price IDs, and this page will take payment here. No payment was started.";

const STORED_SIGNUP = "You're on the list. We'll write when there's box news.";
const UNSAVED_SIGNUP =
  "Thanks. This environment isn't saving email addresses yet, so that one wasn't stored. Email hello@northstarcrate.com if you'd like a note.";
const STORED_CONTACT = 'Message saved. We reply within 2 business days.';
const UNSAVED_CONTACT =
  "This environment isn't saving messages. Email hello@northstarcrate.com and we'll reply within 2 business days.";

function methodNotAllowed(allow: string): Response {
  const response = json({ ok: false, code: 'method', message: 'That request isn’t supported.' }, 405);
  const headers = new Headers(response.headers);
  headers.set('allow', allow);
  return new Response(response.body, { status: 405, headers });
}

function guardBrowser(request: Request): Response | null {
  if (!sameOrigin(request)) {
    return json({ ok: false, code: 'origin', message: 'Open this page on the Northstar Crate site and try again.' }, 403);
  }
  return null;
}

function idempotencyKey(request: Request): string {
  const given = request.headers.get('x-idempotency-key') || '';
  if (/^[A-Za-z0-9_-]{8,80}$/.test(given)) return given;
  return crypto.randomUUID();
}

export async function handleConfig(request: Request, env: NorthstarEnv): Promise<Response> {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  const key = publishableKey(env);
  const configured = Boolean(nonempty(env.STRIPE_SECRET_KEY) && key);
  return json({ configured, publishableKey: configured ? key : null });
}

export async function handleShippingCheck(request: Request): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const blocked = guardBrowser(request);
  if (blocked) return blocked;
  const fields = await readFields(request);
  if (fields instanceof Response) return fields;
  const message = shippingError(addressFromFields(fields));
  if (message) return json({ ok: false, code: 'undeliverable', message }, 400);
  return json({ ok: true });
}

export async function handlePrepare(request: Request, env: NorthstarEnv): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const blocked = guardBrowser(request);
  if (blocked) return blocked;
  const fields = await readFields(request);
  if (fields instanceof Response) return fields;
  if (honeypotTripped(fields)) return json({ configured: false, code: 'not_configured', message: NOT_CONFIGURED_MESSAGE });
  const product = getProduct(cleanText(fields.productId, 40));
  if (!product) return json({ ok: false, code: 'unknown_product', message: 'Pick a crate from the shop and try again.' }, 400);
  const payer = payerFromFields(fields);
  if (!payer) return json({ ok: false, code: 'invalid_contact', message: 'Add your name, email, and phone number.' }, 400);
  const addressError = shippingError(addressFromFields(fields));
  if (addressError) return json({ ok: false, code: 'undeliverable', message: addressError }, 400);
  const address = normalizeAddress(addressFromFields(fields));
  if (!address) return json({ ok: false, code: 'undeliverable', message: addressError ?? 'Check the shipping address.' }, 400);
  if (!checkoutConfigured(env, product)) {
    return json({ configured: false, code: 'not_configured', message: NOT_CONFIGURED_MESSAGE });
  }
  const key = idempotencyKey(request);
  const created =
    product.billing === 'subscription'
      ? await createMonthlySubscription(env, product, payer, address, key)
      : await createGiftPayment(env, product, payer, address, key);
  if ('error' in created) {
    return json({ configured: true, ok: false, code: 'stripe_error', message: created.error }, created.status);
  }
  return json({
    configured: true,
    ok: true,
    clientSecret: created.clientSecret,
    billing: product.billing,
  });
}

function payerFromFields(fields: Record<string, string>): { name: string; email: string; phone: string } | null {
  const name = cleanText(fields.name, 80);
  const email = cleanText(fields.email, 254).toLowerCase();
  const phone = cleanText(fields.phone, 30);
  const digits = phone.replace(/\D/g, '');
  if (name.length < 2 || !isEmail(email) || digits.length < 10 || digits.length > 15) return null;
  return { name, email, phone };
}

function addressFromFields(fields: Record<string, string>): ShippingInput {
  return {
    line1: fields.line1,
    line2: fields.line2,
    city: fields.city,
    state: fields.state,
    postalCode: fields.postalCode,
    country: fields.country || 'US',
  };
}

export async function handleSubscribe(request: Request, env: NorthstarEnv): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const blocked = guardBrowser(request);
  if (blocked) return blocked;
  const fields = await readFields(request);
  if (fields instanceof Response) return fields;
  const html = wantsHtml(request);
  const back = backPath(request, '/#signup');
  if (honeypotTripped(fields)) {
    return reply(html, true, STORED_SIGNUP, 'stored', back, 'Back to the site');
  }
  const email = cleanText(fields.email, 254).toLowerCase();
  if (!isEmail(email)) {
    const message = 'Enter an email address like name@example.com.';
    if (html) return resultPage({ title: 'Check that email', message, backHref: back, backLabel: 'Try again', status: 400 });
    return json({ ok: false, code: 'invalid_email', message }, 400);
  }
  const source = cleanText(fields.source, 40) || 'site';
  let stored = false;
  if (env.NORTHSTAR_KV) {
    await env.NORTHSTAR_KV.put(
      `signup:${email}`,
      JSON.stringify({ email, source, createdAt: new Date().toISOString() }),
    );
    stored = true;
  }
  await ingestSignup(env, email, source);
  return reply(html, stored, stored ? STORED_SIGNUP : UNSAVED_SIGNUP, stored ? 'stored' : 'not_stored', back, 'Back to the site');
}

export async function handleContact(request: Request, env: NorthstarEnv): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const blocked = guardBrowser(request);
  if (blocked) return blocked;
  const fields = await readFields(request);
  if (fields instanceof Response) return fields;
  const html = wantsHtml(request);
  const back = backPath(request, '/contact');
  if (honeypotTripped(fields)) {
    return reply(html, true, STORED_CONTACT, 'stored', back, 'Back to contact');
  }
  const name = cleanText(fields.name, 80);
  const email = cleanText(fields.email, 254).toLowerCase();
  const message = cleanText(fields.message, 2000);
  if (name.length < 1 || message.length < 1 || !isEmail(email)) {
    const text = 'Add your name, a real email address, and a message.';
    if (html) return resultPage({ title: 'Almost there', message: text, backHref: back, backLabel: 'Back to contact', status: 400 });
    return json({ ok: false, code: 'invalid_message', message: text }, 400);
  }
  let stored = false;
  if (env.NORTHSTAR_KV) {
    const id = `${Date.now().toString(36)}-${crypto.randomUUID()}`;
    await env.NORTHSTAR_KV.put(
      `contact:${id}`,
      JSON.stringify({ id, name, email, message, createdAt: new Date().toISOString() }),
    );
    stored = true;
  }
  return reply(
    html,
    stored,
    stored ? STORED_CONTACT : UNSAVED_CONTACT,
    stored ? 'stored' : 'not_stored',
    back,
    'Back to contact',
  );
}

function reply(
  html: boolean,
  stored: boolean,
  message: string,
  code: string,
  back: string,
  backLabel: string,
): Response {
  if (html) {
    return resultPage({
      title: stored ? 'Got it' : 'Not saved here',
      message,
      backHref: back,
      backLabel,
    });
  }
  return json({ ok: true, stored, code, message });
}

export async function handleSession(request: Request, env: NorthstarEnv): Promise<Response> {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  const blocked = guardBrowser(request);
  if (blocked) return blocked;
  if (!nonempty(env.STRIPE_SECRET_KEY)) {
    return json({ configured: false, code: 'not_configured', message: NOT_CONFIGURED_MESSAGE });
  }
  const sessionId = new URL(request.url).searchParams.get('session_id') || '';
  const retrieved = await retrieveCheckoutSession(env, sessionId);
  if (!retrieved.ok) return json({ configured: true, ok: false, code: 'stripe_error', message: retrieved.error }, retrieved.status);
  const session = retrieved.session;
  const product = productFromSession(session);
  const customer = typeof session.customer === 'string' ? session.customer : null;
  return json({
    configured: true,
    ok: true,
    paymentStatus: typeof session.payment_status === 'string' ? session.payment_status : 'unknown',
    mode: typeof session.mode === 'string' ? session.mode : 'unknown',
    email: emailFrom(session),
    productId: product?.id ?? null,
    productName: product?.name ?? null,
    amountTotal: typeof session.amount_total === 'number' ? session.amount_total : null,
    currency: typeof session.currency === 'string' ? session.currency : null,
    canManageBilling: session.mode === 'subscription' && Boolean(customer),
  });
}

export async function handlePaymentStatus(request: Request, env: NorthstarEnv): Promise<Response> {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  const blocked = guardBrowser(request);
  if (blocked) return blocked;
  if (!nonempty(env.STRIPE_SECRET_KEY)) {
    return json({ configured: false, code: 'not_configured', message: NOT_CONFIGURED_MESSAGE });
  }
  const paymentIntentId = new URL(request.url).searchParams.get('payment_intent') || '';
  const retrieved = await retrievePaymentIntent(env, paymentIntentId);
  if (!retrieved.ok) return json({ configured: true, ok: false, code: 'stripe_error', message: retrieved.error }, retrieved.status);
  const intent = retrieved.intent;
  const product = productFromSession(intent);
  const metadata = intent.metadata;
  const billing =
    metadata && typeof metadata === 'object' && 'billing' in metadata && typeof metadata.billing === 'string'
      ? metadata.billing
      : product?.billing ?? 'payment';
  const customer = typeof intent.customer === 'string' ? intent.customer : null;
  return json({
    configured: true,
    ok: true,
    paymentStatus: typeof intent.status === 'string' ? intent.status : 'unknown',
    billing,
    email: typeof intent.receipt_email === 'string' ? intent.receipt_email : null,
    productId: product?.id ?? null,
    productName: product?.name ?? null,
    amountTotal: typeof intent.amount === 'number' ? intent.amount : null,
    currency: typeof intent.currency === 'string' ? intent.currency : null,
    canManageBilling: billing === 'subscription' && Boolean(customer),
  });
}

export async function handlePortal(request: Request, env: NorthstarEnv): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const blocked = guardBrowser(request);
  if (blocked) return blocked;
  if (!nonempty(env.STRIPE_SECRET_KEY)) {
    return json({ configured: false, code: 'not_configured', message: NOT_CONFIGURED_MESSAGE });
  }
  const fields = await readFields(request);
  if (fields instanceof Response) return fields;
  let customerId = '';
  const sessionId = cleanText(fields.sessionId, 120);
  const paymentIntentId = cleanText(fields.paymentIntentId, 120);
  if (sessionId) {
    const retrieved = await retrieveCheckoutSession(env, sessionId);
    if (!retrieved.ok) return json({ configured: true, ok: false, code: 'stripe_error', message: retrieved.error }, retrieved.status);
    if (retrieved.session.mode === 'subscription' && typeof retrieved.session.customer === 'string') {
      customerId = retrieved.session.customer;
    }
  } else if (paymentIntentId) {
    const retrieved = await retrievePaymentIntent(env, paymentIntentId);
    if (!retrieved.ok) return json({ configured: true, ok: false, code: 'stripe_error', message: retrieved.error }, retrieved.status);
    const metadata = retrieved.intent.metadata;
    const billing = metadata && typeof metadata === 'object' && 'billing' in metadata ? metadata.billing : '';
    if (billing === 'subscription' && typeof retrieved.intent.customer === 'string') customerId = retrieved.intent.customer;
  }
  if (!customerId) {
    return json(
      {
        configured: true,
        ok: false,
        code: 'no_subscription',
        message: 'This checkout isn’t a monthly subscription. Email hello@northstarcrate.com and we’ll help.',
      },
      400,
    );
  }
  const portal = await createPortalSession(env, customerId, `${new URL(request.url).origin}/shop`);
  if ('error' in portal) return json({ configured: true, ok: false, code: 'stripe_error', message: portal.error }, portal.status);
  return json({ configured: true, ok: true, url: portal.url });
}

export async function handleWebhook(request: Request, env: NorthstarEnv): Promise<Response> {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const secret = nonempty(env.STRIPE_WEBHOOK_SECRET);
  if (!secret) {
    return json({ ok: false, code: 'not_configured', message: 'The webhook signing secret is not set.' }, 503);
  }
  const body = await readBody(request, 200_000);
  if ('error' in body) return body.error;
  const verified = await verifyStripeSignature(body.text, request.headers.get('stripe-signature'), secret);
  if (!verified) return json({ ok: false, code: 'invalid_signature', message: 'Invalid signature.' }, 400);
  let event: unknown;
  try {
    event = JSON.parse(body.text);
  } catch {
    return json({ ok: false, code: 'invalid', message: 'Invalid event.' }, 400);
  }
  if (!event || typeof event !== 'object') return json({ ok: false, code: 'invalid', message: 'Invalid event.' }, 400);
  const record = event as Record<string, unknown>;
  const eventId = typeof record.id === 'string' ? record.id : '';
  const eventType = typeof record.type === 'string' ? record.type : '';
  if (!/^evt_[A-Za-z0-9_]+$/.test(eventId) || !eventType) {
    return json({ ok: false, code: 'invalid', message: 'Invalid event.' }, 400);
  }
  const dataObject = record.data;
  const stripeObject =
    dataObject && typeof dataObject === 'object' && 'object' in dataObject && dataObject.object && typeof dataObject.object === 'object'
      ? (dataObject.object as Record<string, unknown>)
      : {};
  if (eventType === 'payment_intent.succeeded') await ingestStripePayment(env, stripeObject);
  if (eventType.startsWith('customer.subscription.')) await ingestStripeSubscription(env, stripeObject);
  if (!env.NORTHSTAR_KV) {
    return json(
      {
        ok: false,
        code: 'no_storage',
        message: 'NORTHSTAR_KV is not bound, so this event was not stored.',
      },
      500,
    );
  }
  const kv = env.NORTHSTAR_KV;
  const seen = await kv.get(`event:${eventId}`);
  if (seen) return json({ received: true, duplicate: true });
  const data = record.data;
  const object =
    data && typeof data === 'object' && 'object' in data && data.object && typeof data.object === 'object'
      ? (data.object as Record<string, unknown>)
      : {};
  const summary = summarizeEvent(eventType, object);
  await kv.put(
    `event:${eventId}`,
    JSON.stringify({
      id: eventId,
      type: eventType,
      created: typeof record.created === 'number' ? record.created : null,
      livemode: record.livemode === true,
      storedAt: new Date().toISOString(),
      summary,
    }),
  );
  if (summary.key) await kv.put(summary.key, JSON.stringify(summary.record));
  return json({ received: true, stored: true, fulfilled: summary.record.fulfilled === true });
}

function summarizeEvent(eventType: string, object: Record<string, unknown>): {
  key?: string;
  record: Record<string, unknown>;
} {
  if (eventType === 'payment_intent.succeeded' || eventType === 'payment_intent.payment_failed') {
    const intentId = typeof object.id === 'string' && /^pi_[A-Za-z0-9_]+$/.test(object.id) ? object.id : '';
    const metadata = object.metadata;
    const billing =
      metadata && typeof metadata === 'object' && 'billing' in metadata && typeof metadata.billing === 'string'
        ? metadata.billing
        : 'payment';
    const product = productFromSession(object);
    const record = {
      kind: 'payment_intent',
      eventType,
      fulfilled: eventType === 'payment_intent.succeeded',
      billing,
      paymentStatus: eventType === 'payment_intent.succeeded' ? 'succeeded' : 'failed',
      amountTotal: typeof object.amount === 'number' ? object.amount : null,
      currency: typeof object.currency === 'string' ? object.currency : null,
      productId: product?.id ?? null,
      email: typeof object.receipt_email === 'string' ? object.receipt_email : emailFrom(object),
      customerId: typeof object.customer === 'string' ? object.customer : null,
      shipping: paymentShipping(object),
    };
    return intentId ? { key: `order:${intentId}`, record } : { record };
  }
  if (eventType.startsWith('checkout.session.')) {
    const sessionId = typeof object.id === 'string' && /^cs_[A-Za-z0-9_]+$/.test(object.id) ? object.id : '';
    const paymentStatus = typeof object.payment_status === 'string' ? object.payment_status : 'unknown';
    const failed = eventType === 'checkout.session.async_payment_failed';
    const product = productFromSession(object);
    const record = {
      kind: 'checkout',
      eventType,
      fulfilled: !failed && paymentStatus !== 'unpaid',
      paymentStatus: failed ? 'failed' : paymentStatus,
      mode: typeof object.mode === 'string' ? object.mode : null,
      amountTotal: typeof object.amount_total === 'number' ? object.amount_total : null,
      currency: typeof object.currency === 'string' ? object.currency : null,
      productId: product?.id ?? null,
      email: emailFrom(object),
      customerId: typeof object.customer === 'string' ? object.customer : null,
      subscriptionId: typeof object.subscription === 'string' ? object.subscription : null,
      shipping: shippingBits(object),
    };
    return sessionId ? { key: `order:${sessionId}`, record } : { record };
  }
  if (eventType === 'invoice.paid' || eventType === 'invoice.payment_failed') {
    const invoiceId = typeof object.id === 'string' ? object.id : '';
    const reason = typeof object.billing_reason === 'string' ? object.billing_reason : '';
    const record = {
      kind: 'invoice',
      eventType,
      fulfilled: eventType === 'invoice.paid' && reason !== 'subscription_create',
      invoiceId,
      subscriptionId: typeof object.subscription === 'string' ? object.subscription : null,
      amountPaid: typeof object.amount_paid === 'number' ? object.amount_paid : null,
      currency: typeof object.currency === 'string' ? object.currency : null,
      billingReason: typeof object.billing_reason === 'string' ? object.billing_reason : null,
      email: emailFrom(object),
      status: typeof object.status === 'string' ? object.status : null,
    };
    return invoiceId ? { key: `invoice:${invoiceId}`, record } : { record };
  }
  if (eventType.startsWith('customer.subscription.')) {
    const subscriptionId = typeof object.id === 'string' ? object.id : '';
    const record = {
      kind: 'subscription',
      eventType,
      fulfilled: false,
      subscriptionId,
      status: typeof object.status === 'string' ? object.status : null,
      cancelAtPeriodEnd: object.cancel_at_period_end === true,
      customerId: typeof object.customer === 'string' ? object.customer : null,
    };
    return subscriptionId ? { key: `subscription:${subscriptionId}`, record } : { record };
  }
  if (
    eventType === 'charge.dispute.created' ||
    eventType === 'charge.refunded' ||
    eventType === 'radar.early_fraud_warning.created'
  ) {
    const record = {
      kind: 'risk',
      eventType,
      fulfilled: false,
      objectId: typeof object.id === 'string' ? object.id : null,
      chargeId: typeof object.charge === 'string' ? object.charge : typeof object.id === 'string' ? object.id : null,
      amount: typeof object.amount === 'number' ? object.amount : typeof object.amount_refunded === 'number' ? object.amount_refunded : null,
      reason: typeof object.reason === 'string' ? object.reason : typeof object.fraud_type === 'string' ? object.fraud_type : null,
      status: typeof object.status === 'string' ? object.status : null,
    };
    return { record };
  }
  return { record: { kind: 'other', eventType, fulfilled: false } };
}

function emailFrom(object: Record<string, unknown>): string | null {
  if (typeof object.customer_email === 'string') return object.customer_email;
  const details = object.customer_details;
  if (details && typeof details === 'object' && 'email' in details && typeof details.email === 'string') return details.email;
  return null;
}

function shippingBits(object: Record<string, unknown>): Record<string, string | null> | null {
  const collected = object.collected_information;
  const sources = [
    object.shipping_details,
    object.shipping,
    collected && typeof collected === 'object' && 'shipping_details' in collected ? collected.shipping_details : null,
  ];
  for (const source of sources) {
    if (!source || typeof source !== 'object') continue;
    const address = 'address' in source ? source.address : null;
    const name = 'name' in source && typeof source.name === 'string' ? source.name : null;
    if (!address || typeof address !== 'object') continue;
    const city = stringField(address, 'city');
    const state = stringField(address, 'state');
    const postalCode = stringField(address, 'postal_code');
    const country = stringField(address, 'country');
    if (!city && !state && !postalCode && !country && !name) continue;
    return { name, city, state, postalCode, country };
  }
  return null;
}

function paymentShipping(object: Record<string, unknown>): Record<string, string | null> | null {
  const shipping = object.shipping;
  if (!shipping || typeof shipping !== 'object') return shippingBits(object);
  const address = 'address' in shipping ? shipping.address : null;
  if (!address || typeof address !== 'object') return shippingBits(object);
  return {
    name: 'name' in shipping && typeof shipping.name === 'string' ? shipping.name : null,
    line1: stringField(address, 'line1'),
    line2: stringField(address, 'line2'),
    city: stringField(address, 'city'),
    state: stringField(address, 'state'),
    postalCode: stringField(address, 'postal_code'),
    country: stringField(address, 'country'),
  };
}

function stringField(source: object, key: string): string | null {
  const value = (source as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : null;
}

export async function handleApi(request: Request, env: NorthstarEnv): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/+$/, '') || '/';
  try {
    if (path === '/api/config') return await handleConfig(request, env);
    if (path === '/api/shipping') return await handleShippingCheck(request);
    if (path === '/api/checkout/prepare') return await handlePrepare(request, env);
    if (path === '/api/payment-status') return await handlePaymentStatus(request, env);
    if (path === '/api/subscribe') return await handleSubscribe(request, env);
    if (path === '/api/contact') return await handleContact(request, env);
    if (path === '/api/session') return await handleSession(request, env);
    if (path === '/api/portal') return await handlePortal(request, env);
    if (path === '/api/webhook') return await handleWebhook(request, env);
    return json({ ok: false, code: 'not_found', message: 'Not found.' }, 404);
  } catch (error) {
    console.error('api_error', path, error instanceof Error ? error.name : 'error');
    return json(
      {
        ok: false,
        code: 'error',
        message: `Something went wrong. Try again, or email ${site.email}.`,
      },
      500,
    );
  }
}

export type { KvLike };
