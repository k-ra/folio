import type { Locator } from '@playwright/test'
import { test, expect, type Page } from './fixtures'

/** Exercise the transparent padding, where a human click used to miss the tiny glyph. */
async function pressEdge(page: Page, button: Locator, touch: boolean) {
  await expect(button).toBeVisible()
  const box = (await button.boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(44)
  expect(box.height).toBeGreaterThanOrEqual(44)
  expect(await button.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return [[4, 4], [r.width - 4, 4], [4, r.height - 4], [r.width - 4, r.height - 4]]
      .every(([x, y]) => document.elementFromPoint(r.left + x, r.top + y)?.closest('button') === el)
  })).toBe(true)
  const x = box.x + box.width - 4, y = box.y + box.height - 4
  if (touch) await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
}

test.use({ hasTouch: true })
for (const width of [1440, 1101, 390, 320]) {
  test(`drawer controls accept edge clicks and taps at ${width}px`, async ({ page }) => {
    const touch = width < 400
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/?qa=essay')
    const openChat = page.getByRole('button', { name: 'Open chat', exact: true })
    await openChat.click()
    await pressEdge(page, page.getByRole('button', { name: 'INDEX', exact: true }), touch)
    const editor = page.getByRole('textbox', { name: 'Index', exact: true })
    await expect(editor).toBeVisible()
    await editor.fill('Keep this while changing views.')
    await pressEdge(page, page.getByRole('button', { name: 'CHAT', exact: true }), touch)
    await expect(editor).toBeHidden()
    await pressEdge(page, page.getByRole('button', { name: 'INDEX', exact: true }), touch)
    await expect(editor).toHaveText('Keep this while changing views.')
    if (!touch) {
      await pressEdge(page, page.getByRole('button', { name: 'Show chat and index side by side' }), false)
      await expect(page.locator('.writing-page')).toHaveClass(/index-workspace/)
      await pressEdge(page, page.getByRole('button', { name: 'Close index', exact: true }), false)
      await expect(page.locator('.writing-page')).not.toHaveClass(/index-workspace/)
    }
    await page.screenshot({ path: test.info().outputPath(`drawer-targets-${width}.png`) })
    await pressEdge(page, page.getByRole('button', { name: 'Close chat panel', exact: true }), touch)
    await expect(page.locator('.panel-slot')).toHaveAttribute('aria-hidden', 'true')
    await openChat.click()
    await expect(page.locator('.panel-slot')).toHaveAttribute('aria-hidden', 'false')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}
