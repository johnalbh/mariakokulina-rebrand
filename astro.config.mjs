import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';

// Static by default (marketing pages stay prerendered);
// only the booking API routes opt into on-demand via `export const prerender = false`.
export default defineConfig({
  site: 'https://mariakokulina.com',
  integrations: [react()],
  adapter: vercel({
    webAnalytics: { enabled: true },
  }),
  build: {
    assets: '_assets',
  },
});
