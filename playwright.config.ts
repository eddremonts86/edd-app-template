import { defineConfig, devices } from '@playwright/test'

const languages = ['en', 'es', 'dk'] as const

const languageLocales: Record<(typeof languages)[number], string> = {
  en: 'en-US',
  es: 'es-ES',
  dk: 'da-DK',
}

const baseProjects = [
  {
    name: 'chromium',
    use: { ...devices['Desktop Chrome'] },
  },
  {
    name: 'firefox',
    use: { ...devices['Desktop Firefox'] },
  },
  {
    name: 'webkit',
    use: { ...devices['Desktop Safari'] },
  },
  {
    name: 'Mobile Chrome',
    use: { ...devices['Pixel 5'] },
  },
  {
    name: 'Mobile Safari',
    use: { ...devices['iPhone 12'] },
  },
]

// E2E_PORT runs the suite next to a dev server that already holds 2999.
const port = process.env.E2E_PORT ?? '2999'
const baseURL = `http://localhost:${port}`

/**
 * See https://playwright.dev/docs/test-configuration.
 */
// Browsers come from the shared Playwright server in actives/.infra (ws://127.0.0.1:3340/, same
// version as @playwright/test here). CI, or PW_LOCAL_BROWSERS=1, launches local browsers instead.
const sharedBrowsers =
  process.env.CI || process.env.PW_LOCAL_BROWSERS === '1'
    ? undefined
    : {
        wsEndpoint: process.env.PW_WS_ENDPOINT ?? 'ws://127.0.0.1:3340/',
        exposeNetwork: '<loopback>',
      }

export default defineConfig({
  // Remote browsers fetch Vite's unbundled dev modules through the server's tunnel: pages load about
  // twice as slowly (1.9 s vs 0.9 s measured), so assertions get three times Playwright's 5 s default.
  expect: { timeout: sharedBrowsers ? 15_000 : 5_000 },
  testDir: './tests/e2e',
  testIgnore: [
    '**/auth.local.spec.ts',
    '**/auth.logout.local.spec.ts',
    '**/auth.signup.local.spec.ts',
    '**/auth.approval.local.spec.ts',
  ],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : sharedBrowsers ? 4 : undefined, // 4: the shared server and its tunnel saturate above that
  reporter: 'html',
  use: {
    connectOptions: sharedBrowsers,
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: baseProjects.flatMap((project) =>
    languages.map((language) => ({
      name: `${project.name}-${language}`,
      metadata: {
        language,
      },
      use: {
        ...project.use,
        locale: languageLocales[language],
      },
    })),
  ),

  webServer: {
    command:
      'SKIP_AUTH=true VITE_SKIP_AUTH=true TEST_USER_ID=user_e2e_local VITE_TEST_USER_ID=user_e2e_local VITE_E2E=true ' +
      `pnpm exec vp dev --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120 * 1000,
  },
})
