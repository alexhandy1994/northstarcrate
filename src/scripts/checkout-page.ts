import { loadStripe, type Stripe, type StripeAddressElement, type StripeElements, type StripePaymentElement } from '@stripe/stripe-js';
import { cadenceLabel, formatPrice, getProduct, type CatalogProduct } from '../config/products';
import { shippingError, type ShippingInput } from '../server/shipping';

type Step = 'summary' | 'contact' | 'shipping' | 'payment';
const STEPS: Step[] = ['summary', 'contact', 'shipping', 'payment'];

interface AddressFields extends ShippingInput {
  name?: string;
}

let stripe: Stripe | null = null;
let elements: StripeElements | null = null;
let addressElement: StripeAddressElement | null = null;
let paymentElement: StripePaymentElement | null = null;
let configured = false;
let accounts = false;
let publishableKey = '';
let product: CatalogProduct | null = null;
let useManualAddress = true;
let signedInEmail = '';
let addressMounted = false;
let addressReady = false;
let paymentMounted = false;
const checkoutAppearance = {
  theme: 'stripe' as const,
  variables: {
    colorPrimary: '#081c30',
    colorBackground: '#ffffff',
    colorText: '#081c30',
    colorDanger: '#9b2c2c',
    fontFamily: 'Plus Jakarta Sans, Segoe UI, sans-serif',
    borderRadius: '16px',
    spacingUnit: '4px',
  },
};

function boot(): void {
  const app = document.getElementById('checkout-app');
  if (!app || app.dataset.bound === '1') return;
  app.dataset.bound = '1';
  const params = new URLSearchParams(location.search);
  product = getProduct(params.get('product') || '') ?? null;
  const missing = document.getElementById('checkout-missing');
  if (!product) {
    if (missing) missing.hidden = false;
    return;
  }
  app.hidden = false;
  paintSummary(product);
  restoreContact();
  void loadConfig();
  app.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const next = target.closest('[data-next]');
    if (next instanceof HTMLButtonElement) {
      event.preventDefault();
      showStep(next.dataset.next as Step);
    }
    if (target.closest('#pay-button')) {
      event.preventDefault();
      void pay();
    }
  });
  app.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    event.preventDefault();
    const panel = form.dataset.panel;
    if (panel === 'contact') void continueContact();
    if (panel === 'shipping') void continueShipping();
  });
  document.getElementById('same-name')?.addEventListener('change', () => applyRecipientName());
  showStep('summary');
}

function paintSummary(item: CatalogProduct): void {
  const title = document.getElementById('checkout-title');
  if (title) title.textContent = item.name;
  const copy = document.getElementById('summary-copy');
  if (copy) copy.textContent = item.summary;
  const list = document.getElementById('summary-points');
  if (list) {
    list.replaceChildren(
      ...[...item.contents, ...item.highlights].map((highlight) => {
        const li = document.createElement('li');
        li.textContent = highlight;
        return li;
      }),
    );
  }
  const name = document.getElementById('aside-name');
  const price = document.getElementById('aside-price');
  const cadence = document.getElementById('aside-cadence');
  if (name) name.textContent = item.name;
  if (price) price.textContent = formatPrice(item.amountCents);
  if (cadence) cadence.textContent = `${cadenceLabel(item)} · shipping included`;
  const pay = document.querySelector('#pay-button span');
  if (pay) pay.textContent = item.billing === 'subscription' ? `Subscribe & pay ${formatPrice(item.amountCents)} today` : `Pay ${formatPrice(item.amountCents)}`;
  const due = document.getElementById('due-today');
  if (due) due.textContent = formatPrice(item.amountCents);
}

async function loadConfig(): Promise<void> {
  try {
    const response = await fetch('/api/config', { headers: { accept: 'application/json' } });
    const data = (await response.json()) as { configured?: boolean; publishableKey?: string | null; accounts?: boolean };
    configured = Boolean(data.configured && data.publishableKey);
    accounts = Boolean(data.accounts);
    publishableKey = data.publishableKey || '';
  } catch {
    configured = false;
  }
  if (configured && product) await mountElements(product);
  else {
    useManualAddress = true;
    const status = document.getElementById('address-status');
    if (status) status.hidden = true;
  }
  await loadAccount();
}

async function mountElements(item: CatalogProduct): Promise<void> {
  stripe = await loadStripe(publishableKey);
  if (!stripe) {
    configured = false;
    useManualAddress = true;
    const status = document.getElementById('address-status');
    if (status) status.hidden = true;
    return;
  }
  elements = stripe.elements({
    mode: item.billing === 'subscription' ? 'subscription' : 'payment',
    amount: item.amountCents,
    currency: 'usd',
    appearance: checkoutAppearance,
  });
  paymentElement = elements.create('payment', { layout: 'tabs' });
  useManualAddress = false;
  setManualAddressEnabled(false);
  const current = document.querySelector<HTMLElement>('[data-panel]:not([hidden])')?.dataset.panel;
  if (current === 'shipping' || current === 'payment') mountVisibleElements(current);
}

function recipientName(): string {
  const sameName = document.getElementById('same-name');
  const useContactName = !(sameName instanceof HTMLInputElement) || sameName.checked;
  if (useContactName) return contactValues().name;
  return valueOf('recipient-name');
}

function setManualAddressEnabled(enabled: boolean): void {
  const manual = document.getElementById('manual-address');
  if (manual) manual.hidden = !enabled;
  document.querySelectorAll('#manual-address input, #manual-address select').forEach((field) => {
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) return;
    field.disabled = !enabled;
    field.required = enabled && field.id !== 'line2' && field.id !== 'recipient-name';
  });
}

function applyRecipientName(): void {
  const manualName = document.getElementById('recipient-name');
  if (manualName instanceof HTMLInputElement && !manualName.disabled) {
    const sameName = document.getElementById('same-name');
    const useContactName = !(sameName instanceof HTMLInputElement) || sameName.checked;
    if (useContactName) manualName.value = contactValues().name;
  }
  if (!addressElement || !addressMounted || !addressReady) return;
  addressElement.update({
    defaultValues: { name: recipientName(), address: { country: 'US' } },
  });
}

function fallbackIfAddressClipped(): void {
  if (useManualAddress || !addressMounted) return;
  const host = document.getElementById('address-element');
  const iframe = document.querySelector('#address-element iframe');
  if (iframe instanceof HTMLIFrameElement && iframe.getBoundingClientRect().height >= 220) {
    host?.classList.remove('is-pending');
    return;
  }
  host?.classList.remove('is-pending');
  useManualAddress = true;
  addressElement?.unmount();
  addressMounted = false;
  addressReady = false;
  if (host) host.hidden = true;
  const status = document.getElementById('address-status');
  if (status) status.hidden = true;
  setManualAddressEnabled(true);
  applyRecipientName();
}

function ensureAddressElement(): void {
  if (!stripe || addressElement || useManualAddress) return;
  // Keep shipping in a separate Elements group: the server validates and sets it
  // on the PaymentIntent, so confirmation must not try to overwrite it.
  // Create it only after the shipping panel is visible so Stripe can size the form.
  const addressElements = stripe.elements({ appearance: checkoutAppearance });
  addressElement = addressElements.create('address', {
    mode: 'shipping',
    allowedCountries: ['US'],
    defaultValues: { name: recipientName(), address: { country: 'US' } },
  });
  addressElement.on('ready', () => {
    addressReady = true;
    const status = document.getElementById('address-status');
    if (status) status.hidden = true;
    window.setTimeout(fallbackIfAddressClipped, 800);
  });
}

function mountVisibleElements(step: Step): void {
  if (step === 'shipping' && !useManualAddress) {
    ensureAddressElement();
    if (addressElement && !addressMounted) {
      const host = document.getElementById('address-element');
      if (host) {
        host.hidden = false;
        host.classList.add('is-pending');
      }
      addressElement.mount('#address-element');
      addressMounted = true;
    }
  }
  if (step === 'payment' && paymentElement && !paymentMounted) {
    paymentElement.mount('#payment-element');
    paymentMounted = true;
  }
}

function showStep(step: Step): void {
  if (!STEPS.includes(step)) return;
  document.querySelectorAll<HTMLElement>('[data-panel]').forEach((panel) => {
    panel.hidden = panel.dataset.panel !== step;
  });
  mountVisibleElements(step);
  document.querySelectorAll<HTMLElement>('[data-step-tab]').forEach((tab) => {
    const on = tab.dataset.stepTab === step;
    tab.classList.toggle('is-current', on);
    tab.setAttribute('aria-current', on ? 'step' : 'false');
  });
  const heading = document.querySelector<HTMLElement>(`[data-panel="${step}"] h2`);
  requestAnimationFrame(() => {
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
  });
  if (step === 'payment') preparePaymentCopy();
}

function preparePaymentCopy(): void {
  const demo = document.getElementById('payment-demo');
  const intro = document.getElementById('payment-intro');
  const pay = document.querySelector('#pay-button span');
  if (demo) demo.hidden = configured;
  if (intro) intro.hidden = !configured;
  if (!configured && pay && product) pay.textContent = 'Finish preview';
}

function note(step: Step, message: string, isError = true): void {
  const el = document.querySelector<HTMLElement>(`[data-step-note="${step}"]`);
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('is-error', isError && message.length > 0);
  if (message && isError) {
    el.tabIndex = -1;
    el.focus();
  }
}

function contactValues(): { name: string; email: string; phone: string; password: string; confirm: string } {
  return {
    name: valueOf('buyer-name'),
    email: valueOf('buyer-email'),
    phone: valueOf('buyer-phone'),
    password: valueOf('buyer-password'),
    confirm: valueOf('buyer-password-confirm'),
  };
}

function restoreContact(): void {
  try {
    const saved = JSON.parse(sessionStorage.getItem('northstar-contact') || '') as { name?: string; email?: string; phone?: string };
    const nameField = document.getElementById('buyer-name');
    const emailField = document.getElementById('buyer-email');
    const phoneField = document.getElementById('buyer-phone');
    if (nameField instanceof HTMLInputElement && saved.name && !nameField.value) nameField.value = saved.name;
    if (emailField instanceof HTMLInputElement && saved.email && !emailField.value) emailField.value = saved.email;
    if (phoneField instanceof HTMLInputElement && saved.phone && !phoneField.value) phoneField.value = saved.phone;
  } catch {
    /* A missing draft just leaves the contact fields empty. */
  }
}

function rememberContact(): void {
  const contact = contactValues();
  sessionStorage.setItem('northstar-contact', JSON.stringify({ name: contact.name, email: contact.email, phone: contact.phone }));
}

function paintAccount(email: string, name: string): void {
  signedInEmail = email;
  const banner = document.getElementById('checkout-signed-in');
  const fields = document.querySelector<HTMLElement>('[data-account-fields]');
  const emailField = document.getElementById('buyer-email');
  const nameField = document.getElementById('buyer-name');
  if (emailField instanceof HTMLInputElement && email) emailField.value = email;
  if (nameField instanceof HTMLInputElement && name && !nameField.value) nameField.value = name;
  if (banner) {
    banner.hidden = !email;
    banner.textContent = email ? `Signed in as ${email}. This checkout will use that account.` : '';
  }
  if (fields) fields.hidden = Boolean(email);
  syncPasswordRequired();
}

function syncPasswordRequired(): void {
  const fields = document.querySelector<HTMLElement>('[data-account-fields]');
  const needed = Boolean(accounts && fields && !fields.hidden);
  for (const id of ['buyer-password', 'buyer-password-confirm']) {
    const field = document.getElementById(id);
    if (field instanceof HTMLInputElement) field.required = needed;
  }
}

async function loadAccount(): Promise<void> {
  if (!accounts) {
    const fields = document.querySelector<HTMLElement>('[data-account-fields]');
    if (fields) fields.hidden = true;
    syncPasswordRequired();
    return;
  }
  try {
    const response = await fetch('/api/billing/session', { headers: { accept: 'application/json' }, credentials: 'same-origin', cache: 'no-store' });
    const data = (await response.json()) as { signedIn?: boolean; email?: string; name?: string };
    if (data.signedIn && data.email) paintAccount(data.email, data.name || '');
  } catch {
    /* Checkout can still create the account on the contact step. */
  }
  syncPasswordRequired();
}

function valueOf(id: string): string {
  const field = document.getElementById(id);
  return field instanceof HTMLInputElement || field instanceof HTMLSelectElement ? field.value.trim() : '';
}

async function continueContact(): Promise<void> {
  const contact = contactValues();
  const digits = contact.phone.replace(/\D/g, '');
  if (contact.name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
    note('contact', 'Add your name and a real email address.');
    return;
  }
  if (contact.phone && (digits.length < 10 || digits.length > 15)) {
    note('contact', 'Enter a phone number with 10 to 15 digits, or leave it blank.');
    return;
  }
  if (accounts && signedInEmail !== contact.email.toLowerCase()) {
    if (contact.password.length < 10) {
      note('contact', 'Create a password with at least 10 characters, or sign in with an existing account.');
      return;
    }
    if (!contact.confirm || contact.password !== contact.confirm) {
      note('contact', 'The password confirmation doesn’t match.');
      return;
    }
    const response = await fetch('/api/billing/checkout-account', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        name: contact.name,
        email: contact.email,
        password: contact.password,
        confirm: contact.confirm || contact.password,
      }),
    });
    const data = (await response.json()) as { message?: string; email?: string };
    if (!response.ok) {
      note('contact', data.message || 'Could not open that account.');
      return;
    }
    paintAccount(data.email || contact.email.toLowerCase(), contact.name);
  }
  rememberContact();
  note('contact', '');
  showStep('shipping');
  applyRecipientName();
}

async function readAddress(): Promise<AddressFields | null> {
  if (addressElement && !useManualAddress) {
    const result = await addressElement.getValue();
    if (!result.complete) {
      note('shipping', 'Finish the shipping address.');
      return null;
    }
    return {
      name: result.value.name,
      line1: result.value.address.line1 ?? '',
      line2: result.value.address.line2 ?? '',
      city: result.value.address.city ?? '',
      state: result.value.address.state ?? '',
      postalCode: result.value.address.postal_code ?? '',
      country: result.value.address.country ?? 'US',
    };
  }
  return {
    name: recipientName() || contactValues().name,
    line1: valueOf('line1'),
    line2: valueOf('line2'),
    city: valueOf('city'),
    state: valueOf('state'),
    postalCode: valueOf('postal'),
    country: 'US',
  };
}

async function continueShipping(): Promise<void> {
  const address = await readAddress();
  if (!address) return;
  const localError = shippingError(address);
  if (localError) {
    note('shipping', localError);
    return;
  }
  const response = await fetch('/api/shipping', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(address),
  });
  const data = (await response.json()) as { ok?: boolean; message?: string };
  if (!response.ok || data.ok === false) {
    note('shipping', data.message || 'That address isn’t in the lower 48.');
    return;
  }
  note('shipping', '');
  showStep('payment');
}

async function pay(): Promise<void> {
  const button = document.querySelector<HTMLButtonElement>('#pay-button');
  const label = button?.querySelector('span');
  const original = label?.textContent || 'Pay';
  if (button) button.disabled = true;
  if (!configured || !product) {
    window.location.assign(`/success?demo=1&product=${encodeURIComponent(product?.id || '')}`);
    return;
  }
  if (label) label.textContent = 'Starting payment…';
  try {
    const address = await readAddress();
    if (!address) {
      showStep('shipping');
      return;
    }
    const problem = shippingError(address);
    if (problem) {
      note('shipping', problem);
      showStep('shipping');
      return;
    }
    if (!elements || !stripe) throw new Error('Stripe is not ready');
    const { error: submitError } = await elements.submit();
    if (submitError) {
      note('payment', submitError.message || 'Check the payment details.');
      return;
    }
    const contact = contactValues();
    const response = await fetch('/api/checkout/prepare', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'x-idempotency-key': idempotencyKey(
          JSON.stringify({ productId: product.id, email: contact.email, address }),
        ),
      },
      body: JSON.stringify({
        productId: product.id,
        name: address.name || contact.name,
        email: contact.email,
        phone: contact.phone,
        ...address,
      }),
    });
    const data = (await response.json()) as { configured?: boolean; clientSecret?: string; message?: string };
    if (data.configured === false) {
      window.location.assign(`/success?demo=1&product=${encodeURIComponent(product.id)}`);
      return;
    }
    if (!data.clientSecret) {
      note('payment', data.message || 'Stripe couldn’t start this payment.');
      return;
    }
    const confirmed = await stripe.confirmPayment({
      elements,
      clientSecret: data.clientSecret,
      confirmParams: { return_url: `${location.origin}/success` },
    });
    if (confirmed.error) note('payment', confirmed.error.message || 'The payment didn’t go through.');
  } catch {
    note('payment', 'We couldn’t reach payment. Try again, or email hello@northstarcrate.com.');
  } finally {
    if (button) button.disabled = false;
    if (label) label.textContent = original;
  }
}

function idempotencyKey(payload: string): string {
  if (sessionStorage.getItem('northstar-pay-payload') === payload) {
    return sessionStorage.getItem('northstar-pay-key') || crypto.randomUUID();
  }
  const key = crypto.randomUUID();
  sessionStorage.setItem('northstar-pay-key', key);
  sessionStorage.setItem('northstar-pay-payload', payload);
  return key;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
document.addEventListener('astro:page-load', boot);
