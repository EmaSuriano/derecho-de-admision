import { defineConfig, devices } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));
const port = Number(process.env.E2E_PORT ?? 4173);

/** One project per device and language: iPhone 16 Pro (touch viewport 393x852) and a 1280x800 desktop, each in es-AR and en. */
const surfaces = {
  iphone: { ...devices['iPhone 16 Pro'] },
  desktop: { browserName: 'webkit' as const, viewport: { width: 1280, height: 800 } },
};
const languages = { es: { lang: 'es' as const, locale: 'es-AR' }, en: { lang: 'en' as const, locale: 'en-US' } };

export default defineConfig({
  testDir: './specs',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : [['list']],
  use: { baseURL: `http://127.0.0.1:${port}`, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: 'node tests/e2e/support/serve.mjs',
    cwd: repoRoot,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env: { E2E_PORT: String(port) },
  },
  projects: Object.entries(surfaces).flatMap(([surface, device]) =>
    Object.entries(languages).map(([name, l]) => ({
      name: `${surface}-${name}`,
      use: { ...device, ...l },
    }))),
});
