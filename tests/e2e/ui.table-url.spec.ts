import { type Page, expect, test } from '@playwright/test'

/** The search box, and the first filter after the search mode picker. */
const controls = (page: Page) => ({
  search: page.locator('main').getByRole('searchbox'),
  filter: page.locator('main').getByRole('combobox').nth(1),
})

const tables = [
  { path: '/dashboard/users', param: 'roleKey=user' },
  { path: '/dashboard/contact-messages', param: 'status=new' },
]

test.describe('Table state in the URL', () => {
  for (const { path, param } of tables) {
    test(`search and filter survive a reload and going back on ${path}`, async ({ page }) => {
      // Three full loads of an unbundled dev server: more than one page's worth of time.
      test.slow()
      // Idle, not just rendered: a click or a key before hydration does a different thing.
      await page.goto(path, { waitUntil: 'networkidle' })
      const { search, filter } = controls(page)

      // Hydration can still trail the network on a busy machine, so try until the URL has it.
      await expect(async () => {
        await search.fill('')
        await search.fill('ann')
        await expect(page).toHaveURL(/[?&]q=ann/, { timeout: 2000 })
      }).toPass({ timeout: 30_000 })
      await filter.click()
      const option = page.getByRole('option').nth(1)
      const chosen = (await option.textContent())!
      await option.click()
      await expect(page).toHaveURL(new RegExp(`[?&]${param}`))

      const restored = async () => {
        await expect(search).toHaveValue('ann')
        await expect(filter).toHaveText(chosen)
        await expect(page).toHaveURL(new RegExp(`[?&]${param}`))
      }

      await page.reload({ waitUntil: 'networkidle' })
      await restored()

      // Leave through the app's own menu, which keeps the document, and come back. Phones
      // have the menu behind a button.
      const help = page.locator('a[href="/dashboard/help"]:visible')
      if (!(await help.count())) await page.locator('main [data-sidebar="trigger"]').click()
      await help.click()
      await expect(page).toHaveURL(/\/dashboard\/help$/)
      // The menu of a phone stays open over the page once something is picked.
      await page.keyboard.press('Escape')
      await page.goBack()
      await restored()
    })
  }

  test('the AI configuration tab survives a reload', async ({ page }) => {
    test.slow()
    await page.goto('/dashboard/settings/ia_config', { waitUntil: 'networkidle' })
    const tab = page.locator('main').getByRole('tab').nth(1)

    await expect(async () => {
      await tab.click()
      await expect(page).toHaveURL(/[?&]tab=configurations/, { timeout: 2000 })
    }).toPass({ timeout: 30_000 })

    await page.reload()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
  })
})
