/**
 * Prices customers see. Amounts are US cents so $55 is 5500.
 *
 * To raise a price: change amountCents, create a new Stripe Price for that
 * amount, and point the matching environment variable at the new Price ID.
 * People who already subscribed stay on the Stripe Price they checked out
 * with until you change their subscription in Stripe.
 *
 * Prepaid gifts are currently 3× and 6× the monthly price. They are separate
 * numbers on purpose, so you can change the monthly price without silently
 * changing a gift.
 */
export type BillingMode = 'subscription' | 'payment';

export type PriceEnv =
  | 'STRIPE_PRICE_MONTHLY'
  | 'STRIPE_PRICE_GIFT'
  | 'STRIPE_PRICE_GIFT_PREMIUM'
  | 'STRIPE_PRICE_GIFT_3'
  | 'STRIPE_PRICE_GIFT_6';

export interface Product {
  id: string;
  name: string;
  summary: string;
  amountCents: number;
  billing: BillingMode;
  priceEnv: PriceEnv;
  shippingIncluded: boolean;
  highlights: readonly string[];
}

export const products = [
  {
    id: 'monthly',
    name: 'Monthly Box',
    summary: 'A new crate every month. Shipping included.',
    amountCents: 5500,
    billing: 'subscription',
    priceEnv: 'STRIPE_PRICE_MONTHLY',
    shippingIncluded: true,
    highlights: [
      'Charged today, then monthly',
      'Shipping included in the lower 48',
      'First crate ships February 2027',
      'Skip or cancel before the next billing date',
      'Includes 4–6 snacks, teas, coffees, or beverages',
    ],
  },
  {
    id: 'gift',
    name: 'Gift Crate',
    summary: 'One crate, one address, no subscription.',
    amountCents: 7900,
    billing: 'payment',
    priceEnv: 'STRIPE_PRICE_GIFT',
    shippingIncluded: true,
    highlights: [
      'A single shipment',
      'Shipping included in the lower 48',
      'Ships starting February 2027',
      'Does not renew',
      'Includes 6–8 snacks, teas, coffees, or beverages',
    ],
  },
  {
    id: 'gift-premium',
    name: 'Premium Gift Crate',
    summary: 'The gift crate, plus tea, two meat sticks, and marshmallows to go with the cocoa.',
    amountCents: 9900,
    billing: 'payment',
    priceEnv: 'STRIPE_PRICE_GIFT_PREMIUM',
    shippingIncluded: true,
    highlights: [
      'The regular gift crate',
      'Tea and two meat sticks',
      'Marshmallows to go with the cocoa',
      'One shipment · does not renew',
    ],
  },
  {
    id: 'gift-3',
    name: '3-Month Gift',
    summary: 'Three monthly crates, paid once.',
    amountCents: 16500,
    billing: 'payment',
    priceEnv: 'STRIPE_PRICE_GIFT_3',
    shippingIncluded: true,
    highlights: [
      'Three crates, prepaid',
      'Same $55 a crate as the monthly box',
      'Shipping included',
      'Does not renew',
    ],
  },
  {
    id: 'gift-6',
    name: '6-Month Gift',
    summary: 'Six monthly crates, paid once.',
    amountCents: 33000,
    billing: 'payment',
    priceEnv: 'STRIPE_PRICE_GIFT_6',
    shippingIncluded: true,
    highlights: [
      'Six crates, prepaid',
      'Same $55 a crate as the monthly box',
      'Shipping included',
      'Does not renew',
    ],
  },
] as const satisfies readonly Product[];

export type CatalogProduct = (typeof products)[number];
export type ProductId = CatalogProduct['id'];

export function getProduct(id: string): CatalogProduct | undefined {
  return products.find((product) => product.id === id);
}

export function formatPrice(cents: number): string {
  const hasCents = cents % 100 !== 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(cents / 100);
}

export function checkoutLabel(product: CatalogProduct): string {
  const price = formatPrice(product.amountCents);
  if (product.id === 'monthly') return 'Preorder';
  if (product.id === 'gift') return `Send a crate · ${price}`;
  if (product.id === 'gift-premium') return `Premium crate · ${price}`;
  if (product.id === 'gift-3') return `Give 3 months · ${price}`;
  return `Give 6 months · ${price}`;
}

export function cadenceLabel(product: CatalogProduct): string {
  return product.billing === 'subscription' ? 'per month' : 'paid once';
}
