import { expect, test } from '@playwright/test'
import {
  createAuthCredentials,
  expectDashboard,
  provisionAccount,
  signInInBrowser,
} from './utils/auth-local'

const defaultAdminCredentials = {
  email: process.env.DEFAULT_ADMIN_EMAIL ?? 'admin@example.com',
  password: process.env.DEFAULT_ADMIN_PASSWORD ?? 'Passw0rd!234',
}

test.describe.serial('local auth journey', () => {
  test('opens /auth and exposes sign-in/sign-up tabs', async ({ page }) => {
    await page.goto('/auth')

    await expect(page).toHaveURL(/\/auth$/)
    await expect(page.getByTestId('auth-tab-sign-in')).toBeVisible()
    await expect(page.getByTestId('auth-tab-sign-up')).toBeVisible()
  })

  test('switches from sign-in to sign-up and reveals the registration form', async ({ page }) => {
    await page.goto('/auth')

    await page.getByTestId('auth-tab-sign-up').click()

    await expect(page.locator('#sign-up-name')).toBeVisible()
    await expect(page.locator('#sign-up-email')).toBeVisible()
    await expect(page.locator('#sign-up-password')).toBeVisible()
  })

  test('signs in with default seeded admin from .env and reaches the dashboard', async ({
    page,
  }) => {
    await page.goto('/auth')
    await expect(page).toHaveURL(/\/auth$/)
    await page.getByTestId('auth-input-sign-in-email').fill(defaultAdminCredentials.email)
    await page.getByTestId('auth-input-sign-in-password').fill(defaultAdminCredentials.password)
    await page.getByTestId('auth-submit-sign-in').click()
    // The form is a real POST: going elsewhere before it lands cancels the sign-in.
    await page.waitForURL(/\/dashboard$/)
    await expectDashboard(page)

    // An administrator of the app too, not only of the sign-in: the section is admin only.
    await page.goto('/dashboard/settings')
    await expect(page.getByRole('button', { name: 'Advanced' })).toBeVisible()
  })

  test('redirects authenticated users away from /auth', async ({ page, request }) => {
    const redirectCredentials = createAuthCredentials('redirect')

    await provisionAccount(request, redirectCredentials)

    await page.goto('/auth')
    await signInInBrowser(page, redirectCredentials)
    await expectDashboard(page)

    await page.goto('/auth')

    await expect(page).toHaveURL(/\/dashboard$/)
  })

  // This suite runs with no mail service, so nothing could deliver a reset link.
  test('says no email can be sent instead of claiming one was', async ({ page }) => {
    await page.goto('/auth?tab=forgot-password')

    await expect(page.getByText('no mail service set up')).toBeVisible()
    await expect(page.locator('#reset-email')).toHaveCount(0)
  })

  test('rejects a reset page reached without a valid link', async ({ page }) => {
    await page.goto('/auth/reset-password?error=INVALID_TOKEN')

    await expect(page.locator('input[type="password"]')).toHaveCount(0)
    await expect(page.getByRole('status')).toBeVisible()
    await page.locator('a[href="/auth?tab=forgot-password"]').click()

    await expect(page).toHaveURL(/tab=forgot-password/)
  })
})
