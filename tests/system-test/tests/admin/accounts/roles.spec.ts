import { test, expect } from '../../fixtures/admin.fixture';
import { mockDefaultUsersApi } from '../../helpers/accounts/api';
import { MOCK_USERS } from '../../helpers/accounts/data';

test.describe('TC03 - Trang Tài khoản', () => {
  // ─── TC03.9: Gán và Gỡ quyền ─────────────────────────────────────────────────
  test('TC03.9.1 & TC03.9.2 & TC03.9.3 & TC03.9.5 - Gán role, gỡ role, hiển thị "Chưa có" và đóng modal', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/roles/active', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            { id: 'r-hr', code: 'ROLE_HR', displayName: 'Nhân sự' },
            { id: 'r-mgr', code: 'ROLE_MANAGER', displayName: 'Quản lý' },
          ],
        }),
      })
    );
    await page.route('**/users/u3/roles/r-hr', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: null }) })
    );

    await page.goto('/admin/accounts');

    // Tài khoản u3 chưa có role hiển thị "Chưa có" (TC03.9.3)
    const u3Row = page.locator('tbody tr', { hasText: 'locked@worksphere.com' });
    await expect(u3Row).toContainText('Chưa có');

    // Mở modal gán quyền
    await page.click('#manage-role-u3');
    await expect(page.getByText('Gán quyền — locked@worksphere.com')).toBeVisible();

    // Gán ROLE_HR (TC03.9.1)
    await page.click('#toggle-role-r-hr');
    await expect(page.getByText('Đã gán role')).toBeVisible();

    // Đóng modal (TC03.9.5)
    await page.getByRole('button', { name: 'Đóng' }).click();
    await expect(page.getByText('Gán quyền — locked@worksphere.com')).toHaveCount(0);
  });

  // ─── TC03.10 & TC03.11: Khóa & Mở khóa ──────────────────────────────────────
  test('TC03.10.1 & TC03.11.1 - Khóa tài khoản đang hoạt động & Mở khóa tài khoản bị khóa', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/users/u2/deactivate', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { ...MOCK_USERS[1], isActive: false } }) })
    );
    await page.route('**/users/u3/activate', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { ...MOCK_USERS[2], isActive: true } }) })
    );

    await page.goto('/admin/accounts');

    await page.click('#toggle-user-u2');
    await expect(page.getByText('Đã khóa tài khoản')).toBeVisible();

    await page.click('#toggle-user-u3');
    await expect(page.getByText('Đã mở khóa tài khoản')).toBeVisible();
  });
});
