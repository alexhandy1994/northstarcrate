import type { Customer, Order, Replacement, Signup, Subscription } from './model';

export interface DemoData {
  customers: Customer[];
  subscriptions: Subscription[];
  orders: Order[];
  replacements: Replacement[];
  signups: Signup[];
}

export function buildDemo(): DemoData {
  const customers: Customer[] = [
    person('cus_maya', 'Maya Ellison', 'maya.ellison@example.com', '6125550141', '2026-11-02'),
    person('cus_jonah', 'Jonah Berg', 'jonah.berg@example.com', '6085550177', '2026-11-04'),
    person('cus_priya', 'Priya Shah', 'priya.shah@example.com', '3125550190', '2026-11-08'),
    person('cus_chris', 'Chris Nguyen', 'chris.nguyen@example.com', '3035550118', '2026-11-12'),
    person('cus_elena', 'Elena Vasquez', 'elena.vasquez@example.com', '2065550164', '2026-10-20'),
    person('cus_sam', 'Sam Ortega', 'sam.ortega@example.com', '2185550122', '2026-11-18'),
    person('cus_ruth', 'Ruth Keller', 'ruth.keller@example.com', '4145550188', '2026-10-28'),
    person('cus_ben', 'Ben Adler', 'ben.adler@example.com', '4025550133', '2026-08-14'),
    person('cus_leah', 'Leah Olson', 'leah.olson@example.com', '9525550104', '2026-12-01'),
    person('cus_noah', 'Noah Kim', 'noah.kim@example.com', '6515550199', '2026-12-03'),
  ];
  const subscriptions: Subscription[] = [
    sub('sub_maya', 'cus_maya', 'active', '2027-01-02'),
    sub('sub_jonah', 'cus_jonah', 'active', '2027-01-04'),
    sub('sub_priya', 'cus_priya', 'active', '2027-01-08'),
    sub('sub_chris', 'cus_chris', 'active', '2027-01-12'),
    sub('sub_elena', 'cus_elena', 'active', '2027-01-20'),
    sub('sub_sam', 'cus_sam', 'active', '2027-01-18'),
    sub('sub_ruth', 'cus_ruth', 'past_due', '2026-12-28'),
    sub('sub_ben', 'cus_ben', 'canceled', '2026-11-14'),
  ];
  const orders: Order[] = [
    box('ord_2401', customers[0], 'monthly', 'new', '2027-01', '2026-12-02', '', ''),
    box('ord_2402', customers[1], 'monthly', 'new', '2027-01', '2026-12-04', '', ''),
    box('ord_2403', customers[2], 'monthly', 'new', '2027-01', '2026-12-06', '', ''),
    box('ord_2404', customers[3], 'monthly', 'packed', '2027-01', '2026-12-08', 'Leave on the porch if we’re out.', ''),
    box('ord_2405', customers[4], 'monthly', 'shipped', '2027-01', '2026-11-21', '', 'USPS|9400111899223194882730|2026-12-01'),
    box('ord_2406', customers[5], 'monthly', 'issue', '2027-01', '2026-12-09', 'Granola bag arrived open. Waiting on a photo.', ''),
    box('ord_2311', customers[7], 'monthly', 'delivered', '2026-11', '2026-09-02', 'Canceled after this box.', 'USPS|9400111899223000111222|2026-09-06'),
    gift('ord_2501', customers[8], 'Aunt June', '410 NW 11th Ave', '', 'Portland', 'OR', '97209', 'gift', 'new', '2026-12-01'),
    gift('ord_2502', customers[9], 'Sam Park', '402 E 6th St', 'Apt 2', 'Des Moines', 'IA', '50309', 'gift-3', 'new', '2026-12-03'),
    gift('ord_2503', customers[0], 'Robin Hale', '120 E Liberty St', '', 'Ann Arbor', 'MI', '48104', 'gift-6', 'packed', '2026-12-11'),
  ];
  const replacements: Replacement[] = [
    { id: 'rep_01', orderId: 'ord_2406', type: 'damaged', note: 'Granola bag split in transit. Photo received.', createdAt: '2026-12-10T15:00:00.000Z' },
    { id: 'rep_02', orderId: 'ord_2405', type: 'lost', note: 'Marked delivered, buyer says it never arrived.', createdAt: '2026-12-12T18:20:00.000Z' },
  ];
  const signups: Signup[] = [
    { email: 'harper.cole@example.com', source: 'home', createdAt: '2026-11-30T16:00:00.000Z' },
    { email: 'owen.park@example.com', source: 'home', createdAt: '2026-12-01T14:12:00.000Z' },
    { email: 'nina.berg@example.com', source: 'footer', createdAt: '2026-12-02T11:04:00.000Z' },
    { email: 'felix.mora@example.com', source: 'home', createdAt: '2026-12-03T19:41:00.000Z' },
    { email: 'ada.frost@example.com', source: 'home', createdAt: '2026-12-04T09:15:00.000Z' },
    { email: 'june.walsh@example.com', source: 'home', createdAt: '2026-12-04T21:02:00.000Z' },
  ];
  return { customers, subscriptions, orders, replacements, signups };
}

function person(id: string, name: string, email: string, phone: string, createdAt: string): Customer {
  return { id, name, email, phone, createdAt: `${createdAt}T15:00:00.000Z` };
}

function sub(id: string, customerId: string, status: Subscription['status'], periodEnd: string): Subscription {
  return { id, customerId, status, priceCents: 5500, currentPeriodEnd: `${periodEnd}T12:00:00.000Z`, createdAt: '2026-11-02T15:00:00.000Z' };
}

function box(
  id: string,
  customer: Customer,
  kind: Order['kind'],
  status: Order['status'],
  cycle: string,
  createdOn: string,
  notes: string,
  ship: string,
): Order {
  const addresses: Record<string, [string, string, string, string, string]> = {
    cus_maya: ['8120 Flying Cloud Dr', '', 'Eden Prairie', 'MN', '55344'],
    cus_jonah: ['24 W Mifflin St', 'Apt 5', 'Madison', 'WI', '53703'],
    cus_priya: ['190 N State St', '', 'Chicago', 'IL', '60601'],
    cus_chris: ['1600 Glenarm Pl', '', 'Denver', 'CO', '80202'],
    cus_elena: ['400 Broad St', '', 'Seattle', 'WA', '98109'],
    cus_sam: ['306 W Superior St', '', 'Duluth', 'MN', '55802'],
    cus_ruth: ['220 E Mason St', '', 'Milwaukee', 'WI', '53202'],
    cus_ben: ['140 N 8th St', '', 'Lincoln', 'NE', '68508'],
  };
  const [line1, line2, city, state, postalCode] = addresses[customer.id];
  const [carrier, trackingNumber, shippedOn] = ship ? ship.split('|') : ['', '', ''];
  return {
    id,
    customerId: customer.id,
    email: customer.email,
    kind,
    status,
    amountCents: 5500,
    buyerName: customer.name,
    recipientName: customer.name,
    line1,
    line2,
    city,
    state,
    postalCode,
    phone: customer.phone,
    cycle,
    carrier,
    trackingNumber,
    notes,
    createdAt: `${createdOn}T15:00:00.000Z`,
    shippedAt: shippedOn ? `${shippedOn}T18:00:00.000Z` : '',
  };
}

function gift(
  id: string,
  buyer: Customer,
  recipient: string,
  line1: string,
  line2: string,
  city: string,
  state: string,
  postalCode: string,
  kind: Order['kind'],
  status: Order['status'],
  createdOn: string,
): Order {
  const amount = kind === 'gift' ? 7900 : kind === 'gift-premium' ? 9900 : kind === 'gift-3' ? 16500 : 33000;
  return {
    id,
    customerId: buyer.id,
    email: buyer.email,
    kind,
    status,
    amountCents: amount,
    buyerName: buyer.name,
    recipientName: recipient,
    line1,
    line2,
    city,
    state,
    postalCode,
    phone: buyer.phone,
    cycle: '2027-01',
    carrier: '',
    trackingNumber: '',
    notes: '',
    createdAt: `${createdOn}T15:00:00.000Z`,
    shippedAt: '',
  };
}
