import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import keystatic from '@keystatic/astro';

// Static by default (marketing pages stay prerendered);
// only the booking/admin API routes and Keystatic (/keystatic, /api/keystatic) run on demand.
export default defineConfig({
  site: 'https://mariakokulina.com',
  integrations: [react(), keystatic()],
  adapter: vercel({
    webAnalytics: { enabled: true },
  }),
  build: {
    assets: '_assets',
  },
  vite: {
    // @keystatic/astro/api importa el módulo virtual `astro:env/server`, que el pre-empaquetado
    // de dependencias de Vite (solo en `astro dev`) no sabe resolver: se sirve sin pre-empaquetar.
    // Las de Keystatic se pre-empaquetan al arrancar: si Vite las descubre tarde, invalida su caché
    // y el panel /keystatic se queda en blanco (504 «Outdated Optimize Dep») hasta reiniciar.
    optimizeDeps: {
      exclude: ['@keystatic/astro/api'],
      include: ['@keystatic/core', '@keystatic/core/ui', '@keystatic/astro/ui'],
    },
  },
});
