import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const skip = new Set(['node_modules', 'dist', '.git', '.astro', '.wrangler']);
const extensions = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.astro', '.css', '.md', '.svg', '.json', '.html', '.toml', '.txt', '.example']);
const pattern = /(?:sk|rk)_(?:live|test)_[0-9A-Za-z]|whsec_[0-9A-Za-z]{8,}/;

function walk(dir, hits) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, hits);
      continue;
    }
    if (!extensions.has(path.extname(entry.name))) continue;
    const text = fs.readFileSync(full, 'utf8');
    if (pattern.test(text)) hits.push(path.relative(root, full));
  }
}

const hits = [];
walk(root, hits);
if (hits.length) {
  console.error(`Possible Stripe secret in:\n${hits.map((file) => `- ${file}`).join('\n')}`);
  process.exit(1);
}
