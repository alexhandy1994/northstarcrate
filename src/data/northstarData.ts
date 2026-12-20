export type PlanId = 'monthly' | 'gift-crate' | 'prepaid-3' | 'prepaid-6';

export interface BoxPlan {
  id: PlanId;
  name: string;
  badge?: string;
  price: number;
  cadence: string;
  weightLabel: string;
  itemCount: string;
  tagline: string;
  description: string;
  features: string[];
  ctaLabel: string;
  isGift: boolean;
  featured?: boolean;
}

export interface SampleItem {
  name: string;
  maker: string;
  town: string;
  category: 'Sweet' | 'Savory' | 'Coffee & Tea' | 'Craft Drink' | 'Crunchy';
  weightHint: string;
  note: string;
}

export interface Assortment {
  id: string;
  title: string;
  subtitle: string;
  vibe: string;
  recommendedFor: string;
  accentColor: string;
  packedWeight: string;
  items: SampleItem[];
}

export interface MakerSpotlight {
  name: string;
  town: string;
  specialty: string;
  category: string;
  storySnippet: string;
  shelfLife: string;
}

export const BOX_PLANS: BoxPlan[] = [
  {
    id: 'monthly',
    name: 'Monthly Subscription',
    badge: 'Most Popular',
    price: 55,
    cadence: 'Every month • Cancel anytime',
    weightLabel: '≤ 2 lb packed crate',
    itemCount: '4–5 curated treats',
    tagline: 'A recurring taste of Minnesota home.',
    description:
      'Designed for Minnesota expats and curious food lovers. Four to five shelf-stable snacks, sweets, and drinks packed under 2 lb so Lower-48 shipping stays included.',
    features: [
      '4–5 full & compact MN-made treats',
      'Printed Maker Story Card in every box',
      'Lower-48 USPS Ground Advantage included',
      'Choice of monthly flavor assortment',
      'Pause or cancel anytime after launch',
    ],
    ctaLabel: 'Preorder Monthly ($55/mo)',
    isGift: false,
    featured: true,
  },
  {
    id: 'gift-crate',
    name: 'One-Time Gift Crate',
    badge: 'Heavier Gift Assortment',
    price: 79,
    cadence: 'One-time purchase • No renewal',
    weightLabel: '2–3 lb fuller gift box',
    itemCount: '6–7 curated treats',
    tagline: 'Send a generous Minnesota care package.',
    description:
      'Our fuller gift-ready crate with room for heavier Minnesota favorites—like craft root beer, big-bag granola, or larger coffee pouches—plus a custom gift note.',
    features: [
      '6–7 Minnesota-made food & drink items',
      'Room for heavier drinks & anchor treats',
      'Personalized printed gift note included',
      'Maker Story Card profiling every brand',
      'Lower-48 shipping included',
    ],
    ctaLabel: 'Preorder Gift Crate ($79)',
    isGift: true,
  },
  {
    id: 'prepaid-3',
    name: '3-Month Prepaid Gift',
    badge: 'Best Multi-Month Gift',
    price: 165,
    cadence: '3 × $55 billed once upfront',
    weightLabel: '3 monthly crates (≤ 2 lb ea)',
    itemCount: '12–15 total treats',
    tagline: 'Three straight months of Northwoods discovery.',
    description:
      'Pay once and treat someone (or yourself) to three consecutive monthly Northstar Crates. Zero recurring billing surprises when the 3 months wrap up.',
    features: [
      'Three monthly boxes shipped once per month',
      'Different rotating MN makers each month',
      'Includes gift message on Crate #1',
      'Lower-48 shipping included on all 3 boxes',
      'No auto-renewal required',
    ],
    ctaLabel: 'Preorder 3-Month Gift ($165)',
    isGift: true,
  },
  {
    id: 'prepaid-6',
    name: '6-Month Prepaid Gift',
    price: 330,
    cadence: '6 × $55 billed once upfront',
    weightLabel: '6 monthly crates (≤ 2 lb ea)',
    itemCount: '24–30 total treats',
    tagline: 'Half a year of Minnesota flavor across the seasons.',
    description:
      'From winter hot chocolates and chai to spring coffee roasts and summer trail snacks—six monthly deliveries billed once upfront with shipping included.',
    features: [
      'Six monthly boxes shipped once per month',
      'Seasonal rotation across MN makers',
      'Includes gift message on Crate #1',
      'Lower-48 shipping included on all 6 boxes',
      'Backed by our Jan 2027 ship guarantee',
    ],
    ctaLabel: 'Preorder 6-Month Gift ($330)',
    isGift: true,
  },
];

export const SAMPLE_ASSORTMENTS: Assortment[] = [
  {
    id: 'northwoods-morning',
    title: 'Northwoods Morning',
    subtitle: 'Coffee, Chai & Golden Crunch',
    vibe: 'Warm cabin mornings, roasted beans, and honey-sweet crunch.',
    recommendedFor: 'Coffee & tea drinkers who love starting the day with something crafted in MN.',
    accentColor: 'amber',
    packedWeight: '1.85 lb packed',
    items: [
      {
        name: 'Small-Batch MN Roast Pouch',
        maker: 'Twin Cities & North Shore Roasters',
        town: 'Brooklyn Center / Duluth',
        category: 'Coffee & Tea',
        weightHint: '2.5–4 oz pouch',
        note: 'Fresh-roasted ground or whole bean timed right before pack week.',
      },
      {
        name: 'Honey-Glazed Artisan Granola',
        maker: 'SOUL GRAIN & Northwoods Kitchens',
        town: 'Saint Paul, MN',
        category: 'Crunchy',
        weightHint: '3.25 oz bag',
        note: 'Crisp oat clusters crafted for yogurt, trail snacking, or straight out of the bag.',
      },
      {
        name: 'Crispy Uffda Lefse Chips',
        maker: 'Tiger Trail / Norsland Lefse',
        town: 'Rushford & Northern MN',
        category: 'Crunchy',
        weightHint: '4 oz bag',
        note: 'Shelf-stable baked potato flatbread crisps—a true Minnesota heirloom snack.',
      },
      {
        name: 'Minnesota Raw Honey Lollipops',
        maker: "Lillie's Lollipops",
        town: 'Audubon, MN',
        category: 'Sweet',
        weightHint: '2 × 0.5 oz',
        note: 'Pure Minnesota wildflower honey spun into classic or lavender drops.',
      },
    ],
  },
  {
    id: 'cabin-fireside',
    title: 'Cabin Fireside Sweet & Salty',
    subtitle: 'Craft Chocolate, Marshmallows & Popcorn',
    vibe: 'Cozy lake-cabin movie nights and Northwoods sweet tooth.',
    recommendedFor: 'Sweet-and-salty fans, chocolate lovers, and gift recipients.',
    accentColor: 'dusk',
    packedWeight: '1.78 lb packed',
    items: [
      {
        name: 'Craft Minnesota Chocolate Bar',
        maker: 'Sted Chocolate / Intrigue / Mr B’s',
        town: 'Fergus Falls / Chisholm / Willmar',
        category: 'Sweet',
        weightHint: '1–2 oz bar',
        note: 'Caramel crunch, almond maple brittle, or spiced cocoa crafted in small batches.',
      },
      {
        name: 'Duluth Mix Caramel & Cheddar Popcorn',
        maker: 'Duluth Candy Co. / Three Mad Poppers',
        town: 'Duluth & New Germany, MN',
        category: 'Crunchy',
        weightHint: '3 oz bag',
        note: 'Made-to-order sweet-and-savory popcorn that nails the classic Midwest mix.',
      },
      {
        name: 'Gourmet Small-Batch Marshmallows',
        maker: 'North Mallow',
        town: 'Twin Cities, MN',
        category: 'Sweet',
        weightHint: '4 oz bag',
        note: 'Pillow-soft, all-natural gourmet mallows ready for cocoa or straight snacking.',
      },
      {
        name: 'Elderberry or Herbal Loose-Leaf Tea',
        maker: 'SoFull Chai / Well Rooted / TeaSource',
        town: 'Minneapolis & Twin Cities',
        category: 'Coffee & Tea',
        weightHint: '1.4–2.5 oz pouch',
        note: 'Aromatic Minnesota-blended chai or caffeine-free botanical infusion.',
      },
    ],
  },
  {
    id: 'boundary-trail',
    title: 'Boundary Waters Savory Trail',
    subtitle: 'Meat Sticks, Snack Mix & Lefse Crisps',
    vibe: 'Bold, protein-packed road trip and trail snacks from across the state.',
    recommendedFor: 'Savory snackers who pass on overly sweet boxes.',
    accentColor: 'pine',
    packedWeight: '1.88 lb packed',
    items: [
      {
        name: 'Shelf-Stable Pepper & Honey Sticks',
        maker: "Stittsworth Meats / Hunter's Reserve",
        town: 'Northern MN & Plymouth',
        category: 'Savory',
        weightHint: '2–4 oz pack',
        note: 'Zero-refrigeration cured snack sticks or small-batch spiced biltong.',
      },
      {
        name: 'Savory Seasoned Snack Mix',
        maker: 'Maks Mix',
        town: 'Hanover, MN',
        category: 'Savory',
        weightHint: '5 oz tub',
        note: 'Crunchy, boldly seasoned small-batch snack mix made for game day or road trips.',
      },
      {
        name: 'Classic or Seasonal Lefse Crisps',
        maker: 'Tiger Trail Lefse Chip Co.',
        town: 'Minnesota',
        category: 'Crunchy',
        weightHint: '4 oz bag',
        note: 'Light, crisp lefse chips with pure Nordic-Minnesotan heritage.',
      },
      {
        name: 'Dark Chocolate Espresso Mini Bite',
        maker: 'Sted Foods / Mr B’s Chocolates',
        town: 'Fergus Falls & Willmar, MN',
        category: 'Sweet',
        weightHint: '1–2 oz',
        note: 'Just enough rich Minnesota chocolate to finish on a sweet note.',
      },
    ],
  },
  {
    id: 'gift-crate-deluxe',
    title: 'The $79 Deluxe Minnesota Gift Crate',
    subtitle: '6–7 Fuller Treats + Craft Soda + Gift Note',
    vibe: 'The generous, shareable care package for homesick Minnesotans and holidays.',
    recommendedFor: 'Birthdays, thank-yous, corporate care packages, and family out of state.',
    accentColor: 'amber',
    packedWeight: '2.75 lb packed',
    items: [
      {
        name: '10–12 oz Anchor Coffee or Original Granola',
        maker: 'Driven Coffee / Crapola',
        town: 'Chanhassen / Ely, MN',
        category: 'Coffee & Tea',
        weightHint: '10–12 oz full bag',
        note: 'Full-size Northwoods staple that only fits our heavier 2–3 lb gift tier.',
      },
      {
        name: 'Classic Minnesota Craft Root Beer or Soda',
        maker: '1919 Root Beer / North Star Craft Soda',
        town: 'New Ulm & Twin Cities, MN',
        category: 'Craft Drink',
        weightHint: '12–16 oz can',
        note: 'Alcohol-free Midwest soda tradition packed securely in our heavier gift crate.',
      },
      {
        name: 'Two Craft Chocolate Bars + Gourmet Mallows',
        maker: 'Sted Chocolate & North Mallow',
        town: 'Fergus Falls & Twin Cities',
        category: 'Sweet',
        weightHint: '6 oz combined',
        note: 'Sweet-tooth centerpiece paired for fireside sharing.',
      },
      {
        name: 'Savory Meat Sticks, Lefse Chips & Caramel Popcorn',
        maker: 'Stittsworth / Norsland / Duluth Candy Co.',
        town: 'Across Minnesota',
        category: 'Savory',
        weightHint: '9 oz combined',
        note: 'Balanced salty crunch plus your personalized printed gift card.',
      },
    ],
  },
];

export const MAKER_SPOTLIGHTS: MakerSpotlight[] = [
  {
    name: 'Sted Chocolate',
    town: 'Fergus Falls, MN',
    specialty: 'Caramel Crack & Almond Maple Brittle Bars',
    category: 'Craft Chocolate',
    storySnippet: 'Small-batch bars handmade in western Minnesota lake country with crisp toasted caramel and maple notes.',
    shelfLife: '12 months shelf-stable',
  },
  {
    name: 'Duluth Candy Co.',
    town: 'Duluth, MN',
    specialty: 'Duluth Mix Caramel & Cheddar Popcorn',
    category: 'Popcorn & Crunch',
    storySnippet: 'Made-to-order Lake Superior gourmet popcorn blending buttery caramel and sharp cheddar.',
    shelfLife: '6 months sealed',
  },
  {
    name: 'SOUL GRAIN',
    town: 'Saint Paul, MN',
    specialty: 'Small-Batch Mini Granola Pouches',
    category: 'Artisan Granola',
    storySnippet: 'Crafted by Liza & Sylvia in Saint Paul—bright, flavorful granola packs built for mornings or trails.',
    shelfLife: '12 months shelf-stable',
  },
  {
    name: 'Tiger Trail Lefse Chip Co.',
    town: 'Minnesota',
    specialty: 'Shelf-Stable Crispy Lefse Chips',
    category: 'Heritage Snack',
    storySnippet: 'Turning Minnesota’s beloved Norwegian potato flatbread into crisp, shippable snack chips.',
    shelfLife: '9 months best-by',
  },
  {
    name: 'Tiny Footprint Coffee',
    town: 'Brooklyn Center, MN',
    specialty: 'Carbon-Negative Small-Batch Coffee',
    category: 'Specialty Coffee',
    storySnippet: 'Minnesota’s pioneering sustainability-focused roaster, timed fresh right before pack week.',
    shelfLife: 'Peak 2–3 wks • Good 2–3 mo',
  },
  {
    name: "Lillie's Lollipops",
    town: 'Audubon, MN',
    specialty: 'Raw Minnesota Honey Lollipops',
    category: 'Honey Confections',
    storySnippet: 'Pure northern Minnesota honey spun into Original, Lavender, Lemon, and Cinnamon lollipops.',
    shelfLife: '6 months room temp',
  },
  {
    name: 'SoFull Chai & TeaSource',
    town: 'NE Minneapolis & Twin Cities',
    specialty: 'Elderberry Chai & Loose-Leaf Teas',
    category: 'Tea & Chai',
    storySnippet: 'Aromatic small-batch chai blends and Twin Cities loose-leaf teas curated for cozy mugs.',
    shelfLife: '12 months cool/dark',
  },
  {
    name: 'Stittsworth Meats & Zambezi Biltong',
    town: 'Northern MN & Twin Cities',
    specialty: 'Shelf-Stable Pepper Sticks & Biltong',
    category: 'Savory Protein',
    storySnippet: 'Licensed commercial meat snacks requiring zero refrigeration—authentic Northwoods fuel.',
    shelfLife: '6–12 months shelf-stable',
  },
];

export const LOWER_48_STATES = [
  'AL', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'ID', 'IL', 'IN', 'IA',
  'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV',
  'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD',
  'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
];
