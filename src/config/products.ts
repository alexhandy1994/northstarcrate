/**
 * Prices customers see. Amounts are US cents so $55 is 5500.
 *
 * To raise a price: change amountCents, create a new Stripe Price for that
 * amount, and point the matching environment variable at the new Price ID.
 * People who already subscribed stay on the Stripe Price they checked out
 * with until you change their subscription in Stripe.
 *
 * Gift prices are separate from the monthly price on purpose, so raising the
 * Hennepin Box does not silently change a gift.
 */
export type BillingMode = 'subscription' | 'payment';

export type PriceEnv =
  | 'STRIPE_PRICE_MONTHLY'
  | 'STRIPE_PRICE_GIFT'
  | 'STRIPE_PRICE_GIFT_PREMIUM';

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
    name: 'Hennepin Box',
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
    name: 'The State Box',
    summary: 'A fuller crate every month. Shipping included.',
    amountCents: 7900,
    billing: 'subscription',
    priceEnv: 'STRIPE_PRICE_GIFT',
    shippingIncluded: true,
    highlights: [
      'Charged today, then monthly',
      'Shipping included in the lower 48',
      'First crate ships February 2027',
      'Skip or cancel before the next billing date',
      'Includes 6–8 snacks, teas, coffees, or beverages',
    ],
  },
  {
    id: 'gift-premium',
    name: 'Superior Box',
    summary: 'The State Box, plus tea, two meat sticks, and marshmallows. Billed monthly.',
    amountCents: 9900,
    billing: 'subscription',
    priceEnv: 'STRIPE_PRICE_GIFT_PREMIUM',
    shippingIncluded: true,
    highlights: [
      'Everything in The State Box',
      'Tea and two meat sticks',
      'Marshmallows to go with the cocoa',
      'Charged today, then monthly',
      'Skip or cancel before the next billing date',
      'Includes 8–10 snacks, teas, coffees, or beverages',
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
  return `Subscribe · ${price}`;
}

export function cadenceLabel(product: CatalogProduct): string {
  return product.billing === 'subscription' ? 'per month' : 'paid once';
}
