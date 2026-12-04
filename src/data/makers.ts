export interface Maker {
  slug: string;
  name: string;
  place: string;
  category: string;
  summary: string;
  detail: string;
  image: string;
  imageAlt: string;
  placeholder: boolean;
  hue: string;
}

export const makers: readonly Maker[] = [
  {
    slug: 'crapola',
    name: 'Crapola',
    place: 'Ely, Minnesota',
    category: 'Granola',
    summary: 'Granola from Brainstorm Bakery in Ely, including a cranberry-apple mix.',
    detail:
      'Crapola is granola made by Brainstorm Bakery in Ely, Minnesota. The bakery sells several mixes, including cranberry apple. A Northstar crate rotates, so a given month may or may not include it.',
    image: '/images/makers/crapola.svg',
    imageAlt: 'Placeholder illustration for Crapola granola. Replace with a photograph before launch.',
    placeholder: true,
    hue: '#fff1c2',
  },
  {
    slug: 'sted-foods',
    name: 'Sted Foods',
    place: 'Fergus Falls, Minnesota',
    category: 'Bars',
    summary: 'Chocolate bars made in Fergus Falls.',
    detail:
      'Sted Foods makes chocolate bars in Fergus Falls, Minnesota. What goes in a crate changes by month, and we don’t promise a specific bar or flavor.',
    image: '/images/makers/sted-foods.svg',
    imageAlt: 'Placeholder illustration for Sted Foods bars. Replace with a photograph before launch.',
    placeholder: true,
    hue: '#ffe3ea',
  },
  {
    slug: 'teasource',
    name: 'TeaSource',
    place: 'Twin Cities, Minnesota',
    category: 'Tea',
    summary: 'A Twin Cities tea company that sells loose-leaf tea and tisanes.',
    detail:
      'TeaSource is a Twin Cities tea importer and retailer. It sells loose-leaf tea and tisanes. A crate may include a tea from them. We don’t promise a specific tea.',
    image: '/images/makers/teasource.svg',
    imageAlt: 'Placeholder illustration for TeaSource tea. Replace with a photograph before launch.',
    placeholder: true,
    hue: '#daf6ee',
  },
  {
    slug: 'norsland-lefse',
    name: 'Norsland Lefse',
    place: 'Rushford, Minnesota',
    category: 'Uffda chips',
    summary: 'Norwegian potato lefse and Uffda Chips, made in Rushford.',
    detail:
      'Norsland Lefse makes Norwegian potato lefse in Rushford, Minnesota. Uffda Chips are crunchy chips made from that lefse. A crate may include them. We don’t promise a flavor.',
    image: '/images/makers/norsland-lefse.svg',
    imageAlt:
      'Placeholder illustration for Norsland Lefse and Uffda Chips. Replace with a photograph before launch.',
    placeholder: true,
    hue: '#e5f0ff',
  },
  {
    slug: 'hunters-reserve',
    name: "Hunter's Reserve",
    place: 'Plymouth, Minnesota',
    category: 'Meat sticks',
    summary: 'Meat sticks made in Plymouth, including beef and wild-game sticks.',
    detail:
      "Hunter's Reserve makes meat sticks in Plymouth, Minnesota, including beef and wild-game sticks. A crate may include one. We don’t promise a specific stick.",
    image: '/images/makers/hunters-reserve.svg',
    imageAlt:
      "Placeholder illustration for Hunter's Reserve meat sticks. Replace with a photograph before launch.",
    placeholder: true,
    hue: '#ffe6d6',
  },
];
