import { expect, Locator, Page, Request } from '@playwright/test';

export const EMPLOYEE_PAGE = '/hr/employees';

export function getEmployeeDetailsModal(page: Page): Locator {
  return page.locator('.modal-wide').filter({ hasText: 'Chi tiết nhân viên' }).first();
}

export function getTopModal(page: Page, title: string): Locator {
  return page.locator(`.modal:has(> .modal-header > .modal-title:text-is(${JSON.stringify(title)}))`).last();
}

export function getField(modal: Locator, label: string): Locator {
  const group = modal.locator('.field-group').filter({ hasText: label });
  return group.locator('input, select, textarea').first();
}

export async function openEmployeeDetails(page: Page, fullName = 'Trần Thị Mai'): Promise<Locator> {
  const row = page.locator('tbody tr').filter({ hasText: fullName });
  await row.getByRole('button', { name: 'Xem' }).click();
  const modal = getEmployeeDetailsModal(page);
  await modal.waitFor({ state: 'visible' });
  return modal;
}

export async function openEmployeeTab(modal: Locator, label: string): Promise<void> {
  await modal.getByRole('button', { name: label, exact: true }).click();
}

export async function expectNoApiRequest(
  page: Page,
  method: string,
  pathSuffix: string,
  action: () => Promise<unknown>
): Promise<void> {
  let matchedRequestUrl: string | null = null;
  const onRequest = (candidate: Request) => {
    if (
      candidate.method() === method &&
      new URL(candidate.url()).pathname.endsWith(pathSuffix)
    ) {
      matchedRequestUrl = candidate.url();
    }
  };

  page.on('request', onRequest);
  try {
    await action();
    await page.waitForTimeout(300);
  } finally {
    page.off('request', onRequest);
  }

  expect(matchedRequestUrl).toBeNull();
}
