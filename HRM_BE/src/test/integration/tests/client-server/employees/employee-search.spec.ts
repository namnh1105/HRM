import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';

test.describe('TC03.4 - Tìm kiếm, lọc và phân trang danh sách nhân sự', () => {
  test('TC03.4.1 - Tìm kiếm nhân viên theo từ khóa (Tên / Email)', async ({ page, employeePage }) => {
    await employeePage.goto();

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/v1/employees/search') && r.url().includes('keyword=An')
      ),
      employeePage.table.search('Tìm tên, email...', 'An'),
    ]);

    expect(res.status()).toBe(200);
  });

  test('TC03.4.2 - Lọc danh sách nhân viên theo trạng thái (Filter Pills)', async ({
    employeePage,
  }) => {
    await employeePage.goto();
    await employeePage.table.waitVisible();
    await employeePage.table.clickFilterPill('Đang làm');

    const count = await employeePage.table.rows.count();
    if (count > 0 && !(await employeePage.table.firstRow().textContent())?.includes('Không')) {
      await expect(employeePage.table.firstRow().locator('.badge-green')).toBeVisible();
    }
  });

  test('TC03.4.3 - Phân trang danh sách nhân viên khi vượt quá PageSize', async ({
    authApi,
    employeeApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const res = await employeeApi.list(accessToken, 1, 10);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.pagination).toBeTruthy();
    expect(Array.isArray(body.data)).toBe(true);
  });
});
