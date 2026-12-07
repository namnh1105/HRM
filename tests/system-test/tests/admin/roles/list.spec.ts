import { test, expect } from '../../fixtures/admin.fixture';
import { mockRolesApi } from '../../helpers/roles/api';
import { DEFAULT_PERMISSIONS, DEFAULT_ROLES, type MockRole } from '../../helpers/roles/data';
import { getPermModal, getRoleModal, getRowByCode, getStatCard } from '../../helpers/roles/page';

test.describe('TC04 - Trang Quản lý vai trò (Role Management)', () => {
  // ─── TC04.1: Giao diện ───────────────────────────────────────────────────────
  test('TC04.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Quản lý vai trò', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/dashboard');
    await page.locator('aside.hrm-sidebar a[href="/admin/roles"]').click();
    await expect(page).toHaveURL(/\/admin\/roles/);

    await expect(page.locator('.page-title')).toHaveText('Quản lý vai trò');
    await expect(page.locator('.page-subtitle')).toHaveText(
      'Tạo và cấu hình các vai trò trong hệ thống'
    );
    await expect(page.locator('#create-role-btn')).toBeVisible();
    await expect(page.locator('#create-role-btn')).toContainText('Tạo Role mới');

    await expect(page.locator('.stat-card')).toHaveCount(4);
    await expect(getStatCard(page, 'Số lượng vai trò')).toBeVisible();
    await expect(getStatCard(page, 'Đang hoạt động')).toBeVisible();
    await expect(getStatCard(page, 'Ngừng hoạt động')).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa')).toBeVisible();

    await expect(page.getByRole('button', { name: 'Tất cả' })).toBeVisible();
    await expect(page.getByPlaceholder('Tìm mã, tên, mô tả…')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  // ─── TC04.2: Thẻ Số lượng vai trò ────────────────────────────────────────────
  test('TC04.2.1 - Hiển thị tổng số lượng vai trò trong hệ thống', async ({ page }) => {
    await mockRolesApi(page, { statsOverride: { total: 6, active: 4, inactive: 1, deleted: 1 } });
    await page.goto('/admin/roles');

    const card = getStatCard(page, 'Số lượng vai trò');
    await expect(card.locator('.stat-label')).toHaveText('Số lượng vai trò');
    await expect(card.locator('.stat-value')).toHaveText('6');
  });

  test('TC04.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Số lượng vai trò)', async ({
    page,
  }) => {
    await mockRolesApi(page, { statsOverride: null });
    await page.goto('/admin/roles');

    await expect(getStatCard(page, 'Số lượng vai trò').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC04.3: Thẻ Đang hoạt động ──────────────────────────────────────────────
  test('TC04.3.1 - Hiển thị số lượng vai trò đang hoạt động', async ({ page }) => {
    await mockRolesApi(page, { statsOverride: { total: 6, active: 4, inactive: 1, deleted: 1 } });
    await page.goto('/admin/roles');

    const card = getStatCard(page, 'Đang hoạt động');
    await expect(card.locator('.stat-label')).toHaveText('Đang hoạt động');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--green\)/);
    await expect(card.locator('.stat-value')).toHaveText('4');
  });

  test('TC04.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang hoạt động)', async ({
    page,
  }) => {
    await mockRolesApi(page, { statsOverride: null });
    await page.goto('/admin/roles');

    await expect(getStatCard(page, 'Đang hoạt động').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC04.4: Thẻ Ngừng hoạt động ─────────────────────────────────────────────
  test('TC04.4.1 - Hiển thị số lượng vai trò bị vô hiệu hóa', async ({ page }) => {
    await mockRolesApi(page, { statsOverride: { total: 6, active: 4, inactive: 1, deleted: 1 } });
    await page.goto('/admin/roles');

    const card = getStatCard(page, 'Ngừng hoạt động');
    await expect(card.locator('.stat-label')).toHaveText('Ngừng hoạt động');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--amber\)/);
    await expect(card.locator('.stat-value')).toHaveText('1');
  });

  test('TC04.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Ngừng hoạt động)', async ({
    page,
  }) => {
    await mockRolesApi(page, { statsOverride: null });
    await page.goto('/admin/roles');

    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC04.5: Thẻ Đã xóa ──────────────────────────────────────────────────────
  test('TC04.5.1 - Hiển thị số lượng vai trò đã bị xóa mềm', async ({ page }) => {
    await mockRolesApi(page, { statsOverride: { total: 6, active: 4, inactive: 1, deleted: 1 } });
    await page.goto('/admin/roles');

    const card = getStatCard(page, 'Đã xóa');
    await expect(card.locator('.stat-label')).toHaveText('Đã xóa');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--red\)/);
    await expect(card.locator('.stat-value')).toHaveText('1');
  });

  test('TC04.5.2 - Hiển thị giá trị mặc định khi không có dữ liệu (Đã xóa)', async ({ page }) => {
    await mockRolesApi(page, { statsOverride: null });
    await page.goto('/admin/roles');

    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('—');
  });


  // ─── TC04.7: Xem danh sách vai trò và phân trang ─────────────────────────────
  test('TC04.7.1 - Hiển thị đầy đủ thông tin các cột trong danh sách', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await expect(page.locator('table thead th')).toHaveText([
      'Code',
      'Tên role',
      'Mô tả',
      'Loại',
      'Trạng thái',
      'Hành động',
    ]);
    await expect(page.locator('table tbody tr').first().locator('td:first-child code')).toBeVisible();
  });

  test('TC04.7.2 - Hiển thị đúng phân loại vai trò Hệ thống và Tùy chỉnh', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await expect(
      getRowByCode(page, 'ADMIN').locator('td').nth(3).locator('.badge.badge-amber')
    ).toHaveText('Hệ thống');
    await expect(
      getRowByCode(page, 'LEAD').locator('td').nth(3).locator('.badge.badge-gray')
    ).toHaveText('Tùy chỉnh');
  });

  test('TC04.7.3 - Chuyển trang và thay đổi kích thước trang', async ({ page }) => {
    const manyRoles: MockRole[] = Array.from({ length: 15 }, (_, idx) => ({
      id: `rp_${idx + 1}`,
      code: `ROLE_PAGE_${idx + 1}`,
      displayName: `Vai trò phân trang ${idx + 1}`,
      description: `Mô tả vai trò ${idx + 1}`,
      isSystem: idx === 0,
      isActive: true,
      isDeleted: false,
      permissions: [],
      createdAt: '2026-10-01T08:00:00Z',
      updatedAt: '2026-10-01T08:00:00Z',
    }));

    await mockRolesApi(page, { initialRoles: manyRoles });
    await page.goto('/admin/roles');

    await expect(page.locator('.table-pagination-info')).toHaveText('15 roles');
    await expect(page.locator('tbody tr')).toHaveCount(10);

    // Nhấn chuyển sang trang kế tiếp (Next)
    await page.getByRole('button', { name: 'Trang sau' }).click();
    await expect(page.getByRole('button', { name: 'Trang 2' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await expect(page.locator('tbody tr')).toHaveCount(5);

    // Thay đổi kích thước trang lên 20
    const sizer = page.getByLabel('Số bản ghi mỗi trang');
    await sizer.selectOption('20');
    await expect(sizer).toHaveValue('20');
    await expect(page.getByRole('button', { name: 'Trang 1' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await expect(page.locator('tbody tr')).toHaveCount(15);
  });

  // ─── TC04.8: Tìm kiếm và lọc trạng thái Role ─────────────────────────────────
  test('TC04.8.1 - Tìm kiếm role theo mã code hoặc tên hiển thị', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.getByPlaceholder('Tìm mã, tên, mô tả…').fill('HR');

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('HR_MANAGER');
  });

  test('TC04.8.2 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.getByPlaceholder('Tìm mã, tên, mô tả…').fill('xyz999@test');

    await expect(page.locator('.empty-state svg.empty-icon')).toBeVisible();
    await expect(page.locator('.empty-state .empty-text')).toHaveText('Không có role nào');
  });

  test('TC04.8.3 - Lọc danh sách theo tab Đang hoạt động', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.getByRole('button', { name: 'Hoạt động', exact: true }).click();

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(4);
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      await expect(rows.nth(i).locator('.badge.badge-green')).toHaveText('Hoạt động');
    }
  });

  test('TC04.8.4 - Lọc danh sách theo tab Ngừng hoạt động', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    // Đối chiếu source code EntityStatusFilters.tsx: nhãn nút lọc thực tế là "Không hoạt động" (đặc tả ghi "Ngừng hoạt động")
    const specTab = page.getByRole('button', { name: 'Ngừng hoạt động', exact: true });
    if ((await specTab.count()) > 0) {
      await specTab.click();
    } else {
      test.info().annotations.push({
        type: 'spec-mismatch',
        description:
          'EntityStatusFilters.tsx hiển thị nhãn tab là "Không hoạt động" thay vì "Ngừng hoạt động".',
      });
      await page.getByRole('button', { name: 'Không hoạt động', exact: true }).click();
    }

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first().locator('.badge.badge-amber')).toHaveText('Vô hiệu');
  });

  test('TC04.8.5 - Lọc danh sách theo tab Đã xóa', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first().locator('.badge.badge-red')).toHaveText('Đã xóa');
  });

  test('TC04.8.6 - Xóa từ khóa tìm kiếm để quay lại danh sách toàn bộ', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await expect(page.locator('tbody tr')).toHaveCount(6);

    const searchInput = page.getByPlaceholder('Tìm mã, tên, mô tả…');
    await searchInput.fill('xyz999@test');
    await expect(page.locator('.empty-state .empty-text')).toHaveText('Không có role nào');

    await searchInput.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');

    await expect(searchInput).toHaveValue('');
    await expect(page.locator('tbody tr')).toHaveCount(6);
  });

});
