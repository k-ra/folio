import type { Page } from '@playwright/test'

/** Starts a story of its own and turns its first line into one kind of block. */
export async function newBlock(page: Page, kind: 'image' | 'graphic' | 'chart') {
  await page.goto('/')
  await page.getByRole('button', { name: 'New Story', exact: true }).click()
  await page.getByPlaceholder('Begin.', { exact: true }).click()
  await page.getByTitle(/^Add a block/).click()
  await page.getByRole('button', { name: kind, exact: true }).click()
  return page.locator('.magic-block').first()
}
