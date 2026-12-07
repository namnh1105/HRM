import type { Page } from '@playwright/test';

export function getStatCard(page: Page, label: string) {
  return page.locator('.stat-card').filter({
    has: page.locator('.stat-label', { hasText: new RegExp(`^${label}$`) }),
  });
}

export function getRoleModal(page: Page) {
  return page.locator('.modal').filter({ has: page.locator('#role-code-input') });
}

export function getPermModal(page: Page) {
  return page.locator('.modal.modal-wide');
}

export function getRowByCode(page: Page, code: string) {
  const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.locator('tbody tr').filter({
    has: page.locator('td:first-child code', { hasText: new RegExp(`^${escaped}$`) }),
  });
}
