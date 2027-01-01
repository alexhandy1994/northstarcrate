export type FaqGroup = 'Orders' | 'Shipping' | 'Boxes' | 'Food';

export interface FaqItem {
  id: string;
  group: FaqGroup;
  question: string;
  answer: string;
  home?: boolean;
  href?: string;
  hrefLabel?: string;
}

export const faq: readonly FaqItem[] = [
  {
    id: 'what',
    group: 'Orders',
    home: true,
    question: 'What is Northstar Crate?',
    answer:
      'A monthly shipment of small-batch snacks and a non-alcoholic drink from Minnesota makers, packed by Northstar Crate LLC in Eden Prairie. It exists so you can get that food at home, or send it to someone who no longer lives in Minnesota, without ordering from each maker. A crate does not include every maker every month.',
  },
  {
    id: 'when-ship',
    group: 'Shipping',
    home: true,
    question: 'When does the first crate ship?',
    answer:
      'February 2027. Subscribe now and your first crate goes out in that first shipping month. After that, monthly crates ship once a month.',
  },
  {
    id: 'where',
    group: 'Shipping',
    home: true,
    question: 'Where do you ship?',
    answer:
      'The contiguous United States, the lower 48. Shipping is included in the prices on this site. We don’t ship to Alaska, Hawaii, or addresses outside the U.S.',
  },
  {
    id: 'inside',
    group: 'Food',
    home: true,
    question: 'What’s in a box?',
    answer:
      'A rotating mix of small-batch snacks and a non-alcoholic drink from Minnesota makers. Makers in the rotation include Crapola, Sted Foods, TeaSource, Norsland Lefse, and Hunter’s Reserve. A specific product is not guaranteed every month.',
  },
  {
    id: 'charged',
    group: 'Orders',
    home: true,
    question: 'When am I charged?',
    answer:
      'You are charged at checkout. The next charge is one month later, then monthly on that schedule until you cancel. Each charge covers one crate. The first crate ships in February 2027.',
  },
  {
    id: 'cancel',
    group: 'Orders',
    home: true,
    question: 'Can I skip or cancel?',
    answer:
      'Yes. To skip a month, email hello@northstarcrate.com before the next billing date. To cancel future renewals or update a card, sign in to your account or email us before the next billing date. Canceling stops future charges. It does not automatically refund a charge that already went through. A replacement crate doesn’t change your billing date.',
    href: '/shipping',
    hrefLabel: 'Shipping and returns',
  },
  {
    id: 'alcohol',
    group: 'Food',
    home: true,
    question: 'Are the drinks alcoholic?',
    answer: 'No. Drinks in the crate are non-alcoholic.',
  },
  {
    id: 'damaged',
    group: 'Shipping',
    home: true,
    question: 'What if something arrives damaged, or the package is lost?',
    answer:
      'Email us within 7 days with your order number and, if it’s damaged, a photo. For a lost package, write within 7 days of the delivered scan, or if tracking hasn’t updated in 7 days or more. We’ll send a free replacement or a refund. We can’t replace a crate sent to an address that was entered wrong at checkout. Details are on the shipping page.',
    href: '/shipping',
    hrefLabel: 'Read the shipping policy',
  },
  {
    id: 'gifts-renew',
    group: 'Boxes',
    question: 'Do the boxes renew?',
    answer:
      'Yes. The Hennepin Box, The State Box, and the Superior Box each bill monthly until you skip or cancel.',
  },
  {
    id: 'gift-address',
    group: 'Boxes',
    question: 'Can I ship a box to someone else?',
    answer:
      'Yes. At checkout, enter their shipping address in the lower 48. The subscription still bills monthly until it is canceled. If you want a note in the crate, email us after you order and we’ll tell you if we can include one.',
  },
  {
    id: 'allergens',
    group: 'Food',
    question: 'What about allergies?',
    answer:
      'Crates can include granola, chocolate, tea, potato lefse chips, and meat. Read each maker’s label. Email hello@northstarcrate.com about an allergy and we’ll tell you if an upcoming box is a fit. We can’t promise an allergen-free crate.',
  },
  {
    id: 'price-change',
    group: 'Orders',
    question: 'Will the monthly price change?',
    answer:
      'The price on this site is what new subscribers pay today. If we change it, we’ll update the site. Your price stays the one you checked out with unless we email you about a change.',
  },
  {
    id: 'address',
    group: 'Shipping',
    question: 'What address should I use?',
    answer:
      'A street address in the lower 48 that a carrier can deliver to. We can’t replace a crate sent to an address that was entered wrong at checkout.',
  },
  {
    id: 'reach',
    group: 'Orders',
    question: 'How do I reach you?',
    answer:
      'Email hello@northstarcrate.com. We reply within 2 business days.',
    href: '/contact',
    hrefLabel: 'Contact',
  },
];

export const homeFaq = faq.filter((item) => item.home);
