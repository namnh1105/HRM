import { test, expect } from '../../fixtures/hr.fixture';
import { mockWorkShiftsApi } from '../../helpers/work-shifts/api';
import { DEFAULT_STATS, MOCK_SHIFTS } from '../../helpers/work-shifts/data';


test.describe('TC10 - Trang Ca làm', () => {
  // ─── TC10.1: Giao diện ───────────────────────────────────────────────────────
  test('TC10.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Ca làm việc', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await expect(page.locator('.page-title')).toHaveText('Ca làm việc');
    await expect(page.locator('.page-subtitle')).toHaveText('Cấu hình danh sách ca làm và giờ hành chính');
    await expect(page.getByRole('button', { name: /Thêm ca/i })).toBeVisible();

    await expect(page.locator('.stat-card')).toHaveCount(4);
    await expect(page.locator('.stat-card', { hasText: 'Tổng số ca' })).toBeVisible();
    await expect(page.locator('.stat-card', { hasText: 'Đang hoạt động' })).toBeVisible();
    await expect(page.locator('.stat-card', { hasText: 'Ngưng hoạt động' })).toBeVisible();
    await expect(page.locator('.stat-card', { hasText: 'Đã xóa' })).toBeVisible();

    await expect(page.getByRole('button', { name: 'Tất cả' })).toBeVisible();
    await expect(page.getByPlaceholder('Tìm tên ca...')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  // ─── TC10.2: Thẻ Tổng số ca ──────────────────────────────────────────────────
  test('TC10.2.1 - Hiển thị tổng số ca làm việc có trong hệ thống', async ({ page }) => {
    await mockWorkShiftsApi(page, MOCK_SHIFTS, { total: 6, active: 4, inactive: 1, deleted: 1 });
    await page.goto('/hr/work-shifts');

    const card = page.locator('.stat-card', { hasText: 'Tổng số ca' });
    await expect(card).toBeVisible();
    await expect(card.locator('.stat-value')).toHaveText('6');
  });

  test('TC10.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng số ca)', async ({ page }) => {
    await mockWorkShiftsApi(page, [], null);
    await page.goto('/hr/work-shifts');

    const card = page.locator('.stat-card', { hasText: 'Tổng số ca' });
    await expect(card.locator('.stat-value')).toHaveText(/^(0|—)$/);
  });

  // ─── TC10.3: Thẻ Đang hoạt động ──────────────────────────────────────────────
  test('TC10.3.1 - Hiển thị số lượng ca làm việc đang kích hoạt', async ({ page }) => {
    await mockWorkShiftsApi(page, MOCK_SHIFTS, { total: 6, active: 4, inactive: 1, deleted: 1 });
    await page.goto('/hr/work-shifts');

    const card = page.locator('.stat-card', { hasText: 'Đang hoạt động' });
    await expect(card).toBeVisible();
    await expect(card.locator('.stat-value')).toHaveText('4');
  });

  test('TC10.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang hoạt động)', async ({ page }) => {
    await mockWorkShiftsApi(page, [], null);
    await page.goto('/hr/work-shifts');

    const card = page.locator('.stat-card', { hasText: 'Đang hoạt động' });
    await expect(card.locator('.stat-value')).toHaveText(/^(0|—)$/);
  });

  // ─── TC10.4: Thẻ Ngưng hoạt động ─────────────────────────────────────────────
  test('TC10.4.1 - Hiển thị số lượng ca làm việc đang tắt/ngưng áp dụng', async ({ page }) => {
    await mockWorkShiftsApi(page, MOCK_SHIFTS, { total: 6, active: 4, inactive: 1, deleted: 1 });
    await page.goto('/hr/work-shifts');

    const card = page.locator('.stat-card', { hasText: 'Ngưng hoạt động' });
    await expect(card).toBeVisible();
    await expect(card.locator('.stat-value')).toHaveText('1');
  });

  test('TC10.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Ngưng hoạt động)', async ({ page }) => {
    await mockWorkShiftsApi(page, [], null);
    await page.goto('/hr/work-shifts');

    const card = page.locator('.stat-card', { hasText: 'Ngưng hoạt động' });
    await expect(card.locator('.stat-value')).toHaveText(/^(0|—)$/);
  });

  // ─── TC10.5: Thẻ Đã xoá ──────────────────────────────────────────────────────
  test('TC10.5.1 - Hiển thị số lượng ca làm việc đã bị xóa', async ({ page }) => {
    await mockWorkShiftsApi(page, MOCK_SHIFTS, { total: 6, active: 4, inactive: 1, deleted: 1 });
    await page.goto('/hr/work-shifts');

    const card = page.locator('.stat-card', { hasText: 'Đã xóa' });
    await expect(card).toBeVisible();
    await expect(card.locator('.stat-value')).toHaveText('1');
  });

  test('TC10.5.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đã xóa)', async ({ page }) => {
    await mockWorkShiftsApi(page, [], null);
    await page.goto('/hr/work-shifts');

    const card = page.locator('.stat-card', { hasText: 'Đã xóa' });
    await expect(card.locator('.stat-value')).toHaveText(/^(0|—)$/);
  });

  // ─── TC10.7: Danh sách ca làm ────────────────────────────────────────────────
  test('TC10.7.1 - Hiển thị đầy đủ thông tin các cột trong danh sách', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await expect(page.locator('thead th')).toHaveText(['Tên ca', 'Giờ vào', 'Giờ ra', 'Trạng thái', 'Ngày tạo', 'Hành động']);
    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow).toContainText('Ca hành chính');
    await expect(firstRow).toContainText('08:00');
    await expect(firstRow).toContainText('17:00');
    await expect(firstRow.getByRole('button', { name: 'Sửa' })).toBeVisible();
    await expect(firstRow.getByRole('button', { name: 'Xóa' })).toBeVisible();
  });

  test('TC10.7.2 - Chuyển trang và thay đổi kích thước trang', async ({ page }) => {
    await page.route('**/work-shifts/stats', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: DEFAULT_STATS }) });
    });
    await page.route('**/work-shifts?*', async (route) => {
      const url = route.request().url();
      const isPage1 = url.includes('page=1');
      const isSize20 = url.includes('size=20');
      const data = isPage1
        ? [{ id: 'ws-p2', name: 'Ca trang 2', code: 'SHIFT_P2', startTime: '09:00', endTime: '18:00', isActive: true }]
        : MOCK_SHIFTS;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data,
          pagination: { page: isPage1 ? 1 : 0, size: isSize20 ? 20 : 10, totalItems: 15, totalPages: isSize20 ? 1 : 2 },
        }),
      });
    });

    await page.goto('/hr/work-shifts');
    await page.getByRole('button', { name: /Sau|Next|›|>/i }).click();
    await expect(page.locator('tbody')).toContainText('Ca trang 2');

    const pageSizeSelect = page.locator('.pagination select, .table-pagination select').first();
    if (await pageSizeSelect.count()) {
      await pageSizeSelect.selectOption('20');
      await expect(pageSizeSelect).toHaveValue('20');
    }
  });

  test('TC10.7.3 - Hiển thị trạng thái rỗng khi không có ca làm', async ({ page }) => {
    await mockWorkShiftsApi(page, []);
    await page.goto('/hr/work-shifts');

    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy ca làm nào');
  });

  // ─── TC10.8: Tìm kiếm & Lọc ca làm ───────────────────────────────────────────
  test('TC10.8.1 - Tìm kiếm ca làm theo tên ca', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByPlaceholder('Tìm tên ca...').fill('hành chính');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('Ca hành chính');
  });

  test('TC10.8.2 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByPlaceholder('Tìm tên ca...').fill('CA_LAM_999');
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy ca làm nào');
  });

  test('TC10.8.3 - Lọc danh sách theo pill Đang bật', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: 'Đang bật' }).click();
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('tbody .badge-amber')).toHaveCount(0);
    await expect(page.locator('tbody .badge-green')).toHaveCount(2);
  });

  test('TC10.8.4 - Nhấn chọn pill Đang tắt', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: 'Đang tắt' }).click();
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody .badge-green')).toHaveCount(0);
    await expect(page.locator('tbody .badge-amber')).toHaveCount(1);
  });
});
