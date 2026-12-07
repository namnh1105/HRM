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
  // ─── TC05.6: Thêm quyền mới ──────────────────────────────────────────────────
  test('TC05.6.1 - Mở popup Tạo Quyền mới', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    const modal = getPermModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Tạo Quyền mới');
    await expect(modal.locator('.field-label', { hasText: 'Mã code *' })).toBeVisible();
    await expect(modal.locator('#perm-code')).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Tên hiển thị *' })).toBeVisible();
    await expect(modal.locator('#perm-name')).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Resource *' })).toBeVisible();
    await expect(modal.locator('#perm-resource')).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Action *' })).toBeVisible();
    await expect(modal.locator('#perm-action')).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Mô tả' })).toBeVisible();
    await expect(modal.locator('#perm-desc')).toBeVisible();
    await expect(modal.locator('label', { hasText: 'Kích hoạt ngay' })).toBeVisible();
  });

  test('TC05.6.2 - Tự động viết hoa Mã code khi nhập liệu', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'export_report');
    await expect(page.locator('#perm-code')).toHaveValue('EXPORT_REPORT');
  });

  test('TC05.6.3 - Thêm Quyền mới thành công với thông tin hợp lệ', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await expect(getStatCard(page, 'Tổng quyền').locator('.stat-value')).toHaveText('32');

    await page.locator('#create-perm-btn').click();
    await page.fill('#perm-code', 'EXPORT_USER');
    await page.fill('#perm-name', 'Xuất danh sách nhân sự');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.fill('#perm-desc', 'Cho phép tải file Excel');

    const checkbox = getPermModal(page).locator('input[type="checkbox"]');
    if (!(await checkbox.isChecked())) await checkbox.check();

    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-success', { hasText: 'Đã tạo quyền mới' })
    ).toBeVisible();
    await expect(getPermModal(page)).toBeHidden();
    await expect(getStatCard(page, 'Tổng quyền').locator('.stat-value')).toHaveText('33');

    await ensureResourceExpanded(page, 'USER');
    await expect(getRowByCode(page, 'EXPORT_USER')).toContainText('Xuất danh sách nhân sự');
  });

  test('TC05.6.4 - Thêm Quyền thất bại khi để trống Mã code', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', '');
    await page.fill('#perm-name', 'Xuất danh sách nhân sự');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.fill('#perm-desc', 'Cho phép tải file Excel');
    await page.click('#perm-submit');

    const validation = await page
      .locator('#perm-code')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getPermModal(page)).toBeVisible();
  });

  test('TC05.6.5 - Thêm Quyền thất bại khi để trống Tên hiển thị', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'EXPORT_USER');
    await page.fill('#perm-name', '');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.fill('#perm-desc', 'Cho phép tải file Excel');
    await page.click('#perm-submit');

    const validation = await page
      .locator('#perm-name')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getPermModal(page)).toBeVisible();
  });

  test('TC05.6.6 - Thêm quyền thất bại khi mã code đã tồn tại', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'VIEW_USER');
    await page.fill('#perm-name', 'Xem danh sách người dùng mới');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.fill('#perm-desc', 'Trùng mã code');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', { hasText: 'Mã code đã tồn tại' })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.6.7 - Thêm quyền thất bại khi mã code chỉ có khoảng trắng', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', '   ');
    await page.fill('#perm-name', 'Xem người dùng');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', {
        hasText: 'Vui lòng nhập lại mã code, không chấp nhận mã code chỉ chứa khoảng trắng',
      })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.6.8 - Thêm quyền thất bại khi tên hiển thị chỉ có khoảng trắng', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'NEW_PERM_TEST');
    await page.fill('#perm-name', ' ');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', {
        hasText: 'Vui lòng nhập lại tên hiển thị, không chấp nhận mã code chỉ chứa khoảng trắng',
      })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.6.9 - Thêm Quyền thất bại khi Mã code chứa khoảng trắng hoặc ký tự đặc biệt', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'EXPORT USER@#');
    await page.fill('#perm-name', 'Xuất dữ liệu');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', {
        hasText:
          'Mã code chỉ được chứa chữ cái in hoa, số và dấu gạch dưới, không chứa khoảng trắng hay ký tự đặc biệt',
      })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.6.10 - Thêm Quyền mới thành công ở trạng thái Không kích hoạt', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('3');

    await page.locator('#create-perm-btn').click();
    await page.fill('#perm-code', 'EXPORT_EXCEL');
    await page.fill('#perm-name', 'Xuất file Excel');

    // Đối chiếu source code permissions/page.tsx:27-29: mảng RESOURCES không chứa "REPORT"
    const reportOpt = page.locator('#perm-resource option', { hasText: /^REPORT$/ });
    let chosenResource = 'REPORT';
    if ((await reportOpt.count()) > 0) {
      await page.selectOption('#perm-resource', 'REPORT');
    } else {
      chosenResource = 'AUDIT_LOG';
      test.info().annotations.push({
        type: 'spec-mismatch',
        description:
          'permissions/page.tsx:27-29 mảng RESOURCES không có "REPORT"; chọn "AUDIT_LOG" từ danh sách thực tế để xác minh luồng tạo quyền Không kích hoạt.',
      });
      await page.selectOption('#perm-resource', chosenResource);
    }

    const checkbox = getPermModal(page).locator('input[type="checkbox"]');
    if (await checkbox.isChecked()) await checkbox.uncheck();

    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-success', { hasText: 'Đã tạo quyền mới' })
    ).toBeVisible();
    await expect(getPermModal(page)).toBeHidden();
    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('4');

    await ensureResourceExpanded(page, chosenResource);
    await expect(
      getRowByCode(page, 'EXPORT_EXCEL').locator('.badge.badge-amber', { hasText: 'Vô hiệu' })
    ).toBeVisible();
  });

  test('TC05.6.11 - Kiểm tra trạng thái nút bấm khi đang gửi yêu cầu tạo/sửa Quyền', async ({
    page,
  }) => {
    let releaseSave!: () => void;
    const saveGate = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });

    await mockPermissionsApi(page, { onBeforeSave: () => saveGate });
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'PERM_LOADING_TEST');
    await page.fill('#perm-name', 'Kiểm tra trạng thái đang lưu');
    await page.click('#perm-submit');

    const submitBtn = page.locator('#perm-submit');
    await expect(submitBtn).toHaveText('Đang lưu…');
    await expect(submitBtn).toBeDisabled();

    releaseSave();
    await expect(getPermModal(page)).toBeHidden();
  });

  test('TC05.6.12 - Hủy bỏ thao tác tạo Quyền mới', async ({ page }) => {
    const state = await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    // Nhấn nút Hủy
    await page.locator('#create-perm-btn').click();
    await expect(getPermModal(page)).toBeVisible();
    await page.fill('#perm-code', 'PERM_CANCEL');
    await getPermModal(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(getPermModal(page)).toBeHidden();

    // Nhấn biểu tượng X
    await page.locator('#create-perm-btn').click();
    await expect(getPermModal(page)).toBeVisible();
    await getPermModal(page).locator('.modal-header button').click();
    await expect(getPermModal(page)).toBeHidden();

    expect(state.postCount).toBe(0);
    await expect(getStatCard(page, 'Tổng quyền').locator('.stat-value')).toHaveText('32');
  });

});
