const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let docsBound = false;

function start(): void {
  document.documentElement.classList.add('js');
  bindDocumentOnce();
  setupPage();
}

function bindDocumentOnce(): void {
  if (docsBound) return;
  docsBound = true;

  document.addEventListener(
    'scroll',
    () => {
      document.querySelector('.site-header')?.classList.toggle('is-scrolled', window.scrollY > 8);
      document.querySelector('.dock')?.classList.toggle('is-shown', window.scrollY > 480);
    },
    { passive: true },
  );

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeNav();
  });

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const toggle = target.closest('[data-nav-toggle]');
    if (toggle instanceof HTMLButtonElement) {
      toggle.getAttribute('aria-expanded') === 'true' ? closeNav() : openNav();
      return;
    }
    if (target.closest('#site-nav a')) closeNav();
    const copy = target.closest('[data-copy-email]');
    if (copy instanceof HTMLButtonElement) void copyEmail(copy);
    const portal = target.closest('[data-portal]');
    if (portal instanceof HTMLButtonElement) {
      event.preventDefault();
      void openPortal(portal);
    }
  });

  document.addEventListener(
    'submit',
    (event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || form.dataset.enhance !== 'true') return;
      event.preventDefault();
      event.stopPropagation();
      void submitForm(form);
    },
    true,
  );
}

function setupPage(): void {
  document.querySelector('.site-header')?.classList.toggle('is-scrolled', window.scrollY > 8);
  document.querySelector('.dock')?.classList.toggle('is-shown', window.scrollY > 480);
  setupReveal();
  setupMarquee();
  void setupSuccess();
}

function setupReveal(): void {
  const nodes = document.querySelectorAll<HTMLElement>('.reveal:not([data-revealed])');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    nodes.forEach((node) => node.classList.add('is-in'));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.14, rootMargin: '0px 0px -8% 0px' },
  );
  nodes.forEach((node) => {
    node.dataset.revealed = '1';
    observer.observe(node);
  });
}

function setupMarquee(): void {
  const button = document.querySelector<HTMLButtonElement>('[data-marquee-toggle]');
  const track = document.querySelector<HTMLElement>('.marquee-track');
  if (!button || !track || button.dataset.bound === '1') return;
  button.dataset.bound = '1';
  if (reduceMotion) return;
  button.addEventListener('click', () => {
    const paused = track.classList.toggle('is-paused');
    button.setAttribute('aria-pressed', paused ? 'true' : 'false');
    button.textContent = paused ? 'Play scrolling names' : 'Pause scrolling names';
  });
}

function openNav(): void {
  const button = document.querySelector<HTMLButtonElement>('[data-nav-toggle]');
  const panel = document.getElementById('site-nav');
  if (!button || !panel) return;
  button.setAttribute('aria-expanded', 'true');
  document.querySelector('.site-header')?.classList.add('is-open');
  document.body.classList.add('nav-open');
  panel.querySelector('a')?.focus();
}

function closeNav(): void {
  const button = document.querySelector<HTMLButtonElement>('[data-nav-toggle]');
  const header = document.querySelector('.site-header');
  if (!button || !header?.classList.contains('is-open')) return;
  button.setAttribute('aria-expanded', 'false');
  header.classList.remove('is-open');
  document.body.classList.remove('nav-open');
}

async function copyEmail(button: HTMLButtonElement): Promise<void> {
  const email = button.dataset.copyEmail || '';
  const original = button.dataset.label || 'Copy email';
  try {
    await navigator.clipboard.writeText(email);
    button.textContent = 'Copied';
  } catch {
    button.textContent = email;
  }
  window.setTimeout(() => {
    button.textContent = original;
  }, 1800);
}

async function submitForm(form: HTMLFormElement): Promise<void> {
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const note = form.querySelector<HTMLElement>('[data-form-note]');
  const label = button?.querySelector('span');
  const original = label?.textContent || '';
  if (button) {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
  }
  if (label) label.textContent = form.dataset.pending || 'One moment…';
  try {
    const payload: Record<string, string> = {};
    for (const [key, value] of new FormData(form).entries()) {
      if (typeof value === 'string') payload[key] = value;
    }
    const response = await fetch(form.action, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'x-idempotency-key': crypto.randomUUID(),
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await response.json().catch(() => ({}))) as { url?: string; message?: string; ok?: boolean };
    if (typeof data.url === 'string' && isStripeUrl(data.url)) {
      window.location.assign(data.url);
      return;
    }
    showNote(note, data.message || 'Something went wrong. Email hello@northstarcrate.com.', !response.ok || data.ok === false);
  } catch {
    showNote(note, 'We couldn’t reach the server. Check your connection, or email hello@northstarcrate.com.', true);
  } finally {
    if (button) {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
    if (label) label.textContent = original;
  }
}

function showNote(note: HTMLElement | null, message: string, isError: boolean): void {
  if (!note) return;
  note.textContent = message;
  note.classList.toggle('is-error', isError);
}

function isStripeUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'checkout.stripe.com' || url.hostname === 'billing.stripe.com');
  } catch {
    return false;
  }
}

async function setupSuccess(): Promise<void> {
  const root = document.querySelector<HTMLElement>('[data-success]');
  if (!root || root.dataset.bound === '1') return;
  root.dataset.bound = '1';
  const status = root.querySelector<HTMLElement>('[data-success-status]');
  const portal = root.querySelector<HTMLButtonElement>('[data-portal]');
  const params = new URLSearchParams(location.search);
  if (!status) return;
  if (params.get('demo') === '1') {
    status.textContent =
      'This is a preview. No payment was started, and no card was charged. Add Stripe keys when you want to take a real preorder. First crates ship in January 2027.';
    return;
  }
  const paymentIntentId = params.get('payment_intent') || '';
  const sessionId = params.get('session_id') || '';
  const statusUrl = /^pi_[A-Za-z0-9_]+$/.test(paymentIntentId)
    ? `/api/payment-status?payment_intent=${encodeURIComponent(paymentIntentId)}`
    : /^cs_[A-Za-z0-9_]+$/.test(sessionId)
      ? `/api/session?session_id=${encodeURIComponent(sessionId)}`
      : '';
  if (!statusUrl) return;
  if (portal) portal.dataset.paymentIntentId = paymentIntentId;
  try {
    const response = await fetch(statusUrl, {
      headers: { accept: 'application/json' },
    });
    const data = (await response.json()) as {
      configured?: boolean;
      message?: string;
      paymentStatus?: string;
      productName?: string | null;
      canManageBilling?: boolean;
    };
    if (data.configured === false) {
      status.textContent = data.message || status.textContent;
      return;
    }
    if (data.paymentStatus === 'paid' || data.paymentStatus === 'succeeded' || data.paymentStatus === 'no_payment_required') {
      const name = data.productName ? ` for the ${data.productName}` : '';
      status.textContent = `Payment received${name}. A Stripe receipt is on its way. The first crate ships in January 2027.`;
      if (portal && data.canManageBilling) portal.hidden = false;
      return;
    }
    if (data.paymentStatus === 'unpaid') {
      status.textContent =
        'Stripe still shows this payment as unfinished. You’ll get an email when it completes. We don’t ship a crate until payment succeeds.';
    }
  } catch {
    // The default sentence on the page stays.
  }
}

async function openPortal(button: HTMLButtonElement): Promise<void> {
  const params = new URLSearchParams(location.search);
  const status = document.querySelector('[data-success-status]');
  button.disabled = true;
  try {
    const response = await fetch('/api/portal', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sessionId: params.get('session_id') || '',
        paymentIntentId: params.get('payment_intent') || button.dataset.paymentIntentId || '',
      }),
    });
    const data = (await response.json()) as { url?: string; message?: string };
    if (typeof data.url === 'string' && isStripeUrl(data.url)) {
      window.location.assign(data.url);
      return;
    }
    if (status) status.textContent = data.message || 'The billing portal isn’t available yet. Email hello@northstarcrate.com.';
  } catch {
    if (status) status.textContent = 'We couldn’t open billing. Email hello@northstarcrate.com.';
  } finally {
    button.disabled = false;
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
document.addEventListener('astro:page-load', start);
