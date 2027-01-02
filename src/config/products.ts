/**
 * Prices customers see. Amounts are US cents so $55 is 5500.
 *
 * To raise a price: change amountCents, create a new Stripe Price for that
 * amount, and point the matching environment variable at the new Price ID.
 * People who already subscribed stay on the Stripe Price they checked out
 * with until you change their subscription in Stripe.
 *
 * Older checkout links used monthly, gift, and gift-premium. Those names
 * still open the same three monthly boxes.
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
  contents: readonly string[];
  image: string;
  imageAlt: string;
}

const PRODUCT_ALIASES: Record<string, string> = {
  monthly: 'hennepin',
  gift: 'state',
  'gift-premium': 'superior',
};

export const products = [
  {
    id: 'hennepin',
    name: 'Hennepin Box',
    summary: 'Coffee, tea, chips, and other Minnesota snacks, every month.',
    amountCents: 5500,
    billing: 'subscription',
    priceEnv: 'STRIPE_PRICE_MONTHLY',
    shippingIncluded: true,
    image: '/images/hennepin-box.webp',
    imageAlt: 'Example mockup of an open Hennepin Box with snacks and a maker card.',
    highlights: [
      'Charged today, then monthly',
      'Shipping included in the lower 48',
      'First crate ships February 2027',
      'Monthly charges continue before that first shipment',
      'Skip or cancel before the next billing date',
    ],
    contents: [
      '4–6 items in each crate',
      'Coffee, tea, or another non-alcoholic drink',
      'Chips or another salty snack',
      'Chocolate, candy, or another sweet',
      'The mix changes, and a crate does not include every maker',
    ],
  },
  {
    id: 'state',
    name: 'The State Box',
    summary: 'A fuller monthly crate of coffee, tea, chips, and snacks.',
    amountCents: 7900,
    billing: 'subscription',
    priceEnv: 'STRIPE_PRICE_GIFT',
    shippingIncluded: true,
    image: '/images/state-box.webp',
    imageAlt: 'Example mockup of an open State Box with snacks, chips, and a meat stick.',
    highlights: [
      'Charged today, then monthly',
      'Shipping included in the lower 48',
      'First crate ships February 2027',
      'Monthly charges continue before that first shipment',
      'Skip or cancel before the next billing date',
    ],
    contents: [
      '6–8 items in each crate',
      'Coffee, tea, and other non-alcoholic drinks',
      'Chips and other salty snacks',
      'Chocolate, candy, and other sweets',
      'More room for snacks and drinks than the Hennepin Box',
      'The mix changes, and a crate does not include every maker',
    ],
  },
  {
    id: 'superior',
    name: 'Superior Box',
    summary: 'The largest monthly crate of coffee, tea, chips, and snacks.',
    amountCents: 9900,
    billing: 'subscription',
    priceEnv: 'STRIPE_PRICE_GIFT_PREMIUM',
    shippingIncluded: true,
    image: '/images/superior-box.webp',
    imageAlt: 'Example mockup of an open Superior Box packed with snacks, tea, and a meat stick.',
    highlights: [
      'Charged today, then monthly',
      'Shipping included in the lower 48',
      'First crate ships February 2027',
      'Monthly charges continue before that first shipment',
      'Skip or cancel before the next billing date',
    ],
    contents: [
      '8–10 items in each crate',
      'Coffee, tea, and other non-alcoholic drinks',
      'Chips, granola, and other salty snacks',
      'Chocolate, candy, and other sweets',
      'The largest mix of snacks and drinks',
      'The mix changes, and a crate does not include every maker',
    ],
  },
] as const satisfies readonly Product[];

export type CatalogProduct = (typeof products)[number];
export type ProductId = CatalogProduct['id'];

export function canonicalProductId(id: string): string {
  return PRODUCT_ALIASES[id] ?? id;
}

export function getProduct(id: string): CatalogProduct | undefined {
  const canonical = canonicalProductId(id);
  return products.find((product) => product.id === canonical);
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
  return `Subscribe to ${product.name} · ${price}/mo`;
}

export function cadenceLabel(product: CatalogProduct): string {
  return product.billing === 'subscription' ? 'per month' : 'paid once';
}
