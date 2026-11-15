/// <reference types="vitest/config" />
// Tests unitarios y de integración (Vitest). Usa la config de Vite de Astro: import.meta.glob de content/,
// import.meta.env, módulos astro:* y el Container API para renderizar componentes .astro.
//   npm test               · una pasada
//   npm run test:watch     · en modo vigilancia
//   npm run test:coverage  · con cobertura (coverage/)
// Los tests de navegador real (Playwright) van aparte: tests/e2e, `npm run test:e2e`.
// Los de DOM declaran su entorno arriba del archivo: `// @vitest-environment happy-dom`.
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    environment: 'node',
    setupFiles: ['tests/setup.ts'],
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx,astro}', 'scripts/**/*.mjs'],
      exclude: ['src/env.d.ts', '**/*.d.ts'],
      reporter: ['text-summary', 'html'],
    },
  },
});
