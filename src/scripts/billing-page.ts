import { loadStripe } from '@stripe/stripe-js/pure';
import type { Stripe, StripeCardElement } from '@stripe/stripe-js';
import { getProduct } from '../config/products';

type Plan = { id: string; productId?: string; status: string; cancelAtPeriodEnd: boolean; periodEnd: number | null };
type Payload = { message?: string; email?: string; plans?: Plan[]; publishableKey?: string; clientSecret?: string };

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
  const title = root.querySelector<HTMLElement>('[data-billing-title]')!;
  const lede = root.querySelector<HTMLElement>('[data-billing-lede]')!;
  const login = root.querySelector<HTMLFormElement>('[data-billing-login]')!;
  const forgot = root.querySelector<HTMLFormElement>('[data-billing-forgot]')!;
  const reset = root.querySelector<HTMLFormElement>('[data-billing-reset]')!;
  const forgotLink = root.querySelector<HTMLElement>('[data-forgot-link]')!;
  const account = root.querySelector<HTMLElement>('[data-billing-account]')!;
  const plans = root.querySelector<HTMLElement>('[data-billing-plans]')!;
  const emailLine = root.querySelector<HTMLElement>('[data-billing-email]')!;
  const msg = root.querySelector<HTMLElement>('[data-billing-note]')!;
  const cardForm = root.querySelector<HTMLFormElement>('[data-billing-card]')!;
  const mount = root.querySelector<HTMLElement>('[data-card-input]')!;
  const logout = root.querySelector<HTMLButtonElement>('[data-billing-logout]')!;
  let stripe: Stripe | null = null;
  let card: StripeCardElement | null = null;
  let selected: { id: string; clientSecret: string } | null = null;
  let publicKey = '';
  let resetToken = new URLSearchParams(location.hash.slice(1)).get('reset') || '';

  function closeCard() {
    card?.destroy();
    card = null;
    selected = null;
    cardForm.hidden = true;
  }
  function tell(text: string) { msg.textContent = text; }
  function showSignedOut(mode: 'login' | 'forgot' | 'reset' = 'login') {
    title.textContent = 'Sign in to manage your subscription';
    lede.textContent = 'Use the email and password from checkout. Update a card or stop renewals here. To skip a month, email hello@northstarcrate.com before the next billing date.';
    account.hidden = true;
    login.hidden = mode !== 'login';
    forgot.hidden = mode !== 'forgot';
    reset.hidden = mode !== 'reset';
    forgotLink.hidden = mode !== 'login';
  }
  function button(label: string, work: (button: HTMLButtonElement) => void) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'btn';
    element.textContent = label;
    element.addEventListener('click', () => work(element));
    return element;
  }
  async function busy(target: HTMLButtonElement, job: () => Promise<void>) {
    if (target.disabled) return;
    target.disabled = true;
    try { await job(); }
    catch { tell('We couldn’t reach your account. Please try again.'); }
    finally { target.disabled = false; }
  }
  async function refresh(message = '') {
    const { response, payload } = await billingApi('account');
    if (response.status === 401) {
      showSignedOut(resetToken ? 'reset' : 'login');
      if (message) tell(message);
      return;
    }
    if (!response.ok) {
      tell(payload.message || 'Your account could not be loaded.');
      return;
    }
    publicKey = payload.publishableKey || '';
    emailLine.textContent = payload.email ? `Signed in as ${payload.email}.` : '';
    plans.replaceChildren();
    if (!payload.plans?.length) plans.textContent = 'No subscriptions are listed for this account yet.';
    for (const plan of payload.plans || []) {
      const section = document.createElement('article');
      section.className = 'billing-plan';
      const label = document.createElement('h3');
      label.textContent = getProduct(plan.productId || '')?.name || 'Subscription';
      const details = document.createElement('p');
      const date = plan.periodEnd ? new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(plan.periodEnd * 1000)) : '';
      const status = ({ active: 'Active', trialing: 'Trial', past_due: 'Payment past due', canceled: 'Canceled', incomplete: 'Incomplete' } as Record<string, string>)[plan.status] || 'Unavailable';
      details.textContent = plan.cancelAtPeriodEnd ? (date ? `Ends ${date}. No further renewal is scheduled.` : 'Set to end after this billing period.') : status + (date && plan.status === 'active' ? ` · Next renewal ${date}` : '');
      section.append(label, details);
      if (['active', 'trialing', 'past_due'].includes(plan.status)) {
        section.append(button('Update card', (target) => void busy(target, async () => {
          closeCard();
          if (!publicKey) { tell('Card updates aren’t available right now.'); return; }
          const started = await billingApi('card-start', { subscriptionId: plan.id });
          if (!started.response.ok || !started.payload.clientSecret) { tell(started.payload.message || 'Card update unavailable.'); return; }
          stripe ??= await loadStripe(publicKey);
          if (!stripe) { tell('Card entry did not load.'); return; }
          selected = { id: plan.id, clientSecret: started.payload.clientSecret };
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
          cancel.classList.add('btn-ghost');
          const confirmation = document.createElement('div');
          confirmation.hidden = true;
          const prompt = document.createElement('p');
          prompt.textContent = 'Your subscription will end after this billing period. This does not refund a payment already made.';
          const confirmButton = button('Confirm cancellation', (target) => void busy(target, async () => {
            const canceled = await billingApi('cancel', { subscriptionId: plan.id });
            if (!canceled.response.ok) { tell(canceled.payload.message || 'Cancellation failed.'); return; }
            closeCard();
            await refresh('Your subscription will not renew.');
          }));
          const keep = button('Keep subscription', () => { confirmation.hidden = true; cancel.focus(); });
          keep.classList.add('btn-ghost');
          confirmation.append(prompt, confirmButton, keep);
          section.append(cancel, confirmation);
        }
      }
      plans.append(section);
    }
    title.textContent = 'Your account';
    lede.textContent = 'Update a card or stop renewals here. To skip a month, email hello@northstarcrate.com before the next billing date.';
    account.hidden = false;
    login.hidden = true;
    forgot.hidden = true;
    reset.hidden = true;
    forgotLink.hidden = true;
    tell(message);
  }

  login.addEventListener('submit', (event) => {
    event.preventDefault();
    const submit = login.querySelector<HTMLButtonElement>('button[type=submit]')!;
    void busy(submit, async () => {
      const data = new FormData(login);
      const { response, payload } = await billingApi('login', {
        email: String(data.get('email') || ''),
        password: String(data.get('password') || ''),
      });
      if (!response.ok) { tell(payload.message || 'Sign-in failed.'); return; }
      login.reset();
      await refresh('Signed in.');
    });
  });
  forgot.addEventListener('submit', (event) => {
    event.preventDefault();
    const submit = forgot.querySelector<HTMLButtonElement>('button[type=submit]')!;
    void busy(submit, async () => {
      const { payload } = await billingApi('forgot', { email: String(new FormData(forgot).get('email') || '') });
      tell(payload.message || 'Please try again.');
    });
  });
  reset.addEventListener('submit', (event) => {
    event.preventDefault();
    const submit = reset.querySelector<HTMLButtonElement>('button[type=submit]')!;
    void busy(submit, async () => {
      const data = new FormData(reset);
      const { response, payload } = await billingApi('reset', {
        token: resetToken,
        password: String(data.get('password') || ''),
        confirm: String(data.get('confirm') || ''),
      });
      if (!response.ok) { tell(payload.message || 'Could not save that password.'); return; }
      resetToken = '';
      reset.reset();
      await refresh('Password saved.');
    });
  });
  root.querySelector('[data-show-forgot]')?.addEventListener('click', () => { showSignedOut('forgot'); tell(''); });
  root.querySelector('[data-show-login]')?.addEventListener('click', () => { showSignedOut('login'); tell(''); });
  logout.addEventListener('click', () => void busy(logout, async () => {
    const { response } = await billingApi('logout', {});
    if (!response.ok) { tell('Could not sign out. Try again.'); return; }
    closeCard();
    plans.replaceChildren();
    showSignedOut('login');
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
      const saved = await billingApi('card-save', { subscriptionId: sub.id, setupIntentId: setupIntent.id });
      if (saved.response.ok) closeCard();
      tell(saved.payload.message || 'Could not save the card.');
    });
  });
  if (resetToken) {
    history.replaceState(history.state, '', location.pathname);
    showSignedOut('reset');
    tell('Choose a password for this account.');
  } else void refresh().catch(() => tell('Your account could not be loaded.'));
}
document.addEventListener('astro:page-load', start);
start();
