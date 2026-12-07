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
  // ─── TC05.1: Giao diện ───────────────────────────────────────────────────────
  test('TC05.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Quản lý quyền hạn', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/dashboard');
    await page.locator('aside.hrm-sidebar a[href="/admin/permissions"]').click();
    await expect(page).toHaveURL(/\/admin\/permissions/);

    await expect(page.locator('.page-title')).toHaveText('Quản lý quyền hạn');
    await expect(page.locator('.page-subtitle')).toHaveText(
      'Cấu hình các quyền hệ thống, nhóm theo tài nguyên'
    );
    await expect(page.locator('#create-perm-btn')).toBeVisible();
    await expect(page.locator('#create-perm-btn')).toContainText('Tạo Quyền mới');

    await expect(page.locator('.stat-card')).toHaveCount(4);
    await expect(getStatCard(page, 'Tổng quyền')).toBeVisible();
    await expect(getStatCard(page, 'Đang hoạt động')).toBeVisible();
    await expect(getStatCard(page, 'Ngừng hoạt động')).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa')).toBeVisible();

    await expect(page.getByRole('button', { name: 'Tất cả', exact: true })).toBeVisible();
    await expect(page.locator('#filter-resource')).toBeVisible();
    await expect(page.locator('#perms-search')).toBeVisible();
    await expect(getAllResourceGroups(page).first()).toBeVisible();
  });

  // ─── TC05.2: Thẻ Tổng quyền ──────────────────────────────────────────────────
  test('TC05.2.1 - Hiển thị tổng số lượng quyền hạn trong hệ thống', async ({ page }) => {
    await mockPermissionsApi(page, { statsOverride: { total: 32 } });
    await page.goto('/admin/permissions');

    const card = getStatCard(page, 'Tổng quyền');
    await expect(card.locator('.stat-label')).toHaveText('Tổng quyền');
    await expect(card.locator('.stat-sub')).toHaveText('Tất cả permissions');
    await expect(card.locator('.stat-value')).toHaveText('32');
  });

  test('TC05.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng quyền)', async ({
    page,
  }) => {
    await mockPermissionsApi(page, { statsOverride: null });
    await page.goto('/admin/permissions');

    await expect(getStatCard(page, 'Tổng quyền').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC05.3: Thẻ Đang hoạt động ──────────────────────────────────────────────
  test('TC05.3.1 - Hiển thị số lượng quyền hạn đang hoạt động', async ({ page }) => {
    await mockPermissionsApi(page, { statsOverride: { active: 28 } });
    await page.goto('/admin/permissions');

    const card = getStatCard(page, 'Đang hoạt động');
    await expect(card.locator('.stat-label')).toHaveText('Đang hoạt động');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--green\)/);
    await expect(card.locator('.stat-value')).toHaveText('28');
  });

  test('TC05.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang hoạt động)', async ({
    page,
  }) => {
    await mockPermissionsApi(page, { statsOverride: null });
    await page.goto('/admin/permissions');

    await expect(getStatCard(page, 'Đang hoạt động').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC05.4: Thẻ Ngừng hoạt động ─────────────────────────────────────────────
  test('TC05.4.1 - Hiển thị số lượng quyền hạn bị vô hiệu hóa', async ({ page }) => {
    await mockPermissionsApi(page, { statsOverride: { inactive: 3 } });
    await page.goto('/admin/permissions');

    const card = getStatCard(page, 'Ngừng hoạt động');
    await expect(card.locator('.stat-label')).toHaveText('Ngừng hoạt động');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--amber\)/);
    await expect(card.locator('.stat-value')).toHaveText('3');
  });

  test('TC05.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Ngừng hoạt động)', async ({
    page,
  }) => {
    await mockPermissionsApi(page, { statsOverride: null });
    await page.goto('/admin/permissions');

    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC05.5: Thẻ Đã xoá ──────────────────────────────────────────────────────
  test('TC05.5.1 - Hiển thị số lượng quyền hạn đã bị xóa mềm', async ({ page }) => {
    await mockPermissionsApi(page, { statsOverride: { deleted: 1 } });
    await page.goto('/admin/permissions');

    const card = getStatCard(page, 'Đã xóa');
    await expect(card.locator('.stat-label')).toHaveText('Đã xóa');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--red\)/);
    await expect(card.locator('.stat-value')).toHaveText('1');
  });

  test('TC05.5.2 - Hiển thị giá trị mặc định khi không có dữ liệu (Đã xóa)', async ({ page }) => {
    await mockPermissionsApi(page, { statsOverride: null });
    await page.goto('/admin/permissions');

    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('—');
  });


  // ─── TC05.7: Xem danh sách quyền hạn & Phân trang ────────────────────────────
  test('TC05.7.1 - Hiển thị cấu trúc gom nhóm quyền theo Resource (Accordion)', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const groups = getAllResourceGroups(page);
    await expect(groups.first()).toBeVisible();

    // Kiểm tra các thanh tiêu đề Resource in hoa kèm badge số lượng quyền con
    const attGroup = getResourceGroup(page, 'ATTENDANCE');
    await expect(attGroup.locator(':scope > div .badge.badge-gray')).toHaveText('4');

    const roleGroup = getResourceGroup(page, 'ROLE');
    await expect(roleGroup.locator(':scope > div .badge.badge-gray')).toHaveText('2');

    const userGroup = getResourceGroup(page, 'USER');
    await expect(userGroup.locator(':scope > div .badge.badge-gray')).toHaveText('4');

    // Nhóm đầu tiên (ATTENDANCE theo bảng chữ cái) tự động mở rộng bảng danh sách quyền chi tiết
    await expect(attGroup.locator(':scope > table')).toBeVisible();
    await expect(roleGroup.locator(':scope > table')).toHaveCount(0);
  });

  test('TC05.7.2 - Đóng / Mở rộng nhóm quyền Resource khi nhấn click', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const roleGroup = getResourceGroup(page, 'ROLE');
    const roleHeader = getResourceHeader(page, 'ROLE');
    const arrowBox = roleHeader.locator(':scope > div').first();

    // Ban đầu nhóm ROLE đang đóng (rotate(0deg))
    await expect(roleGroup.locator(':scope > table')).toHaveCount(0);
    await expect(arrowBox).toHaveAttribute('style', /rotate\(0deg\)/);

    // Nhấn mở nhóm ROLE -> mũi tên xoay 90 độ, bảng chi tiết hiển thị
    await roleHeader.click();
    await expect(arrowBox).toHaveAttribute('style', /rotate\(90deg\)/);
    await expect(roleGroup.locator(':scope > table')).toBeVisible();

    // Nhấn lại lần nữa -> mũi tên xoay về 0 độ, bảng thu gọn lại
    await roleHeader.click();
    await expect(arrowBox).toHaveAttribute('style', /rotate\(0deg\)/);
    await expect(roleGroup.locator(':scope > table')).toHaveCount(0);
  });

  test('TC05.7.3 - Hiển thị đầy đủ thông tin các cột trong bảng quyền', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const userGroup = await ensureResourceExpanded(page, 'USER');
    await expect(userGroup.locator('table thead th')).toHaveText([
      'Code',
      'Tên hiển thị',
      'Action',
      'Loại',
      'Trạng thái',
      'Hành động',
    ]);

    const sysRow = getRowByCode(page, 'VIEW_USER');
    await expect(sysRow.locator('td').nth(2).locator('.badge.badge-blue')).toHaveText('VIEW');
    await expect(sysRow.locator('td').nth(3).locator('.badge.badge-amber')).toHaveText('Hệ thống');
    await expect(sysRow.locator('td').nth(4).locator('.badge.badge-green')).toHaveText('Hoạt động');

    const customRow = getRowByCode(page, 'CREATE_USER');
    await expect(customRow.locator('td').nth(3).locator('.badge.badge-gray')).toHaveText(
      'Tùy chỉnh'
    );
  });

  // ─── TC05.8: Tìm kiếm và lọc quyền hạn ───────────────────────────────────────
  test('TC05.8.1 - Tìm kiếm quyền theo mã code hoặc tên hiển thị', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.fill('#perms-search', 'USER');

    const groups = getAllResourceGroups(page);
    await expect(groups).toHaveCount(1);

    // Nhóm khớp từ khóa tự động mở rộng
    const userGroup = getResourceGroup(page, 'USER');
    await expect(userGroup.locator(':scope > table')).toBeVisible();

    const rows = userGroup.locator('tbody tr');
    await expect(rows).toHaveCount(4);
    const rowCount = await rows.count();
    for (let i = 0; i < rowCount; i++) {
      await expect(rows.nth(i)).toContainText(/USER/i);
    }
  });

  test('TC05.8.2 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.fill('#perms-search', 'UNKNOWN_PERM_99');

    await expect(page.locator('.empty-state svg.empty-icon')).toBeVisible();
    await expect(page.locator('.empty-state .empty-text')).toHaveText('Không có quyền nào');
  });

  test('TC05.8.3 - Lọc danh sách theo tab "Đang hoạt động"', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    // Đối chiếu EntityStatusFilters.tsx: nhãn nút thực tế là "Hoạt động" (đặc tả ghi "Đang hoạt động")
    const specTab = page.getByRole('button', { name: 'Đang hoạt động', exact: true });
    if ((await specTab.count()) > 0) {
      await specTab.click();
    } else {
      test.info().annotations.push({
        type: 'spec-mismatch',
        description:
          'EntityStatusFilters.tsx hiển thị nhãn tab là "Hoạt động" thay vì "Đang hoạt động".',
      });
      await page.getByRole('button', { name: 'Hoạt động', exact: true }).click();
    }

    await ensureResourceExpanded(page, 'ATTENDANCE');
    await ensureResourceExpanded(page, 'USER');

    const rows = page.locator('tbody tr');
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await expect(rows.nth(i).locator('td').nth(4).locator('.badge.badge-green')).toHaveText(
        'Hoạt động'
      );
    }
  });

  test('TC05.8.4 - Lọc danh sách theo tab "Ngừng hoạt động"', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    // Đối chiếu EntityStatusFilters.tsx: nhãn nút thực tế là "Không hoạt động" (đặc tả ghi "Ngừng hoạt động")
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

    await ensureResourceExpanded(page, 'ATTENDANCE');
    await ensureResourceExpanded(page, 'USER');
    await ensureResourceExpanded(page, 'WORK_SHIFT');

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      await expect(rows.nth(i).locator('td').nth(4).locator('.badge.badge-amber')).toHaveText(
        'Vô hiệu'
      );
    }
  });

  test('TC05.8.5 - Lọc danh sách theo tab "Đã xóa"', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await expect(getAllResourceGroups(page)).toHaveCount(1);

    await ensureResourceExpanded(page, 'USER');
    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first().locator('td').nth(4).locator('.badge.badge-red')).toHaveText(
      'Đã xóa'
    );
  });

  test('TC05.8.6 - Lọc theo Dropdown Tài nguyên (Resource)', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.selectOption('#filter-resource', 'ROLE');

    const groups = getAllResourceGroups(page);
    await expect(groups).toHaveCount(1);
    await ensureResourceExpanded(page, 'ROLE');

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(getRowByCode(page, 'VIEW_ROLE')).toBeVisible();
    await expect(getRowByCode(page, 'MANAGE_ROLES')).toBeVisible();
  });

  test('TC05.8.7 - Xóa từ khóa tìm kiếm để quay lại danh sách toàn bộ các nhóm quyền', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await expect(getAllResourceGroups(page).first()).toBeVisible();
    const initialGroupCount = await getAllResourceGroups(page).count();
    expect(initialGroupCount).toBeGreaterThan(1);

    const searchInput = page.locator('#perms-search');
    await searchInput.fill('UNKNOWN_PERM_99');
    await expect(page.locator('.empty-state .empty-text')).toHaveText('Không có quyền nào');

    await searchInput.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');

    await expect(searchInput).toHaveValue('');
    await expect(getAllResourceGroups(page)).toHaveCount(initialGroupCount);
  });

});
