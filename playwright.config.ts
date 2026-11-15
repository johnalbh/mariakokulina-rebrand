// Tests de extremo a extremo en navegador real (Playwright): tests/e2e/*.spec.ts → `npm run test:e2e`.
// Arranca su propio `astro dev` en un puerto aparte (sin claves: Stripe en modo simulado, álbumes y textos
// en el almacén local, contraseña del panel «admin»). Los tests que guardan interceptan la petición: no
// escriben en content/ ni en src/data/.
// Primera vez: `npx playwright install chromium`.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4410;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    env: { E2E: '1' },
    url: `http://localhost:${PORT}/es/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
