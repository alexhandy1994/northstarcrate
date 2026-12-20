import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Lock,
  Mail,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { loadStripe } from '@stripe/stripe-js';
import { CardElement, Elements, useElements, useStripe } from '@stripe/react-stripe-js';
import { BOX_PLANS, LOWER_48_STATES, PlanId, SAMPLE_ASSORTMENTS } from '../data/northstarData';

interface CheckoutPageProps {
  selectedPlanId: PlanId;
  initialAssortment: string | null;
  onChangePlan: (planId: PlanId) => void;
  onBackToStorefront: () => void;
}

const PRODUCT_IDS: Record<PlanId, string> = {
  monthly: 'monthly',
  'gift-crate': 'gift',
  'prepaid-3': 'gift-3',
  'prepaid-6': 'gift-6',
};

/**
 * Optional Stripe Payment Links per plan if using hosted Stripe Checkout instead of PaymentIntent backend.
 */
const STRIPE_PAYMENT_LINKS: Record<PlanId, string> = {
  monthly: '',
  'gift-crate': '',
  'prepaid-3': '',
  'prepaid-6': '',
};

const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado',
  CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', ID: 'Idaho',
  IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky',
  LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan',
  MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska',
  NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
  NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon',
  PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota',
  TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
  WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'Washington, DC',
};

interface StatePickerProps {
  value: string;
  onChange: (code: string) => void;
}

function ModernStatePicker({ value, onChange }: StatePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filteredStates = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LOWER_48_STATES;
    return LOWER_48_STATES.filter(
      (code) =>
        code.toLowerCase().includes(q) || (STATE_NAMES[code] || '').toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-[#081c30] shadow-2xs hover:border-[#3d9be0] focus:outline-none focus:ring-2 focus:ring-[#3d9be0]/30 transition-all cursor-pointer"
      >
        <span className="flex items-center gap-2.5 truncate">
          <MapPin className="w-4 h-4 text-[#3d9be0] shrink-0" />
          <span className="font-semibold">{value}</span>
          <span className="text-slate-500 truncate">{STATE_NAMES[value]} • Free US Shipping</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute z-30 mt-2 w-full rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
          <div className="p-2.5 border-b border-slate-100 flex items-center gap-2 bg-slate-50">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Lower-48 state..."
              className="w-full bg-transparent text-sm text-[#081c30] placeholder:text-slate-400 focus:outline-none"
              autoFocus
            />
          </div>
          <div className="max-h-56 overflow-y-auto p-1.5 grid grid-cols-1 gap-0.5">
            {filteredStates.map((code) => {
              const selected = code === value;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    onChange(code);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#081c30] text-white font-semibold'
                      : 'text-[#081c30] hover:bg-[#eaf5fc]'
                  }`}
                >
                  <span>
                    <strong className="mr-2">{code}</strong>
                    <span className={selected ? 'text-slate-200' : 'text-slate-600'}>
                      {STATE_NAMES[code]}
                    </span>
                  </span>
                  {selected && <Check className="w-4 h-4 text-[#fbb018]" />}
                </button>
              );
            })}
            {filteredStates.length === 0 && (
              <p className="text-xs text-slate-500 px-3 py-4 text-center">
                Lower-48 states &amp; DC only.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface LiveStripeSectionProps {
  productId: string;
  amountDollars: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  street: string;
  city: string;
  stateCode: string;
  zip: string;
  onSuccess: (paymentId: string) => void;
  onError: (message: string) => void;
  disabled: boolean;
}

function LiveStripeCardButton({
  productId,
  amountDollars,
  customerName,
  customerEmail,
  customerPhone,
  street,
  city,
  stateCode,
  zip,
  onSuccess,
  onError,
  disabled,
}: LiveStripeSectionProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);

  const handlePayWithStripe = async () => {
    if (!stripe || !elements) return;
    const cardElement = elements.getElement(CardElement);
    if (!cardElement) return;

    setProcessing(true);
    onError('');

    try {
      const res = await fetch('/api/checkout/prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          productId,
          name: customerName,
          email: customerEmail,
          phone: customerPhone,
          line1: street,
          city,
          state: stateCode,
          postalCode: zip,
          country: 'US',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.clientSecret) {
        throw new Error(data.message || data.error || 'Could not start checkout.');
      }

      const result = await stripe.confirmCardPayment(data.clientSecret, {
        payment_method: {
          card: cardElement,
          billing_details: { name: customerName, email: customerEmail },
        },
      });

      if (result.error) {
        throw new Error(result.error.message || 'Card payment declined.');
      }
      onSuccess(result.paymentIntent?.id || 'pi_confirmed');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to process card.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs focus-within:border-[#3d9be0] focus-within:ring-2 focus-within:ring-[#3d9be0]/25 transition-all">
        <CardElement
          options={{
            style: {
              base: {
                fontSize: '15px',
                color: '#081c30',
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                '::placeholder': { color: '#94a3b8' },
              },
              invalid: { color: '#dc2626' },
            },
          }}
        />
      </div>
      <button
        type="button"
        disabled={disabled || processing || !stripe}
        onClick={handlePayWithStripe}
        className="w-full inline-flex items-center justify-center gap-2 bg-[#081c30] hover:bg-[#0f2c47] disabled:opacity-50 text-white font-bold py-4 px-6 rounded-full shadow-lg shadow-[#081c30]/15 transition-all cursor-pointer"
      >
        <Lock className="w-4 h-4 text-[#fbb018]" />
        {processing ? 'Processing via Stripe...' : `Pay $${amountDollars} with Stripe`}
      </button>
    </div>
  );
}

function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

export function CheckoutPage({
  selectedPlanId,
  initialAssortment,
  onChangePlan,
  onBackToStorefront,
}: CheckoutPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [publishableKey, setPublishableKey] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/config', { headers: { accept: 'application/json' } })
      .then((response) => response.json())
      .then((data: { publishableKey?: string | null }) => {
        if (data.publishableKey) setPublishableKey(data.publishableKey);
      })
      .catch(() => undefined);
  }, []);

  const stripePromise = useMemo(
    () => (publishableKey ? loadStripe(publishableKey) : null),
    [publishableKey],
  );
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [zip, setZip] = useState('');
  const [stateCode, setStateCode] = useState('MN');
  const [assortmentPref, setAssortmentPref] = useState(
    initialAssortment || SAMPLE_ASSORTMENTS[0].title,
  );
  const [giftNote, setGiftNote] = useState('');
  const [agreedShipWindow, setAgreedShipWindow] = useState(false);

  // Preview card inputs when VITE_STRIPE_PUBLISHABLE_KEY is not configured yet
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardError, setCardError] = useState('');
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  const activePlan = BOX_PLANS.find((p) => p.id === selectedPlanId) ?? BOX_PLANS[0];
  const paymentLink = STRIPE_PAYMENT_LINKS[activePlan.id];

  const handleFallbackCardSubmit = (e: FormEvent) => {
    e.preventDefault();
    setCardError('');

    if (!agreedShipWindow) {
      setCardError('Please confirm the February 2027 preorder ship window above.');
      return;
    }

    if (paymentLink) {
      window.open(paymentLink, '_blank', 'noopener,noreferrer');
      setConfirmedRef(`stripe_link_${Date.now().toString(36)}`);
      return;
    }

    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 13 || cardExpiry.length < 5 || cardCvc.length < 3) {
      setCardError('Enter a valid card number, MM/YY expiry, and 3- or 4-digit CVC.');
      return;
    }

    setCardError('Checkout is not configured yet. No payment was taken.');
  };

  const mailtoSubject = encodeURIComponent(
    `Northstar Crate Feb 2027 Preorder (${confirmedRef || 'Pending'}) — ${activePlan.name}`,
  );
  const mailtoBody = encodeURIComponent(
    [
      `Order Reference: ${confirmedRef || 'Pending'}`,
      `Name: ${name}`,
      `Email: ${email}`,
      `Plan: ${activePlan.name} ($${activePlan.price} — ${activePlan.cadence})`,
      `Flavor Style: ${assortmentPref}`,
      `Ship To: ${street}, ${city}, ${stateCode} ${zip}`,
      activePlan.isGift && giftNote ? `Gift Note: ${giftNote}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  );

  return (
    <div className="min-h-screen bg-[#f4f8fc] text-[#081c30] flex flex-col">
      {/* Minimal Modern Checkout Header */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#081c30] hover:text-[#3d9be0] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Storefront
          </button>

          <div className="flex items-center gap-2.5">
            <img src="/images/logo.png" alt="Northstar Crate" className="h-10 w-auto object-contain" />
            <span className="font-display font-extrabold text-base sm:text-lg hidden sm:inline">
              Northstar Crate Checkout
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#eaf5fc] border border-[#cbe7f9] px-3 py-1.5 text-xs font-semibold text-[#081c30]">
            <Lock className="w-3.5 h-3.5 text-[#3d9be0]" />
            <span>Stripe Secured</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 lg:py-14">
        {confirmedRef ? (
          <div className="max-w-xl mx-auto rounded-[2rem] bg-white border border-slate-200/80 p-8 sm:p-10 shadow-xl text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-[#eaf5fc] text-[#3d9be0] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-2">
              <span className="inline-block rounded-full bg-[#fef6e2] px-3 py-1 text-xs font-bold text-[#e09600]">
                Reference #{confirmedRef}
              </span>
              <h1 className="font-display text-3xl font-extrabold text-[#081c30]">
                Preorder Confirmed, {name || 'Friend'}!
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Your <strong>{activePlan.name}</strong> (${activePlan.price}) matched with{' '}
                <strong>{assortmentPref}</strong> is reserved for our February 2027 shipping wave.
              </p>
            </div>

            <div className="rounded-2xl bg-[#f8fbfd] border border-slate-200/80 p-5 text-left text-xs sm:text-sm space-y-2">
              <p>
                <strong>Plan:</strong> {activePlan.name} (${activePlan.price})
              </p>
              <p>
                <strong>Assortment Match:</strong> {assortmentPref}
              </p>
              <p>
                <strong>Shipping Address:</strong> {street}, {city}, {stateCode} {zip}
              </p>
              <p className="text-[#3d9be0] font-semibold flex items-center gap-1.5 pt-1">
                <ShieldCheck className="w-4 h-4" />
                February 2027 earliest ship window • Full refund guarantee
              </p>
            </div>

            {!publishableKey && (
              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl p-3">
                Stripe Elements UI is wired and ready—add your{' '}
                <code>VITE_STRIPE_PUBLISHABLE_KEY</code> and{' '}
                <code>VITE_STRIPE_PAYMENT_INTENT_URL</code> in <code>.env</code> to process live
                charges.
              </p>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <a
                href={`mailto:hello@northstarcrate.com?subject=${mailtoSubject}&body=${mailtoBody}`}
                className="inline-flex items-center gap-2 bg-[#fbb018] hover:bg-[#fcc245] text-[#081c30] font-bold px-6 py-3.5 rounded-full shadow-sm"
              >
                <Mail className="w-4 h-4" />
                Email Copy to hello@northstarcrate.com
              </a>
              <button
                type="button"
                onClick={onBackToStorefront}
                className="text-sm font-semibold text-slate-600 hover:text-[#081c30] px-5 py-3 cursor-pointer"
              >
                Return to Home
              </button>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Modern Checkout Form */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3d9be0] mb-1">
                  Full-Screen Preorder Checkout
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#081c30]">
                  Complete your Northstar Crate order
                </h1>
              </div>

              {/* 1. Plan Switcher Cards */}
              <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-xs space-y-4">
                <h2 className="font-display text-lg font-bold text-[#081c30]">
                  1. Choose Plan Tier
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {BOX_PLANS.map((plan) => {
                    const selected = plan.id === activePlan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => onChangePlan(plan.id)}
                        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          selected
                            ? 'border-[#081c30] bg-[#081c30] text-white shadow-md'
                            : 'border-slate-200 bg-[#f8fbfd] hover:border-[#67b7eb]'
                        }`}
                      >
                        <div>
                          <span className="block text-sm font-bold">{plan.name}</span>
                          <span
                            className={`block text-xs mt-0.5 ${
                              selected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {plan.itemCount} • {plan.weightLabel}
                          </span>
                        </div>
                        <span
                          className={`font-display text-xl font-extrabold shrink-0 ${
                            selected ? 'text-[#fbb018]' : 'text-[#081c30]'
                          }`}
                        >
                          ${plan.price}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Flavor Style Pill Selector */}
              <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-[#081c30]">
                    2. Choose Assortment Style
                  </h2>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  {[
                    ...SAMPLE_ASSORTMENTS.map((a) => ({
                      title: a.title,
                      sub: a.subtitle,
                    })),
                    {
                      title: "Curator's Surprise",
                      sub: 'Balanced mix of top MN makers',
                    },
                  ].map((option) => {
                    const active = assortmentPref === option.title;
                    return (
                      <button
                        key={option.title}
                        type="button"
                        onClick={() => setAssortmentPref(option.title)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#3d9be0] bg-[#eaf5fc] ring-1 ring-[#3d9be0]'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-bold text-[#081c30]">
                            {option.title}
                          </span>
                          {active && <Check className="w-4 h-4 text-[#3d9be0] shrink-0" />}
                        </div>
                        <span className="block text-[11px] text-slate-500 mt-0.5">
                          {option.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Shipping & Payment Details */}
              <form
                onSubmit={handleFallbackCardSubmit}
                className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-xs space-y-5"
              >
                <h2 className="font-display text-lg font-bold text-[#081c30]">
                  3. Shipping &amp; Stripe Card Payment
                </h2>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="co-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="co-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Johnson"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:border-[#3d9be0] focus:ring-2 focus:ring-[#3d9be0]/25"
                    />
                  </div>
                  <div>
                    <label htmlFor="co-phone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Phone
                    </label>
                    <input
                      id="co-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="(612) 555-0134"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:border-[#3d9be0] focus:ring-2 focus:ring-[#3d9be0]/25"
                    />
                  </div>
                  <div>
                    <label htmlFor="co-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email Address
                    </label>
                    <input
                      id="co-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:border-[#3d9be0] focus:ring-2 focus:ring-[#3d9be0]/25"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="co-street" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Street Address
                    </label>
                    <input
                      id="co-street"
                      type="text"
                      required
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="123 Lakeview Ave"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:border-[#3d9be0] focus:ring-2 focus:ring-[#3d9be0]/25"
                    />
                  </div>

                  <div className="grid sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-5">
                      <label htmlFor="co-city" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        City
                      </label>
                      <input
                        id="co-city"
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Minneapolis"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:border-[#3d9be0] focus:ring-2 focus:ring-[#3d9be0]/25"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        State (Lower-48)
                      </label>
                      <ModernStatePicker value={stateCode} onChange={setStateCode} />
                    </div>
                    <div className="sm:col-span-3">
                      <label htmlFor="co-zip" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        ZIP Code
                      </label>
                      <input
                        id="co-zip"
                        type="text"
                        required
                        maxLength={10}
                        value={zip}
                        onChange={(e) => setZip(e.target.value)}
                        placeholder="55347"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:border-[#3d9be0] focus:ring-2 focus:ring-[#3d9be0]/25"
                      />
                    </div>
                  </div>
                </div>

                {activePlan.isGift && (
                  <div>
                    <label htmlFor="co-gift" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Personalized Gift Note (Printed Inside Crate #1)
                    </label>
                    <textarea
                      id="co-gift"
                      rows={2}
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                      placeholder="Warm wishes from Minnesota! Enjoy these hometown treats."
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm focus:outline-none focus:border-[#3d9be0] focus:ring-2 focus:ring-[#3d9be0]/25"
                    />
                  </div>
                )}

                <label className="flex items-start gap-3 rounded-2xl bg-[#f4f8fc] border border-slate-200/80 p-4 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={agreedShipWindow}
                    onChange={(e) => setAgreedShipWindow(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded accent-[#081c30]"
                  />
                  <span className="text-xs text-slate-600 leading-relaxed">
                    I understand this is a <strong className="text-[#081c30]">February 2027 preorder</strong>{' '}
                    (not Christmas 2026 delivery) shipping once MN food-handler licensing and Twin
                    Cities commissary packing clear, with a{' '}
                    <strong className="text-[#081c30]">full refund guarantee</strong> if dates slip.
                  </span>
                </label>

                {/* Stripe Card Payment Area */}
                <div className="pt-2 border-t border-slate-100 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-[#081c30]">
                      <CreditCard className="w-4 h-4 text-[#3d9be0]" />
                      Credit or Debit Card (Stripe)
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100">VISA</span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100">MC</span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100">AMEX</span>
                    </div>
                  </div>

                  {cardError && (
                    <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-medium text-red-700">
                      {cardError}
                    </div>
                  )}

                  {stripePromise ? (
                    <Elements stripe={stripePromise}>
                      <LiveStripeCardButton
                        productId={PRODUCT_IDS[activePlan.id]}
                        amountDollars={activePlan.price}
                        customerName={name}
                        customerEmail={email}
                        customerPhone={phone}
                        street={street}
                        city={city}
                        stateCode={stateCode}
                        zip={zip}
                        disabled={!agreedShipWindow || !name || !email || !phone || !street || !city || !zip}
                        onSuccess={(id) => setConfirmedRef(id)}
                        onError={(msg) => setCardError(msg)}
                      />
                    </Elements>
                  ) : (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-slate-200 bg-[#f8fbfd] p-4 space-y-3">
                        <div>
                          <label htmlFor="card-num" className="block text-[11px] font-semibold text-slate-500 mb-1">
                            Card Number
                          </label>
                          <input
                            id="card-num"
                            type="text"
                            inputMode="numeric"
                            required
                            value={cardNumber}
                            onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                            placeholder="4242 4242 4242 4242"
                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#3d9be0]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="card-exp" className="block text-[11px] font-semibold text-slate-500 mb-1">
                              Expiration (MM/YY)
                            </label>
                            <input
                              id="card-exp"
                              type="text"
                              inputMode="numeric"
                              required
                              value={cardExpiry}
                              onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                              placeholder="08/29"
                              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#3d9be0]"
                            />
                          </div>
                          <div>
                            <label htmlFor="card-cvc" className="block text-[11px] font-semibold text-slate-500 mb-1">
                              CVC
                            </label>
                            <input
                              id="card-cvc"
                              type="text"
                              inputMode="numeric"
                              maxLength={4}
                              required
                              value={cardCvc}
                              onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                              placeholder="123"
                              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#3d9be0]"
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full inline-flex items-center justify-center gap-2 bg-[#081c30] hover:bg-[#0f2c47] text-white font-bold py-4 px-6 rounded-full shadow-lg shadow-[#081c30]/15 transition-all cursor-pointer"
                      >
                        <Lock className="w-4 h-4 text-[#fbb018]" />
                        Pay ${activePlan.price} &amp; Reserve Crate
                      </button>
                    </div>
                  )}
                </div>
              </form>
            </div>

            {/* Right Column: Sticky Order Summary */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
              <div className="rounded-3xl bg-[#081c30] text-white p-7 shadow-xl space-y-6">
                <div className="flex items-center justify-between border-b border-white/10 pb-5">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-[#67b7eb]">
                      Order Summary
                    </p>
                    <h2 className="font-display text-2xl font-bold mt-0.5">{activePlan.name}</h2>
                  </div>
                  <div className="bg-white rounded-xl p-1.5">
                    <img src="/images/logo.png" alt="Northstar Crate" className="h-10 w-10 object-contain" />
                  </div>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Selected Tier</span>
                    <span className="font-semibold text-white">{activePlan.cadence}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Packed Format</span>
                    <span className="font-semibold text-white">
                      {activePlan.itemCount} ({activePlan.weightLabel})
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Flavor Match</span>
                    <span className="font-semibold text-[#fbb018]">{assortmentPref}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>Lower-48 Shipping ({stateCode})</span>
                    <span className="font-semibold text-[#67b7eb]">Included ($0)</span>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-5 flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-slate-300">Total Due Today</span>
                  <span className="font-display text-4xl font-extrabold text-[#fbb018]">
                    ${activePlan.price}.00
                  </span>
                </div>

                <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 space-y-2 text-xs text-slate-300">
                  <p className="flex items-center gap-2 font-semibold text-white">
                    <Truck className="w-4 h-4 text-[#67b7eb]" />
                    Ships February 2027 at the earliest
                  </p>
                  <p className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#fbb018]" />
                    Includes printed Maker Story Card
                  </p>
                  <p className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#67b7eb]" />
                    Full refund guarantee if licensing dates shift
                  </p>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
