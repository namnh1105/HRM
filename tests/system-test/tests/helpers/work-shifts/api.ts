import type { Page } from '@playwright/test';
import { DEFAULT_STATS, MOCK_SHIFTS, type WorkShift, type WorkShiftStats } from './data';

export async function mockWorkShiftsApi(
  page: Page,
  shifts: WorkShift[] = MOCK_SHIFTS,
  stats: WorkShiftStats | null = DEFAULT_STATS,
  pagination = { page: 0, size: 10, totalItems: shifts.length, totalPages: 1 }
) {
  await page.route('**/work-shifts/stats', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: stats }),
    });
  });

  await page.route('**/work-shifts?*', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: shifts, pagination }),
      });
    } else {
      await route.continue();
    }
  });
}
