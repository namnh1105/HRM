import { test, expect } from '../../fixtures/hr.fixture';
import { createLeaveState, mockLeaveRequestsApi } from '../../helpers/leave-requests/api';
import { MOCK_LEAVES, viDate } from '../../helpers/leave-requests/data';

const URL_PATH = '/hr/leave-requests';

test.describe('TC11 - Trang Nghỉ phép', () => {
  // ─── TC11.8: Phê duyệt đơn nghỉ phép ─────────────────────────────────────────
  test('TC11.8.1 - Phê duyệt đơn nghỉ phép đang chờ thành công', async ({ page }) => {
    const state = createLeaveState();
    await mockLeaveRequestsApi(page, state);
    await page.goto(URL_PATH);

    const pending = page.locator('.stat-card', { hasText: 'Đang chờ duyệt' }).locator('.stat-value');
    const done = page.locator('.stat-card', { hasText: 'Đã xử lý' }).locator('.stat-value');
    await expect(pending).toHaveText('5');
    await expect(done).toHaveText('14');

    const row = page.locator('tbody tr', { hasText: 'Nguyễn Thị Mai' });
    await expect(row.locator('.badge-amber')).toHaveText('Chờ duyệt');

    const approve = page.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/leave-requests/lr-1/approve'));
    await row.getByRole('button', { name: 'Duyệt' }).click();
    expect((await approve).postDataJSON()).toEqual({ approved: true });

    await expect(page.locator('.toast-success')).toHaveText('Đã duyệt');
    await expect(row.locator('.badge-green')).toHaveText('Đã duyệt');
    await expect(pending).toHaveText('4');
    await expect(done).toHaveText('15');
    await expect(row.getByRole('button')).toHaveCount(0);
  });

  // ─── TC11.9: Từ chối đơn nghỉ phép ───────────────────────────────────────────
  test('TC11.9.1 - Từ chối đơn nghỉ phép đang chờ thành công', async ({ page }) => {
    const state = createLeaveState();
    await mockLeaveRequestsApi(page, state);
    await page.goto(URL_PATH);

    const pending = page.locator('.stat-card', { hasText: 'Đang chờ duyệt' }).locator('.stat-value');
    const done = page.locator('.stat-card', { hasText: 'Đã xử lý' }).locator('.stat-value');

    const row = page.locator('tbody tr', { hasText: 'Phạm Quốc Bảo' });
    await expect(row.locator('.badge-amber')).toHaveText('Chờ duyệt');

    const reject = page.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/leave-requests/lr-4/approve'));
    await row.getByRole('button', { name: 'Từ chối' }).click();
    expect((await reject).postDataJSON()).toEqual({ approved: false });

    await expect(page.locator('.toast-success')).toHaveText('Đã từ chối');
    await expect(row.locator('.badge-red')).toHaveText('Từ chối / Hủy');
    await expect(pending).toHaveText('4');
    await expect(done).toHaveText('15');
    await expect(row.getByRole('button')).toHaveCount(0);
  });

  test('TC11.9.2 - Kiểm tra ẩn nút hành động đối với các đơn đã xử lý', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    for (const name of ['Trần Văn Nam', 'Lê Hoàng Long']) {
      const row = page.locator('tbody tr', { hasText: name });
      await expect(row).toBeVisible();
      await expect(row.locator('td').last()).toBeEmpty();
      await expect(row.getByRole('button', { name: 'Duyệt' })).toHaveCount(0);
      await expect(row.getByRole('button', { name: 'Từ chối' })).toHaveCount(0);
    }
  });
});
