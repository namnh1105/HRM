import { test, expect } from '../../fixtures/admin.fixture';
import { mockRolesApi } from '../../helpers/roles/api';
import { DEFAULT_PERMISSIONS, DEFAULT_ROLES } from '../../helpers/roles/data';
import { getPermModal, getRoleModal, getRowByCode, getStatCard } from '../../helpers/roles/page';

test.describe('TC04 - Trang Quản lý vai trò (Role Management)', () => {
  // ─── TC04.10: Cập nhật role ──────────────────────────────────────────────────
  test('TC04.10.1 - Mở modal Cập nhật Role', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');

    const modal = getRoleModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Cập nhật Role');
    await expect(page.locator('#role-code-input')).toHaveValue('LEAD');
    await expect(page.locator('#role-name-input')).toHaveValue('Nhóm trưởng chuyên môn');
    await expect(page.locator('#role-desc-input')).toHaveValue('Điều phối công việc nhóm');
  });

  test('TC04.10.2 - Cập nhật thông tin role thành công', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-name-input', 'Trưởng nhóm kỹ thuật');
    await page.fill('#role-desc-input', 'Phụ trách kỹ thuật dự án');
    await page.click('#role-submit-btn');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã cập nhật role' })).toBeVisible();
    await expect(getRoleModal(page)).toBeHidden();

    const updatedRow = getRowByCode(page, 'LEAD');
    await expect(updatedRow).toContainText('Trưởng nhóm kỹ thuật');
    await expect(updatedRow).toContainText('Phụ trách kỹ thuật dự án');
  });

  test('TC04.10.3 - Cập nhật thất bại khi sửa mã code thành rỗng', async ({ page }) => {
    const state = await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-code-input', '');
    await page.click('#role-submit-btn');

    const validation = await page
      .locator('#role-code-input')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(state.putCount).toBe(0);
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getRoleModal(page)).toBeVisible();
  });

  test('TC04.10.4 - Cập nhật thất bại khi sửa tên hiển thị thành rỗng', async ({ page }) => {
    const state = await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-name-input', '');
    await page.click('#role-submit-btn');

    const validation = await page
      .locator('#role-name-input')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(state.putCount).toBe(0);
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getRoleModal(page)).toBeVisible();
  });

  test('TC04.10.5 - Cập nhật thất bại khi sửa mã code thành mã code đã tồn tại', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-code-input', 'ROLE_ADMIN');
    await page.click('#role-submit-btn');

    await expect(
      page.locator('.toast.toast-error', { hasText: 'Mã code đã tồn tại' })
    ).toBeVisible({ timeout: 3000 });
  });

  test('TC04.10.6 - Cập nhật thất bại khi sửa mã code thành khoảng trắng (chỉ có dấu cách)', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-code-input', '   ');
    await page.click('#role-submit-btn');

    const expectedMsg = 'Vui lòng nhập lại mã code, không chấp nhận mã code chỉ chứa khoảng trắng';
    const validationMsg = await page
      .locator('#role-code-input')
      .evaluate((el: HTMLInputElement) => el.validationMessage);
    const toastCount = await page.locator('.toast.toast-error', { hasText: expectedMsg }).count();
    expect(validationMsg.includes(expectedMsg) || toastCount > 0).toBe(true);
  });

  test('TC04.10.7 - Cập nhật thất bại khi sửa tên hiển thị thành khoảng trắng (chỉ có dấu cách)', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-name-input', ' ');
    await page.click('#role-submit-btn');

    const expectedMsg =
      'Vui lòng nhập lại tên hiển thị, không chấp nhận mã code chỉ chứa khoảng trắng';
    const validationMsg = await page
      .locator('#role-name-input')
      .evaluate((el: HTMLInputElement) => el.validationMessage);
    const toastCount = await page.locator('.toast.toast-error', { hasText: expectedMsg }).count();
    expect(validationMsg.includes(expectedMsg) || toastCount > 0).toBe(true);
  });

});
