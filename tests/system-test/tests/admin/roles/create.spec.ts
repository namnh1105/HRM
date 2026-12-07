import { test, expect } from '../../fixtures/admin.fixture';
import { mockRolesApi } from '../../helpers/roles/api';
import { DEFAULT_PERMISSIONS, DEFAULT_ROLES } from '../../helpers/roles/data';
import { getPermModal, getRoleModal, getRowByCode, getStatCard } from '../../helpers/roles/page';

test.describe('TC04 - Trang Quản lý vai trò (Role Management)', () => {
  // ─── TC04.6: Thêm role mới ───────────────────────────────────────────────────
  test('TC04.6.1 - Mở popup Tạo Role mới', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    const modal = getRoleModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Tạo Role mới');
    await expect(modal.locator('.field-label', { hasText: 'Mã code *' })).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Tên hiển thị *' })).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Mô tả' })).toBeVisible();
    await expect(modal.locator('label', { hasText: 'Kích hoạt ngay' })).toBeVisible();
  });

  test('TC04.6.2 - Tự động viết hoa Mã code khi nhập liệu', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'role_lead');
    await expect(page.locator('#role-code-input')).toHaveValue('ROLE_LEAD');
  });

  test('TC04.6.3 - Thêm Role mới thành công với thông tin hợp lệ', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await expect(getStatCard(page, 'Số lượng vai trò').locator('.stat-value')).toHaveText('6');

    await page.locator('#create-role-btn').click();
    await page.fill('#role-code-input', 'ROLE_LEAD');
    await page.fill('#role-name-input', 'Trưởng nhóm');
    await page.fill('#role-desc-input', 'Quản lý công việc team');

    const checkbox = getRoleModal(page).locator('input[type="checkbox"]');
    if (!(await checkbox.isChecked())) await checkbox.check();

    await page.click('#role-submit-btn');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã tạo role mới' })).toBeVisible();
    await expect(getRoleModal(page)).toBeHidden();
    await expect(getStatCard(page, 'Số lượng vai trò').locator('.stat-value')).toHaveText('7');
    await expect(getRowByCode(page, 'ROLE_LEAD')).toContainText('Trưởng nhóm');
  });

  test('TC04.6.4 - Thêm Role thất bại khi để trống Mã code', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', '');
    await page.fill('#role-name-input', 'Trưởng nhóm');
    await page.fill('#role-desc-input', 'Quản lý công việc team');
    await page.click('#role-submit-btn');

    const validation = await page
      .locator('#role-code-input')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getRoleModal(page)).toBeVisible();
  });

  test('TC04.6.5 - Thêm Role thất bại khi để trống Tên hiển thị', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'ABC');
    await page.fill('#role-name-input', '');
    await page.fill('#role-desc-input', 'Quản lý công việc team');
    await page.click('#role-submit-btn');

    const validation = await page
      .locator('#role-name-input')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getRoleModal(page)).toBeVisible();
  });

  test('TC04.6.6 - Thêm Role thất bại khi nhập Mã code chỉ chứa khoảng trắng', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', '   ');
    await page.fill('#role-name-input', 'Trưởng nhóm');
    await page.fill('#role-desc-input', 'Quản lý công việc team');
    await page.click('#role-submit-btn');

    const validationMsg = await page
      .locator('#role-code-input')
      .evaluate((el: HTMLInputElement) => el.validationMessage);
    expect(validationMsg).toContain(
      'Vui lòng nhập mã code hợp lệ, mã code không được chỉ chứa khoảng trắng'
    );
  });

  test('TC04.6.7 - Thêm Role thất bại khi nhập Tên hiển thị chỉ chứa khoảng trắng', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'BCA');
    await page.fill('#role-name-input', '   ');
    await page.fill('#role-desc-input', 'Quản lý công việc team');
    await page.click('#role-submit-btn');

    const validationMsg = await page
      .locator('#role-name-input')
      .evaluate((el: HTMLInputElement) => el.validationMessage);
    expect(validationMsg).toContain(
      'Vui lòng nhập mã code hợp lệ, mã code không được chỉ chứa khoảng trắng'
    );
  });

  test('TC04.6.8 - Thêm Role thất bại khi nhập trùng Mã code đã tồn tại', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'ROLE_ADMIN');
    await page.fill('#role-name-input', 'Quản trị viên 2');
    await page.click('#role-submit-btn');

    await expect(page.locator('.toast.toast-error').first()).toHaveText(
      /Mã code đã tồn tại trong hệ thống|Thao tác thất bại/
    );
    await expect(getRoleModal(page)).toBeVisible();
  });

  test('TC04.6.9 - Thêm Role thất bại khi Mã code chứa khoảng trắng hoặc ký tự đặc biệt', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'ROLE LEADER@1');
    await page.fill('#role-name-input', 'Trưởng nhóm');
    await page.click('#role-submit-btn');

    await expect(
      page.locator('.toast.toast-error', {
        hasText:
          'Mã code chỉ được chứa chữ cái in hoa, số và dấu gạch dưới, không chứa khoảng trắng hay ký tự đặc biệt',
      })
    ).toBeVisible({ timeout: 3000 });
  });

  test('TC04.6.10 - Thêm Role mới thành công ở trạng thái Không kích hoạt', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('1');

    await page.locator('#create-role-btn').click();
    await page.fill('#role-code-input', 'ROLE_TEMP');
    await page.fill('#role-name-input', 'Vai trò tạm thời');

    const checkbox = getRoleModal(page).locator('input[type="checkbox"]');
    if (await checkbox.isChecked()) await checkbox.uncheck();

    await page.click('#role-submit-btn');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã tạo role mới' })).toBeVisible();
    await expect(getRoleModal(page)).toBeHidden();
    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('2');
    await expect(
      getRowByCode(page, 'ROLE_TEMP').locator('.badge.badge-amber', { hasText: 'Vô hiệu' })
    ).toBeVisible();
  });

  test('TC04.6.11 - Kiểm tra trạng thái nút bấm khi đang gửi yêu cầu tạo/sửa Role', async ({
    page,
  }) => {
    let releaseSave!: () => void;
    const saveGate = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });

    await mockRolesApi(page, { onBeforeSave: () => saveGate });
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'ROLE_LOADING');
    await page.fill('#role-name-input', 'Kiểm tra loading');
    await page.click('#role-submit-btn');

    const submitBtn = page.locator('#role-submit-btn');
    await expect(submitBtn).toHaveText('Đang lưu…');
    await expect(submitBtn).toBeDisabled();

    releaseSave();
    await expect(getRoleModal(page)).toBeHidden();
  });

  test('TC04.6.12 - Hủy bỏ thao tác tạo Role', async ({ page }) => {
    const state = await mockRolesApi(page);
    await page.goto('/admin/roles');

    // Nhấn nút Hủy
    await page.locator('#create-role-btn').click();
    await expect(getRoleModal(page)).toBeVisible();
    await page.fill('#role-code-input', 'ROLE_CANCEL');
    await getRoleModal(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(getRoleModal(page)).toBeHidden();

    // Nhấn biểu tượng X
    await page.locator('#create-role-btn').click();
    await expect(getRoleModal(page)).toBeVisible();
    await getRoleModal(page).locator('.modal-header button').click();
    await expect(getRoleModal(page)).toBeHidden();

    expect(state.postCount).toBe(0);
    await expect(getRowByCode(page, 'ROLE_CANCEL')).toHaveCount(0);
  });

});
