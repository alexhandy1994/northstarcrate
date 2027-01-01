export type OrderStatus = 'new' | 'packed' | 'shipped' | 'delivered' | 'issue';
export type OrderKind = 'hennepin' | 'state' | 'superior' | 'monthly' | 'gift' | 'gift-premium' | 'gift-3' | 'gift-6';
export type SubStatus = 'active' | 'canceled' | 'past_due';

export interface Customer {
  id: string;
  email: string;
  name: string;
  phone: string;
  createdAt: string;
}

export interface Subscription {
  id: string;
  customerId: string;
  status: SubStatus;
  priceCents: number;
  currentPeriodEnd: string;
  createdAt: string;
}

export interface Order {
  id: string;
  customerId: string;
  email: string;
  kind: OrderKind;
  status: OrderStatus;
  amountCents: number;
  buyerName: string;
  recipientName: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  phone: string;
  cycle: string;
  carrier: string;
  trackingNumber: string;
  notes: string;
  createdAt: string;
  shippedAt: string;
}

export interface Replacement {
  id: string;
  orderId: string;
  type: 'damaged' | 'lost';
  note: string;
  createdAt: string;
}

export interface Signup {
  email: string;
  source: string;
  createdAt: string;
}

export const ORDER_STATUSES: OrderStatus[] = ['new', 'packed', 'shipped', 'delivered', 'issue'];

export const CARRIERS = ['USPS', 'UPS', 'FedEx', 'DHL'] as const;
export type Carrier = (typeof CARRIERS)[number];

export function currentCycle(now = new Date()): string {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  if (year < 2027 || (year === 2027 && month < 2)) return '2027-02';
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function trackingUrl(carrier: string, trackingNumber: string): string {
  const number = encodeURIComponent(trackingNumber);
  if (carrier === 'UPS') return `https://www.ups.com/track?tracknum=${number}`;
  if (carrier === 'FedEx') return `https://www.fedex.com/fedextrack/?trknbr=${number}`;
  if (carrier === 'DHL') return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${number}`;
  return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${number}`;
}

export function kindLabel(kind: OrderKind): string {
  if (kind === 'hennepin' || kind === 'monthly') return 'Hennepin Box';
  if (kind === 'state' || kind === 'gift') return 'The State Box';
  if (kind === 'superior' || kind === 'gift-premium') return 'Superior Box';
  if (kind === 'gift-3') return 'Former 3-month box';
  return 'Former 6-month box';
}

export function isMonthlyBox(kind: OrderKind): boolean {
  return kind === 'hennepin' || kind === 'state' || kind === 'superior' || kind === 'monthly' || kind === 'gift' || kind === 'gift-premium';
}

export function boxFromPrice(cents: number): string {
  if (cents === 7900) return 'The State Box';
  if (cents === 9900) return 'Superior Box';
  if (cents === 5500) return 'Hennepin Box';
  return 'Monthly box';
}
