import type { PackingRow } from './store';
import type { Signup } from './model';

const BOX = { weightOz: '48', length: '14', width: '10', height: '8' };

export function packingCsv(rows: PackingRow[]): string {
  const header = ['Name', 'Address', 'Address Line 2', 'City', 'State', 'Zipcode', 'Country', 'Email', 'Phone', 'Weight', 'Length', 'Width', 'Height', 'Reference Number'];
  const lines = rows.map((row) =>
    [
      row.name,
      row.line1,
      row.line2,
      row.city,
      row.state,
      row.postalCode,
      'US',
      row.email,
      row.phone,
      BOX.weightOz,
      BOX.length,
      BOX.width,
      BOX.height,
      row.orderId,
    ].map(cell).join(','),
  );
  return [header.join(','), ...lines].join('\n');
}

export function signupCsv(rows: Signup[]): string {
  const lines = rows.map((row) => [row.email, row.source, row.createdAt].map(cell).join(','));
  return ['Email,Source,Created', ...lines].join('\n');
}

function cell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}
