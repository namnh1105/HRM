import { Page } from '@playwright/test';

export const MOCK_STORES = [
  { id: 'store-1', name: 'Chi nhánh Hoàn Kiếm', code: 'STORE_HK', isActive: true },
  { id: 'store-2', name: 'Chi nhánh Quận 1', code: 'STORE_Q1', isActive: true },
  { id: 'store-empty', name: 'Chi nhánh Mới', code: 'STORE_NEW', isActive: true },
];

export const MOCK_EMPLOYEES_S1 = [
  { id: 'emp-1', fullName: 'Nguyễn Văn An', email: 'an@company.com' },
  { id: 'emp-2', fullName: 'Trần Thị Bình', email: 'binh@company.com' },
];

export const MOCK_EMPLOYEES_S2 = [
  { id: 'emp-3', fullName: 'Lê Hoàng Nam', email: 'nam@company.com' },
];

export async function mockAttendancesApi(
  page: Page,
  options?: {
    attendancesByStore?: Record<string, any[]>;
    employeesByStore?: Record<string, any[]>;
  }
) {
  const employeesByStore = options?.employeesByStore ?? {
    'store-1': MOCK_EMPLOYEES_S1,
    'store-2': MOCK_EMPLOYEES_S2,
    'store-empty': [],
  };

  const attendancesByStore = options?.attendancesByStore ?? {
    'store-1': [],
    'store-2': [],
    'store-empty': [],
  };

  await page.route('**/stores', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: MOCK_STORES }),
    });
  });

  await page.route('**/employees/store/**', async (route) => {
    const url = route.request().url();
    const match = url.match(/employees\/store\/([^/?]+)/);
    const storeId = match?.[1] ?? 'store-1';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: employeesByStore[storeId] ?? [] }),
    });
  });

  await page.route('**/attendances/store/*/history*', async (route) => {
    const url = route.request().url();
    const match = url.match(/attendances\/store\/([^/]+)\/history/);
    const storeId = match?.[1] ?? 'store-1';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: attendancesByStore[storeId] ?? [] }),
    });
  });
}
