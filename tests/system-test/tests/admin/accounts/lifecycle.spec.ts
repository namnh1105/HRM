import { test, expect } from '../../fixtures/admin.fixture';
import { mockDefaultUsersApi } from '../../helpers/accounts/api';
import { MOCK_USERS } from '../../helpers/accounts/data';

test.describe('TC03 - Trang Tài khoản', () => {
  // ─── TC03.12: Xóa mềm ────────────────────────────────────────────────────────
  test('TC03.12.1 & TC03.12.2 & TC03.12.3 - Modal xác nhận xóa, hủy xóa và xác nhận xóa mềm', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/users/u2', (route) => {
      if (route.request().method() === 'DELETE') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: null }) });
      }
      return route.continue();
    });

    await page.goto('/admin/accounts');

    // Mở modal và hủy xóa (TC03.12.1 & TC03.12.2)
    await page.click('#delete-u2');
    await expect(page.getByText('Bạn có chắc muốn xóa tài khoản "hr1@worksphere.com"? Thao tác này có thể khôi phục.')).toBeVisible();
    await page.getByRole('button', { name: 'Hủy' }).click();
    await expect(page.locator('#confirm-action-btn')).toHaveCount(0);

    // Xác nhận xóa mềm (TC03.12.3)
    await page.click('#delete-u2');
    await page.click('#confirm-action-btn');
    await expect(page.getByText('Đã xóa tài khoản')).toBeVisible();
  });

  // ─── TC03.13: Khôi phục tài khoản ────────────────────────────────────────────
  test('TC03.13.1 - Khôi phục tài khoản đã bị xóa thành công', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/users/u4/restore', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: null }) })
    );

    await page.goto('/admin/accounts');
    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await page.click('#restore-u4');

    await expect(page.getByText('Đã khôi phục tài khoản')).toBeVisible();
  });

  // ─── TC03.14: Xóa vĩnh viễn ──────────────────────────────────────────────────
  test('TC03.14.1 & TC03.14.2 & TC03.14.3 - Cảnh báo xóa vĩnh viễn, hủy và xác nhận xóa vĩnh viễn', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/users/u4/permanent', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: null }) })
    );

    await page.goto('/admin/accounts');
    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();

    // Mở modal và hủy (TC03.14.1 & TC03.14.3)
    await page.click('#perm-delete-u4');
    await expect(page.getByText('Tài khoản "tester10@worksphere.com" sẽ bị xóa VĨNH VIỄN và không thể khôi phục!')).toBeVisible();
    await page.getByRole('button', { name: 'Hủy' }).click();
    await expect(page.locator('#confirm-action-btn')).toHaveCount(0);

    // Xác nhận xóa vĩnh viễn (TC03.14.2)
    await page.click('#perm-delete-u4');
    await page.click('#confirm-action-btn');
    await expect(page.getByText('Đã xóa vĩnh viễn')).toBeVisible();
  });
});
