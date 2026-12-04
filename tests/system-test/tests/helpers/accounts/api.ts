import { Page } from '@playwright/test';
import { MOCK_USERS } from './data';

export async function mockDefaultUsersApi(page: Page, users = MOCK_USERS, stats = { total: 15, active: 10, inactive: 3, deleted: 2 }) {
  await page.route('**/users/stats', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: stats }) })
  );
  await page.route('**/users?*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: users,
        pagination: { page: 0, size: 10, totalItems: users.length, totalPages: 2 },
      }),
    })
  );
  await page.route('**/users/*/roles', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) })
  );
}
