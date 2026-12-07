import { test, expect } from '../../fixtures/admin.fixture';
import { mockRolesApi } from '../../helpers/roles/api';
import { DEFAULT_PERMISSIONS, DEFAULT_ROLES } from '../../helpers/roles/data';
import { getPermModal, getRoleModal, getRowByCode, getStatCard } from '../../helpers/roles/page';

test.describe('TC04 - Trang Quản lý vai trò (Role Management)', () => {
  // ─── TC04.9: Quản lý và phân quyền cho Role ──────────────────────────────────
  test('TC04.9.1 - Mở modal Quản lý quyền cho role', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText(
      'Quản lý Quyền — Nhóm trưởng chuyên môn'
    );
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 0 quyền');
    await expect(modal.getByText('ATTENDANCE', { exact: true })).toBeVisible();
    await expect(modal.getByText('USER', { exact: true })).toBeVisible();
  });

  test('TC04.9.2 - Tìm kiếm quyền trong popup phân quyền', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await page.fill('#perm-manager-search', 'USER');

    const cards = modal.locator('[id^="toggle-perm-"]');
    await expect(cards).toHaveCount(2);
    await expect(modal).toContainText('READ_USER');
    await expect(modal).toContainText('CREATE_USER');
    await expect(modal).not.toContainText('VIEW_ATTENDANCE');
  });

  test('TC04.9.3 - Đóng/Mở nhóm quyền (Accordion Resource)', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    const attendanceHeader = modal
      .locator('div[style*="cursor: pointer"]')
      .filter({ has: page.locator('p', { hasText: /^ATTENDANCE$/ }) });
    const arrowWrapper = attendanceHeader.locator('> div').first();

    // Nhóm đầu tiên (ATTENDANCE) mặc định được mở rộng (rotate(90deg))
    await expect(arrowWrapper).toHaveAttribute('style', /rotate\(90deg\)/);
    await expect(page.locator('#toggle-perm-p1')).toBeVisible();

    // Click để thu gọn
    await attendanceHeader.click();
    await expect(arrowWrapper).toHaveAttribute('style', /rotate\(0deg\)/);
    await expect(page.locator('#toggle-perm-p1')).toHaveCount(0);

    // Click để mở rộng lại
    await attendanceHeader.click();
    await expect(arrowWrapper).toHaveAttribute('style', /rotate\(90deg\)/);
    await expect(page.locator('#toggle-perm-p1')).toBeVisible();
  });

  test('TC04.9.4 - Chọn và Bỏ chọn quyền (Check/Uncheck)', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await page.fill('#perm-manager-search', 'READ_USER');
    const readUserCard = page.locator('#toggle-perm-p4');
    await expect(readUserCard).toBeVisible();
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 0 quyền');

    // Chọn quyền READ_USER
    await readUserCard.click();
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 1 quyền');
    await expect(readUserCard).toHaveAttribute('style', /var\(--accent-glow\)/);
    await expect(readUserCard.locator('svg')).toBeVisible();

    // Bỏ chọn quyền READ_USER
    await readUserCard.click();
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 0 quyền');
    await expect(readUserCard).toHaveAttribute('style', /var\(--bg-card\)/);
    await expect(readUserCard.locator('svg')).toHaveCount(0);
  });

  test('TC04.9.5 - Cập nhật phân quyền thành công cho role', async ({ page }) => {
    const state = await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await page.fill('#perm-manager-search', 'READ_USER');
    await page.click('#toggle-perm-p4');
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 1 quyền');

    await modal.getByRole('button', { name: 'Cập nhật quyền' }).click();

    await expect(
      page.locator('.toast.toast-success', { hasText: 'Đã cập nhật danh sách quyền' })
    ).toBeVisible();
    await expect(modal).toBeHidden();
    expect(state.syncedPermissionsByRole.get('r4')).toEqual(['p4']);
  });

  test('TC04.9.6 - Đóng modal Phân quyền khi nhấn nút Đóng hoặc icon X', async ({ page }) => {
    const state = await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await page.fill('#perm-manager-search', 'READ_USER');
    await page.click('#toggle-perm-p4');
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 1 quyền');

    // Nhấn icon X góc trên modal
    await modal.locator('.modal-header button').click();
    await expect(modal).toBeHidden();
    expect(state.syncedPermissionsByRole.has('r4')).toBe(false);

    // Mở lại modal xác nhận quyền chưa lưu đã bị hủy về 0, sau đó đóng qua nút footer
    await page.click('#manage-perm-r4');
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 0 quyền');
    await modal.locator('.modal-footer button.btn-ghost').click();
    await expect(modal).toBeHidden();
  });

  test('TC04.9.7 - Tìm kiếm quyền không có kết quả trong modal Phân quyền', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await page.fill('#perm-manager-search', 'XYZ_NOT_FOUND');

    await expect(modal.locator('[id^="toggle-perm-"]')).toHaveCount(0);
    await expect(modal.locator('.empty-state .empty-text')).toHaveText('Không có quyền nào khớp');
  });

});
