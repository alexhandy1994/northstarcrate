import '../billing.css';
import { loadStripe } from '@stripe/stripe-js/pure';
import type { Stripe, StripeCardElement } from '@stripe/stripe-js';

type Plan = { id: string; status: string; cancelAtPeriodEnd: boolean; periodEnd: number | null };
type Payload = { message?: string; plans?: Plan[]; publishableKey?: string; clientSecret?: string };

async function billingApi(action: string, data?: Record<string, string>) {
  const response = await fetch('/api/billing/' + action, {
    method: data ? 'POST' : 'GET',
    headers: { accept: 'application/json', ...(data ? { 'content-type': 'application/json' } : {}) },
    body: data ? JSON.stringify(data) : undefined,
    referrerPolicy: 'origin',
    credentials: 'same-origin',
    cache: 'no-store',
  });
  return { response, payload: await response.json() as Payload };
}

function start() {
  const root = document.querySelector<HTMLElement>('[data-billing]');
  if (!root || root.dataset.bound) return;
  root.dataset.bound = 'true';
  const login = root.querySelector<HTMLFormElement>('[data-billing-login]')!;
  const verify = root.querySelector<HTMLButtonElement>('[data-billing-verify]')!;
  const account = root.querySelector<HTMLElement>('[data-billing-account]')!;
  const plans = root.querySelector<HTMLElement>('[data-billing-plans]')!;
  const msg = root.querySelector<HTMLElement>('[data-billing-note]')!;
  const cardForm = root.querySelector<HTMLFormElement>('[data-billing-card]')!;
  const mount = root.querySelector<HTMLElement>('[data-card-input]')!;
  const logout = root.querySelector<HTMLButtonElement>('[data-billing-logout]')!;
  let stripe: Stripe | null = null;
  let card: StripeCardElement | null = null;
  let selected: { id: string; clientSecret: string } | null = null;
  let publicKey = '';
  let link = new URLSearchParams(location.hash.slice(1)).get('verify') || '';

  function closeCard() {
    card?.destroy();
    card = null;
    selected = null;
    cardForm.hidden = true;
  }
  function tell(text: string) { msg.textContent = text; }
  function button(label: string, work: (button: HTMLButtonElement) => void) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.addEventListener('click', () => work(element));
    return element;
  }
  async function busy(button: HTMLButtonElement, job: () => Promise<void>) {
    if (button.disabled) return;
    button.disabled = true;
    try { await job(); }
    catch { tell('We couldn’t reach billing. Please try again.'); }
    finally { button.disabled = false; }
  }
  async function refresh(message = '') {
    const { response, payload } = await billingApi('account');
    if (response.status === 401) {
      account.hidden = true;
      login.hidden = false;
      if (message) tell(message);
      return;
    }
    if (!response.ok) {
      tell(payload.message || 'Billing could not be loaded.');
      return;
    }
    publicKey = payload.publishableKey || '';
    plans.replaceChildren();
    if (!payload.plans?.length) plans.textContent = 'No subscriptions are listed for this email.';
    for (const plan of payload.plans || []) {
      const section = document.createElement('article');
      const label = document.createElement('h3');
      label.textContent = 'Monthly Box';
      const details = document.createElement('p');
      const date = plan.periodEnd ? new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(plan.periodEnd * 1000)) : '';
      const status = ({ active: 'Active', trialing: 'Trial', past_due: 'Payment past due', canceled: 'Canceled', incomplete: 'Incomplete' } as Record<string,string>)[plan.status] || 'Unavailable';
      details.textContent = plan.cancelAtPeriodEnd ? (date ? `Ends ${date}. No further renewal is scheduled.` : 'Set to end after this billing period.') : status + (date && plan.status === 'active' ? ` · Next renewal ${date}` : '');
      section.append(label, details);
      if (['active','trialing','past_due'].includes(plan.status)) {
        section.append(button('Update card', (target) => void busy(target, async () => {
          closeCard();
          if (!publicKey) { tell('Card updates aren’t available right now.'); return; }
          const { response, payload } = await billingApi('card-start', { subscriptionId: plan.id });
          if (!response.ok || !payload.clientSecret) { tell(payload.message || 'Card update unavailable.'); return; }
          stripe ??= await loadStripe(publicKey);
          if (!stripe) { tell('Card entry did not load.'); return; }
          selected = { id: plan.id, clientSecret: payload.clientSecret };
          cardForm.hidden = false;
          card = stripe.elements().create('card');
          card.mount(mount);
          card.focus();
        })));
        if (!plan.cancelAtPeriodEnd) {
          const cancel = button('Cancel future renewals', () => {
            confirmation.hidden = false;
            confirmButton.focus();
          });
          const confirmation = document.createElement('div');
          confirmation.hidden = true;
          const prompt = document.createElement('p');
          prompt.textContent = 'Your subscription will end after this billing period. This does not refund a payment already made.';
          const confirmButton = button('Confirm cancellation', (target) => void busy(target, async () => {
            const { response, payload } = await billingApi('cancel', { subscriptionId: plan.id });
            if (!response.ok) { tell(payload.message || 'Cancellation failed.'); return; }
            closeCard();
            await refresh('Your subscription will not renew.');
          }));
          confirmation.append(prompt, confirmButton, button('Keep subscription', () => { confirmation.hidden = true; cancel.focus(); }));
          section.append(' ', cancel, confirmation);
        }
      }
      plans.append(section);
    }
    account.hidden = false;
    login.hidden = true;
    tell(message);
  }
  login.addEventListener('submit', (event) => {
    event.preventDefault();
    const submit = login.querySelector<HTMLButtonElement>('button[type=submit]')!;
    const label = submit.textContent;
    submit.textContent = 'Sending…';
    void busy(submit, async () => {
      try {
        const email = String(new FormData(login).get('email') || '');
        const { payload } = await billingApi('request-link', { email });
        tell(payload.message || 'Please try again.');
      } finally {
        submit.textContent = label;
      }
    });
  });
  verify.addEventListener('click', () => void busy(verify, async () => {
    const { response, payload } = await billingApi('verify', { token: link });
    link = '';
    verify.hidden = true;
    if (!response.ok) { login.hidden = false; tell(payload.message || 'Sign-in failed.'); return; }
    await refresh('Signed in.');
  }));
  logout.addEventListener('click', () => void busy(logout, async () => {
    const { response } = await billingApi('logout', {});
    if (!response.ok) { tell('Could not sign out. Try again.'); return; }
    closeCard();
    plans.replaceChildren();
    account.hidden = true;
    login.hidden = false;
    tell('Signed out.');
  }));
  root.querySelector('[data-card-close]')?.addEventListener('click', closeCard);
  cardForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const target = cardForm.querySelector<HTMLButtonElement>('button[type=submit]')!;
    void busy(target, async () => {
      if (!stripe || !card || !selected) return;
      const sub = selected;
      const { setupIntent, error } = await stripe.confirmCardSetup(sub.clientSecret, { payment_method: { card } });
      if (error || setupIntent?.status !== 'succeeded') {
        tell(error?.message || 'Card verification wasn’t completed.');
        return;
      }
      const { response, payload } = await billingApi('card-save', { subscriptionId: sub.id, setupIntentId: setupIntent.id });
      if (response.ok) closeCard();
      tell(payload.message || 'Could not save the card.');
    });
  });
  if (link) {
    history.replaceState(history.state, '', location.pathname);
    login.hidden = true;
    verify.hidden = false;
    tell('Continue to verify this email and open your account.');
  } else void refresh().catch(() => tell('Billing could not be loaded.'));
}
document.addEventListener('astro:page-load', start);
start();
