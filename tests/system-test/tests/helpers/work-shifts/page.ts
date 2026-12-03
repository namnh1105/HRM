import type { Page } from '@playwright/test';

export function getModal(page: Page) {
  return page.locator('.modal');
}

export function getModalInputByLabel(page: Page, labelText: string) {
  return page
    .locator('.modal .field-group', { has: page.locator('.field-label', { hasText: labelText }) })
    .locator('input, textarea');
}
