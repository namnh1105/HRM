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
  // ─── TC05.9: Cập nhật quyền ──────────────────────────────────────────────────
  test('TC05.9.1 - Mở modal Cập nhật Quyền', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    const modal = getPermModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Cập nhật Quyền');
    await expect(modal.locator('#perm-code')).toHaveValue('VIEW_ATTENDANCE');
    await expect(modal.locator('#perm-name')).toHaveValue('Xem bảng chấm công');
    await expect(modal.locator('#perm-resource')).toHaveValue('ATTENDANCE');
    await expect(modal.locator('#perm-action')).toHaveValue('VIEW');
    await expect(modal.locator('#perm-desc')).toHaveValue('Cho phép xem dữ liệu chấm công');
  });

  test('TC05.9.2 - Cập nhật thông tin quyền hạn thành công', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    await page.fill('#perm-name', 'Xem chi tiết hồ sơ');
    await page.fill('#perm-desc', 'Cho phép xem thông tin chi tiết');
    await page.click('#perm-submit');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã cập nhật' })).toBeVisible();
    await expect(getPermModal(page)).toBeHidden();
    await expect(getRowByCode(page, 'VIEW_ATTENDANCE')).toContainText('Xem chi tiết hồ sơ');
  });

  test('TC05.9.3 - Cập nhật thất bại khi sửa mã code thành rỗng', async ({ page }) => {
    const state = await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    await page.fill('#perm-code', '');
    await page.click('#perm-submit');

    const validation = await page
      .locator('#perm-code')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    expect(state.putCount).toBe(0);
    await expect(getPermModal(page)).toBeVisible();
  });

  test('TC05.9.4 - Cập nhật thất bại khi sửa tên hiển thị thành rỗng', async ({ page }) => {
    const state = await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    await page.fill('#perm-name', '');
    await page.click('#perm-submit');

    const validation = await page
      .locator('#perm-name')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    expect(state.putCount).toBe(0);
    await expect(getPermModal(page)).toBeVisible();
  });

  test('TC05.9.5 - Cập nhật thất bại khi sửa mã code thành mã code đã tồn tại', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await ensureResourceExpanded(page, 'USER');
    await page.click('#edit-perm-p9'); // CREATE_USER
    await page.fill('#perm-code', 'VIEW_USER');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', { hasText: 'Mã code đã tồn tại' })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.9.6 - Cập nhật thất bại khi sửa mã code thành khoảng trắng (chỉ có dấu cách)', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    await page.fill('#perm-code', '   ');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', {
        hasText: 'Vui lòng nhập lại mã code, không chấp nhận mã code chỉ chứa khoảng trắng',
      })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.9.7 - Cập nhật thất bại khi sửa tên hiển thị thành khoảng trắng (chỉ có dấu cách)', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    await page.fill('#perm-name', ' ');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', {
        hasText: 'Vui lòng nhập lại tên hiển thị, không chấp nhận mã code chỉ chứa khoảng trắng',
      })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.9.8 - Cập nhật thành công khi thay đổi Resource và Action', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await ensureResourceExpanded(page, 'USER');
    await page.click('#edit-perm-p8'); // VIEW_USER (USER / VIEW)
    await page.selectOption('#perm-resource', 'PROFILE');
    await page.selectOption('#perm-action', 'MANAGE');
    await page.click('#perm-submit');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã cập nhật' })).toBeVisible();
    await expect(getPermModal(page)).toBeHidden();

    const profileGroup = await ensureResourceExpanded(page, 'PROFILE');
    const movedRow = profileGroup.locator('tbody tr').filter({
      has: page.locator('td:first-child code', { hasText: /^VIEW_USER$/ }),
    });
    await expect(movedRow).toBeVisible();
    await expect(movedRow.locator('td').nth(2).locator('.badge.badge-blue')).toHaveText('MANAGE');
  });

  test('TC05.9.9 - Hủy bỏ thao tác cập nhật quyền khi nhấn nút "Hủy" hoặc icon "X"', async ({
    page,
  }) => {
    const state = await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    // Nhấn nút Hủy
    await page.click('#edit-perm-p1');
    await page.fill('#perm-name', 'Tên sửa dở dang');
    await page.fill('#perm-desc', 'Mô tả sửa dở dang');
    await getPermModal(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(getPermModal(page)).toBeHidden();

    // Nhấn icon X
    await page.click('#edit-perm-p1');
    await page.fill('#perm-name', 'Tên sửa dở dang 2');
    await getPermModal(page).locator('.modal-header button').click();
    await expect(getPermModal(page)).toBeHidden();

    expect(state.putCount).toBe(0);
    await expect(getRowByCode(page, 'VIEW_ATTENDANCE')).toContainText('Xem bảng chấm công');
  });

});
