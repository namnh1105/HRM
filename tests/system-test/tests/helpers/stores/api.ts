import { Page } from '@playwright/test';
import { MOCK_STORES } from './data';

export async function mockStoresApi(page: Page, stores: any[] | null = MOCK_STORES) {
  await page.route('**/stores', async (route) => {
    if (route.request().resourceType() === 'document') return route.continue();
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: stores }),
      });
    } else {
      await route.continue();
    }
  });
}
