import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { northstarDevApi } from './scripts/dev-api-plugin.mjs';

export default defineConfig({
  site: 'https://northstarcrate.com',
  output: 'static',
  devToolbar: { enabled: false },
  build: {
    inlineStylesheets: 'never',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/success') && !page.includes('/cancel') && !page.includes('/checkout') && !page.includes('/billing'),
    }),
  ],
  vite: {
    plugins: [northstarDevApi()],
  },
});
