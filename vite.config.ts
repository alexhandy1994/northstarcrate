import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { northstarDevApi } from './scripts/dev-api-plugin.mjs';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    northstarDevApi() as never,
    {
      name: 'billing-route',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url === '/billing' || req.url?.startsWith('/billing?')) req.url = '/billing.html';
          next();
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        billing: 'billing.html',
      },
    },
  },
});
