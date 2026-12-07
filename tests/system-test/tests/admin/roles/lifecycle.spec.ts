import { test, expect } from '../../fixtures/admin.fixture';
import { mockRolesApi } from '../../helpers/roles/api';
import { DEFAULT_PERMISSIONS, DEFAULT_ROLES } from '../../helpers/roles/data';
import { getPermModal, getRoleModal, getRowByCode, getStatCard } from '../../helpers/roles/page';

test.describe('TC04 - Trang Quản lý vai trò (Role Management)', () => {
  // ─── TC04.11: Vô hiệu hóa role ───────────────────────────────────────────────
  test('TC04.11.1 - Vô hiệu hóa vai trò đang hoạt động thành công', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    const toggleBtn = page.locator('#toggle-role-r4');
    await expect(toggleBtn).toHaveAttribute('title', 'Khóa');
    await toggleBtn.click();

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã vô hiệu hóa' })).toBeVisible();
    await expect(
      getRowByCode(page, 'LEAD').locator('.badge.badge-amber', { hasText: 'Vô hiệu' })
    ).toBeVisible();
    await expect(page.locator('#toggle-role-r4')).toHaveAttribute('title', 'Mở khóa');
  });

  // ─── TC04.12: Kích hoạt role ─────────────────────────────────────────────────
  test('TC04.12.1 - Kích hoạt vai trò đang bị vô hiệu hóa thành công', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    const toggleBtn = page.locator('#toggle-role-r5');
    await expect(toggleBtn).toHaveAttribute('title', 'Mở khóa');
    await toggleBtn.click();

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã kích hoạt' })).toBeVisible();
    await expect(
      getRowByCode(page, 'ROLE_LOCKED').locator('.badge.badge-green', { hasText: 'Hoạt động' })
    ).toBeVisible();
    await expect(page.locator('#toggle-role-r5')).toHaveAttribute('title', 'Khóa');
  });

  // ─── TC04.13: Xóa role (Xóa mềm) ─────────────────────────────────────────────
  test('TC04.13.1 - Hiển thị hộp thoại xác nhận khi nhấn nút Xóa role', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    let dialogMessage = '';
    page.once('dialog', async (dialog) => {
      dialogMessage = dialog.message();
      await dialog.dismiss();
    });

    await page.click('#delete-role-r4');
    expect(dialogMessage).toBe('Xóa role "Nhóm trưởng chuyên môn"?');
  });

  test('TC04.13.2 - Hủy bỏ thao tác xóa khi nhấn Cancel trên hộp thoại', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    page.once('dialog', async (dialog) => {
      await dialog.dismiss();
    });

    await page.click('#delete-role-r4');
    await expect(
      getRowByCode(page, 'LEAD').locator('.badge.badge-green', { hasText: 'Hoạt động' })
    ).toBeVisible();
  });

  test('TC04.13.3 - Xác nhận xóa mềm vai trò thành công', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('1');

    page.once('dialog', async (dialog) => {
      await dialog.accept();
    });

    await page.click('#delete-role-r4');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã xóa role' })).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('2');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await expect(
      getRowByCode(page, 'LEAD').locator('.badge.badge-red', { hasText: 'Đã xóa' })
    ).toBeVisible();
  });

  // ─── TC04.14: Khôi phục role đã xóa ──────────────────────────────────────────
  test('TC04.14.1 - Khôi phục role đã bị xóa thành công', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('1');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await page.click('#restore-role-r6');

    await expect(
      page.locator('.toast.toast-success', { hasText: 'Đã khôi phục role' })
    ).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('0');

    await page.getByRole('button', { name: 'Hoạt động', exact: true }).click();
    await expect(
      getRowByCode(page, 'ROLE_REMOVED').locator('.badge.badge-green', { hasText: 'Hoạt động' })
    ).toBeVisible();
  });
});
