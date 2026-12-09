import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';

test.describe('TC06.4 - Lọc và theo dõi trạng thái đơn nghỉ phép', () => {
  test('TC06.4.1 - Tải danh sách đơn nghỉ phép phân trang trên Web', async ({ page, leavePage }) => {
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes('/api/v1/leave-requests') &&
          !r.url().includes('/stats') &&
          r.request().method() === 'GET' &&
          r.status() === 200
      ),
      leavePage.goto(),
    ]);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
    await expect(page.getByText('Tổng đơn nghỉ')).toBeVisible();
  });

  test('TC06.4.2 - Lọc đơn nghỉ phép theo tab trạng thái (FilterPills)', async ({ page, leavePage }) => {
    await leavePage.goto();

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/v1/leave-requests') && r.url().includes('status=PENDING')
      ),
      leavePage.table.clickFilterPill('Chờ duyệt'),
    ]);

    expect(res.status()).toBe(200);
  });

  test('TC06.4.3 - Tìm kiếm đơn nghỉ phép theo Tên nhân viên hoặc Lý do', async ({ leavePage }) => {
    await leavePage.goto();
    const input = await leavePage.table.search('Tìm tên, lý do...', 'nghỉ');
    await expect(input).toHaveValue('nghỉ');
  });
});
