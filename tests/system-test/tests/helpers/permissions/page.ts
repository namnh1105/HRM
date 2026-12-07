import { expect, type Page } from '@playwright/test';

export function getStatCard(page: Page, label: string) {
  return page.locator('.stat-card').filter({
    has: page.locator('.stat-label', { hasText: new RegExp(`^${label}$`) }),
  });
}

export function getPermModal(page: Page) {
  return page.locator('.modal');
}

export function getAllResourceGroups(page: Page) {
  return page.locator('.table-card div').filter({
    has: page.locator(':scope > div[style*="cursor: pointer"] > span.badge.badge-gray'),
  });
}

export function getResourceGroup(page: Page, resource: string) {
  return page.locator('.table-card div').filter({
    has: page
      .locator(':scope > div[style*="cursor: pointer"]')
      .filter({ has: page.locator(':scope > span', { hasText: new RegExp(`^${resource}$`) }) }),
  });
}

export function getResourceHeader(page: Page, resource: string) {
  return getResourceGroup(page, resource).locator(':scope > div').first();
}

export async function ensureResourceExpanded(page: Page, resource: string) {
  const group = getResourceGroup(page, resource);
  await expect(group).toBeVisible();
  const table = group.locator(':scope > table');
  if ((await table.count()) === 0) {
    await getResourceHeader(page, resource).click();
    await expect(table).toBeVisible();
  }
  return group;
}

export function getRowByCode(page: Page, code: string) {
  const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.locator('tbody tr').filter({
    has: page.locator('td:first-child code', { hasText: new RegExp(`^${escaped}$`) }),
  });
}
