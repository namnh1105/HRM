import { test, expect } from '../../fixtures/admin.fixture';
import { mockDefaultUsersApi } from '../../helpers/accounts/api';
import { MOCK_USERS } from '../../helpers/accounts/data';

test.describe('TC03 - Trang Tài khoản', () => {
  // ─── TC03.1: Giao diện ───────────────────────────────────────────────────────
  test('TC03.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Quản lý tài khoản', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.goto('/admin/accounts');

    await expect(page.locator('.page-title')).toHaveText('Quản lý tài khoản');
    await expect(page.locator('.page-subtitle')).toHaveText('Quản lý người dùng và vai trò hệ thống');
    await expect(page.locator('#add-user-btn')).toBeVisible();
    await expect(page.locator('.stat-card')).toHaveCount(4);
    await expect(page.getByPlaceholder('Tìm email, tên, role…')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  // ─── TC03.2 - TC03.5: 4 Thẻ thống kê ─────────────────────────────────────────
  test('TC03.2.1 & TC03.3.1 & TC03.4.1 & TC03.5.1 - Hiển thị đúng 4 thẻ thống kê khi có dữ liệu', async ({ page }) => {
    await mockDefaultUsersApi(page, MOCK_USERS, { total: 15, active: 10, inactive: 3, deleted: 2 });
    await page.goto('/admin/accounts');

    await expect(page.locator('.stat-card', { hasText: 'Số lượng tài khoản' }).locator('.stat-value')).toHaveText('15');
    await expect(page.locator('.stat-card', { hasText: 'Đang hoạt động' }).locator('.stat-value')).toHaveText('10');
    await expect(page.locator('.stat-card', { hasText: 'Không hoạt động' }).locator('.stat-value')).toHaveText('3');
    await expect(page.locator('.stat-card', { hasText: 'Đã xóa' }).locator('.stat-value')).toHaveText('2');
  });

  test('TC03.2.2 & TC03.3.2 & TC03.4.2 & TC03.5.2 - Hiển thị giá trị mặc định khi API stats trả về null', async ({ page }) => {
    await page.route('**/users/stats', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: null }) })
    );
    await page.route('**/users?*', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [], pagination: { page: 0, size: 10, totalItems: 0, totalPages: 1 } }) })
    );
    await page.goto('/admin/accounts');

    await expect(page.locator('.stat-card', { hasText: 'Số lượng tài khoản' }).locator('.stat-value')).toHaveText(/^(0|—)$/);
    await expect(page.locator('.stat-card', { hasText: 'Đang hoạt động' }).locator('.stat-value')).toHaveText(/^(0|—)$/);
    await expect(page.locator('.stat-card', { hasText: 'Không hoạt động' }).locator('.stat-value')).toHaveText(/^(0|—)$/);
    await expect(page.locator('.stat-card', { hasText: 'Đã xóa' }).locator('.stat-value')).toHaveText(/^(0|—)$/);
  });
});
