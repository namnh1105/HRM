import { test, expect } from '../../fixtures/admin.fixture';
import { mockPermissionsApi } from '../../helpers/permissions/api';
import { DEFAULT_PERMISSIONS } from '../../helpers/permissions/data';
import {
  ensureResourceExpanded,
  getAllResourceGroups,
  getPermModal,
  getResourceGroup,
  getResourceHeader,
  getRowByCode,
  getStatCard,
} from '../../helpers/permissions/page';

test.describe('TC05 - Trang Quản lý quyền hạn (Permission Management)', () => {
  // ─── TC05.10: Khoá quyền hạn (Vô hiệu hóa) ───────────────────────────────────
  test('TC05.10.1 - Khóa quyền hạn đang hoạt động thành công', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const toggleBtn = page.locator('#toggle-perm-p3'); // EXPORT_ATTENDANCE_CUSTOM (isActive = true)
    await expect(toggleBtn).toHaveAttribute('title', 'Khóa');
    await toggleBtn.click();

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã khóa' })).toBeVisible();
    const row = getRowByCode(page, 'EXPORT_ATTENDANCE_CUSTOM');
    await expect(row.locator('td').nth(4).locator('.badge.badge-amber')).toHaveText('Vô hiệu');
    await expect(page.locator('#toggle-perm-p3')).toHaveAttribute('title', 'Mở khóa');
    await expect(page.locator('#toggle-perm-p3')).toHaveAttribute('style', /var\(--green\)/);
  });

  // ─── TC05.11: Mở quyền hạn (Kích hoạt lại) ───────────────────────────────────
  test('TC05.11.1 - Kích hoạt lại quyền hạn đang bị vô hiệu hóa thành công', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const toggleBtn = page.locator('#toggle-perm-p4'); // IMPORT_ATTENDANCE_OLD (isActive = false)
    await expect(toggleBtn).toHaveAttribute('title', 'Mở khóa');
    await toggleBtn.click();

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã mở khóa' })).toBeVisible();
    const row = getRowByCode(page, 'IMPORT_ATTENDANCE_OLD');
    await expect(row.locator('td').nth(4).locator('.badge.badge-green')).toHaveText('Hoạt động');
    await expect(page.locator('#toggle-perm-p4')).toHaveAttribute('title', 'Khóa');
    await expect(page.locator('#toggle-perm-p4')).toHaveAttribute('style', /var\(--amber\)/);
  });

  // ─── TC05.12: Xoá quyền hạn (Xóa mềm) ────────────────────────────────────────
  test('TC05.12.1 - Hiển thị hộp thoại xác nhận khi nhấn nút Xóa quyền', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    let dialogMessage = '';
    page.once('dialog', async (dialog) => {
      dialogMessage = dialog.message();
      await dialog.dismiss();
    });

    await page.click('#delete-perm-p3');
    expect(dialogMessage).toBe('Xóa quyền "EXPORT_ATTENDANCE_CUSTOM"?');
  });

  test('TC05.12.2 - Hủy thao tác xóa khi nhấn Cancel trên hộp thoại', async ({ page }) => {
    const state = await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    page.once('dialog', async (dialog) => {
      await dialog.dismiss();
    });

    await page.click('#delete-perm-p3');
    expect(state.deleteCount).toBe(0);
    await expect(
      getRowByCode(page, 'EXPORT_ATTENDANCE_CUSTOM').locator('td').nth(4).locator('.badge')
    ).toHaveText('Hoạt động');
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('1');
  });

  test('TC05.12.3 - Xác nhận xóa mềm quyền hạn thành công', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('1');

    page.once('dialog', async (dialog) => {
      await dialog.accept();
    });

    await page.click('#delete-perm-p3');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã xóa' })).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('2');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await ensureResourceExpanded(page, 'ATTENDANCE');
    await expect(
      getRowByCode(page, 'EXPORT_ATTENDANCE_CUSTOM').locator('.badge.badge-red')
    ).toHaveText('Đã xóa');
  });

  // ─── TC05.13: Khôi phục quyền hạn đã xoá ─────────────────────────────────────
  test('TC05.13.1 - Khôi phục role đã bị xóa thành công', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('1');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await ensureResourceExpanded(page, 'USER');
    await expect(getRowByCode(page, 'PURGE_USER_OLD')).toBeVisible();

    await page.click('#restore-perm-p11');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã khôi phục' })).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('0');
    await expect(page.locator('.empty-state .empty-text')).toHaveText('Không có quyền nào');

    // Chuyển sang tab Hoạt động xác minh quyền đã quay lại danh sách hoạt động bình thường
    await page.getByRole('button', { name: 'Hoạt động', exact: true }).click();
    await ensureResourceExpanded(page, 'USER');
    await expect(
      getRowByCode(page, 'PURGE_USER_OLD').locator('td').nth(4).locator('.badge.badge-green')
    ).toHaveText('Hoạt động');
  });
});
