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
  setupFeatureVideo();
  setupQuiz();
  void setupSuccess();
}

function setupQuiz(): void {
  const form = document.querySelector<HTMLFormElement>('[data-quiz]');
  if (!form || form.dataset.bound === '1') return;
  form.dataset.bound = '1';
  const steps = [...form.querySelectorAll<HTMLFieldSetElement>('[data-quiz-step]')];
  const next = form.querySelector<HTMLButtonElement>('[data-quiz-next]');
  const back = form.querySelector<HTMLButtonElement>('[data-quiz-back]');
  const result = form.querySelector<HTMLElement>('[data-quiz-result]');
  let step = 0;
  const names = ['taste', 'sip', 'size'];
  const chosen = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value || '';
  const paint = () => {
    steps.forEach((fieldset, index) => {
      fieldset.hidden = index !== step;
    });
    if (back) back.hidden = step === 0;
    if (next) {
      next.hidden = false;
      next.disabled = !chosen(names[step] || '');
      next.textContent = step === steps.length - 1 ? 'See a suggestion' : 'Next';
    }
    if (result) result.hidden = true;
  };
  form.addEventListener('change', paint);
  back?.addEventListener('click', () => {
    step = Math.max(0, step - 1);
    paint();
  });
  next?.addEventListener('click', () => {
    if (!chosen(names[step] || '')) return;
    if (step < steps.length - 1) {
      step += 1;
      paint();
      return;
    }
    const size = chosen('size');
    const plan = size === 'superior'
      ? { name: 'Superior Box', href: '/checkout?product=superior', detail: '8–10 items, $99 a month' }
      : size === 'state'
        ? { name: 'The State Box', href: '/checkout?product=state', detail: '6–8 items, $79 a month' }
        : { name: 'Hennepin Box', href: '/checkout?product=hennepin', detail: '4–6 items, $55 a month' };
    if (result) {
      result.hidden = false;
      result.replaceChildren();
      const copy = document.createElement('p');
      copy.textContent = `A good place to start is ${plan.name}: ${plan.detail}. The mix still rotates, and this quiz does not choose the products.`;
      const link = document.createElement('a');
      link.href = plan.href;
      link.textContent = `Subscribe to ${plan.name}`;
      result.append(copy, link);
    }
    if (next) next.hidden = true;
    if (back) back.hidden = true;
    steps.forEach((fieldset) => {
      fieldset.hidden = true;
    });
  });
  paint();
}

function setupFeatureVideo(): void {
  if (!reduceMotion) return;
  document.querySelectorAll<HTMLVideoElement>('[data-feature-video]').forEach((video) => {
    video.autoplay = false;
    video.pause();
  });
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
    button.textContent = paused ? 'Play scrolling logos' : 'Pause scrolling logos';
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
  const params = new URLSearchParams(location.search);
  if (!status) return;
  if (params.get('demo') === '1') {
    status.textContent = 'This is a preview. No payment was started, and no card was charged.';
    return;
  }
  const paymentIntentId = params.get('payment_intent') || '';
  const clientSecret = params.get('payment_intent_client_secret') || '';
  if (!paymentIntentId || !clientSecret) return;
  history.replaceState(history.state, '', location.pathname);
  try {
    const response = await fetch('/api/payment-status', {
      method: 'POST',
      referrerPolicy: 'origin',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ paymentIntentId, clientSecret }),
    });
    if (!response.ok) return;
    const data = (await response.json()) as { paymentStatus?: string; productName?: string | null };
    if (data.paymentStatus === 'paid' || data.paymentStatus === 'succeeded' || data.paymentStatus === 'no_payment_required') {
      const name = data.productName ? ` for the ${data.productName}` : '';
      status.textContent = `Payment received${name}. A Stripe receipt is on its way. The first crate ships in February 2027.`;
      return;
    }
    if (data.paymentStatus === 'processing' || data.paymentStatus === 'requires_payment_method') {
      status.textContent =
        'Stripe still shows this payment as unfinished. You’ll get an email when it completes. We don’t ship a crate until payment succeeds.';
    }
  } catch {
    // The default sentence on the page stays.
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
document.addEventListener('astro:page-load', start);
