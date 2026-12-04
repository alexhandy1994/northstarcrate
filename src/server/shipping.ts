export interface ShippingInput {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface NormalizedAddress {
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: 'US';
}

const LOWER_48 = [
  ['AL', 'Alabama'],
  ['AZ', 'Arizona'],
  ['AR', 'Arkansas'],
  ['CA', 'California'],
  ['CO', 'Colorado'],
  ['CT', 'Connecticut'],
  ['DE', 'Delaware'],
  ['DC', 'District of Columbia'],
  ['FL', 'Florida'],
  ['GA', 'Georgia'],
  ['ID', 'Idaho'],
  ['IL', 'Illinois'],
  ['IN', 'Indiana'],
  ['IA', 'Iowa'],
  ['KS', 'Kansas'],
  ['KY', 'Kentucky'],
  ['LA', 'Louisiana'],
  ['ME', 'Maine'],
  ['MD', 'Maryland'],
  ['MA', 'Massachusetts'],
  ['MI', 'Michigan'],
  ['MN', 'Minnesota'],
  ['MS', 'Mississippi'],
  ['MO', 'Missouri'],
  ['MT', 'Montana'],
  ['NE', 'Nebraska'],
  ['NV', 'Nevada'],
  ['NH', 'New Hampshire'],
  ['NJ', 'New Jersey'],
  ['NM', 'New Mexico'],
  ['NY', 'New York'],
  ['NC', 'North Carolina'],
  ['ND', 'North Dakota'],
  ['OH', 'Ohio'],
  ['OK', 'Oklahoma'],
  ['OR', 'Oregon'],
  ['PA', 'Pennsylvania'],
  ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'],
  ['SD', 'South Dakota'],
  ['TN', 'Tennessee'],
  ['TX', 'Texas'],
  ['UT', 'Utah'],
  ['VT', 'Vermont'],
  ['VA', 'Virginia'],
  ['WA', 'Washington'],
  ['WV', 'West Virginia'],
  ['WI', 'Wisconsin'],
  ['WY', 'Wyoming'],
] as const;

const BLOCKED = [
  ['AK', 'Alaska'],
  ['HI', 'Hawaii'],
  ['PR', 'Puerto Rico'],
  ['GU', 'Guam'],
  ['VI', 'U.S. Virgin Islands'],
  ['AS', 'American Samoa'],
  ['MP', 'Northern Mariana Islands'],
  ['AA', 'Armed Forces Americas'],
  ['AE', 'Armed Forces Europe'],
  ['AP', 'Armed Forces Pacific'],
] as const;

export const STATE_OPTIONS: readonly { code: string; name: string }[] = [...LOWER_48, ...BLOCKED].map(([code, name]) => ({
  code,
  name,
}));

const LOWER_48_CODES = new Set<string>(LOWER_48.map(([code]) => code));
const APO_CITY = /^(APO|FPO|DPO)\b/;

export const SHIPPING_REJECTION =
  'We ship to the lower 48 only. Alaska, Hawaii, Puerto Rico, U.S. territories, and APO, FPO, or DPO addresses aren’t available.';

export function normalizeState(value: string | undefined): string {
  return (value ?? '').trim().toUpperCase().replace(/\./g, '');
}

export function normalizeCity(value: string | undefined): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
}

export function zipPrefix(value: string | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '');
  return digits.slice(0, 5);
}

function blockedZip(zip: string): boolean {
  if (zip.length < 5) return false;
  const n = Number(zip);
  if (n >= 99500 && n <= 99950) return true;
  if (n >= 96701 && n <= 96898) return true;
  if ((n >= 600 && n <= 799) || (n >= 900 && n <= 999)) return true;
  return false;
}

export function shippingError(input: ShippingInput): string | null {
  const line1 = (input.line1 ?? '').trim();
  const city = (input.city ?? '').trim();
  const state = normalizeState(input.state);
  const postalCode = zipPrefix(input.postalCode);
  const country = (input.country ?? 'US').trim().toUpperCase();
  if (!line1 || !city || !state || postalCode.length < 5) {
    return 'Enter a street address, city, state, and ZIP code.';
  }
  if (country && country !== 'US' && country !== 'USA' && country !== 'UNITED STATES') {
    return SHIPPING_REJECTION;
  }
  if (APO_CITY.test(normalizeCity(city)) || APO_CITY.test(normalizeCity(line1))) return SHIPPING_REJECTION;
  if (!LOWER_48_CODES.has(state) || blockedZip(postalCode)) return SHIPPING_REJECTION;
  return null;
}

export function normalizeAddress(input: ShippingInput): NormalizedAddress | null {
  if (shippingError(input)) return null;
  return {
    line1: (input.line1 ?? '').trim(),
    line2: (input.line2 ?? '').trim(),
    city: (input.city ?? '').trim().replace(/\s+/g, ' '),
    state: normalizeState(input.state),
    postalCode: zipPrefix(input.postalCode),
    country: 'US',
  };
}
