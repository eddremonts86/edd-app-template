import { expect, test, type Page } from '@playwright/test'
import { applyLanguage } from './utils/i18n'

const unique = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`

async function ensureUsersPageReady(page: Page) {
  const retryButton = page.getByRole('button', { name: /Retry|Reintentar|Prøv igen/i })
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (await retryButton.isVisible()) {
      await retryButton.click()
      await page.waitForTimeout(600)
      continue
    }
    break
  }
}

test.describe('Entities CRUD E2E', () => {
  test('creates, updates and deletes users', async ({ page }, testInfo) => {
    test.setTimeout(180000)

    test.skip(
      testInfo.project.name.includes('Mobile'),
      'CRUD full flow is validated on desktop projects only',
    )

    await applyLanguage(page, testInfo)

    const userName = unique('PW User')
    const updatedUserName = `${userName} Updated`
    const userEmail = `${userName.toLowerCase().replace(/\s+/g, '-')}@example.com`
    await page.goto('/dashboard/settings/users')
    await ensureUsersPageReady(page)

    const newUserButton = page.getByRole('button', {
      name: /New User|Nuevo Usuario|Ny Bruger/i,
    })
    await expect(newUserButton).toBeVisible({ timeout: 15000 })
    // The table renders only in the browser: once it is there the page is hydrated and the
    // button has its handler. A click on the server-rendered button would be lost.
    await expect(page.getByTestId('table-count')).toBeVisible({ timeout: 30000 })
    await newUserButton.click()

    const form = page.getByRole('dialog')
    const userNameInput = form.getByLabel(/^(Name|Nombre|Navn)/i)
    await expect(userNameInput).toBeVisible({ timeout: 15000 })
    await userNameInput.fill(userName)

    const userEmailInput = form.getByLabel(/^(Email|Correo|E-mail)/i)
    await expect(userEmailInput).toBeVisible({ timeout: 15000 })
    await userEmailInput.fill(userEmail)

    const saveUserButton = page.getByRole('button', { name: /Save|Guardar|Gem/i }).first()
    await expect(saveUserButton).toBeVisible({ timeout: 10000 })
    await saveUserButton.click()

    await expect
      .poll(async () => page.locator('tr').filter({ hasText: userName }).count(), {
        timeout: 20000,
      })
      .toBeGreaterThan(0)

    const userRow = page.locator('tr').filter({ hasText: userName }).first()
    await userRow.getByRole('button', { name: /^(Edit|Editar|Rediger)$/i }).click()

    await expect(userNameInput).toHaveValue(userName, { timeout: 15000 })
    await userNameInput.fill(updatedUserName)
    await form
      .getByRole('button', { name: /Save|Guardar|Gem/i })
      .first()
      .click()

    await expect
      .poll(async () => page.locator('tr').filter({ hasText: updatedUserName }).count(), {
        timeout: 20000,
      })
      .toBeGreaterThan(0)

    const updatedUserRow = page.locator('tr').filter({ hasText: updatedUserName }).first()
    await updatedUserRow.getByRole('button', { name: /^(Delete|Eliminar|Slet)$/i }).click()

    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /Delete|Eliminar|Slet/i })
      .click()

    await expect
      .poll(async () => page.locator('tr').filter({ hasText: updatedUserName }).count(), {
        timeout: 20000,
      })
      .toBe(0)
  })
})
