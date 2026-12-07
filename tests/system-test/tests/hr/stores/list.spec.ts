import { test, expect } from '../../fixtures/hr.fixture';
import { mockStoresApi } from '../../helpers/stores/api';
import { MOCK_STORES } from '../../helpers/stores/data';
import { getModal, getModalInputByLabel } from '../../helpers/stores/page';

test.describe('TC08 - Trang Chi nhánh', () => {
  // ─── TC08.1: Giao diện ───────────────────────────────────────────────────────
  test('TC08.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Chi nhánh', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await expect(page.locator('.page-title')).toHaveText('Chi nhánh');
    await expect(page.locator('.page-subtitle')).toHaveText('Quản lý danh sách chi nhánh và thông tin liên hệ');
    await expect(page.getByRole('button', { name: /Thêm chi nhánh/i })).toBeVisible();

    await expect(page.locator('.stat-card')).toHaveCount(3);
    await expect(page.locator('.stat-card', { hasText: 'Tổng chi nhánh' })).toBeVisible();
    await expect(page.locator('.stat-card', { hasText: 'Đang hoạt động' })).toBeVisible();
    await expect(page.locator('.stat-card', { hasText: 'Ngưng hoạt động' })).toBeVisible();

    await expect(page.getByRole('button', { name: 'Tất cả' })).toBeVisible();
    await expect(page.getByPlaceholder('Tìm tên, mã, địa chỉ...')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  // ─── TC08.2: Thẻ Tổng chi nhánh ──────────────────────────────────────────────
  test('TC08.2.1 - Hiển thị tổng số lượng chi nhánh trong toàn hệ thống', async ({ page }) => {
    await mockStoresApi(page, MOCK_STORES);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Tổng chi nhánh' });
    await expect(card).toBeVisible();
    await expect(card.locator('.stat-value')).toHaveText('8');
  });

  test('TC08.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng chi nhánh)', async ({ page }) => {
    await mockStoresApi(page, null);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Tổng chi nhánh' });
    await expect(card.locator('.stat-value')).toHaveText(/^(0|—)$/);
  });

  // ─── TC08.3: Thẻ Đang hoạt động ──────────────────────────────────────────────
  test('TC08.3.1 - Hiển thị số lượng chi nhánh đang hoạt động', async ({ page }) => {
    await mockStoresApi(page, MOCK_STORES);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Đang hoạt động' });
    await expect(card).toBeVisible();
    await expect(card.locator('.stat-value')).toHaveText('6');
  });

  test('TC08.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang hoạt động)', async ({ page }) => {
    await mockStoresApi(page, null);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Đang hoạt động' });
    await expect(card.locator('.stat-value')).toHaveText(/^(0|—)$/);
  });

  // ─── TC08.4: Thẻ Ngưng hoạt động ─────────────────────────────────────────────
  test('TC08.4.1 - Hiển thị số lượng chi nhánh tạm dừng hoạt động', async ({ page }) => {
    await mockStoresApi(page, MOCK_STORES);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Ngưng hoạt động' });
    await expect(card).toBeVisible();
    await expect(card.locator('.stat-value')).toHaveText('2');
  });

  test('TC08.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Ngưng hoạt động)', async ({ page }) => {
    await mockStoresApi(page, null);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Ngưng hoạt động' });
    await expect(card.locator('.stat-value')).toHaveText(/^(0|—)$/);
  });

  // ─── TC08.6: Danh sách chi nhánh ─────────────────────────────────────────────
  test('TC08.6.1 - Hiển thị đầy đủ thông tin các cột trong danh sách', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    const headers = page.locator('thead th');
    await expect(headers).toHaveText(['Tên chi nhánh', 'Mã', 'Địa chỉ', 'Liên hệ', 'Trạng thái', 'Ngày tạo', 'Hành động']);

    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow).toContainText('Chi nhánh Hoàn Kiếm');
    await expect(firstRow).toContainText('STORE_HK');
    await expect(firstRow).toContainText('02431112222 • hoankiem@company.com');
    await expect(firstRow.getByRole('button', { name: 'Sửa' })).toBeVisible();
    await expect(firstRow.getByRole('button', { name: 'Xóa' })).toBeVisible();
  });

  test('TC08.6.2 - Hiển thị trạng thái rỗng khi không có chi nhánh', async ({ page }) => {
    await mockStoresApi(page, []);
    await page.goto('/hr/stores');

    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy chi nhánh nào');
  });

  // ─── TC08.7: Tìm kiếm & Lọc chi nhánh ────────────────────────────────────────
  test('TC08.7.1 - Tìm kiếm chi nhánh theo tên, mã hoặc địa chỉ', async ({ page }) => {
    await mockStoresApi(page);
    await page.route('**/stores/search?*', async (route) => {
      const hanoiStores = MOCK_STORES.filter((s) => s.address.includes('Hà Nội'));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: hanoiStores }),
      });
    });

    await page.goto('/hr/stores');
    await page.getByPlaceholder('Tìm tên, mã, địa chỉ...').fill('Hà Nội');

    await expect(page.locator('tbody tr')).toHaveCount(6);
    await expect(page.locator('tbody')).not.toContainText('TP.HCM');
  });

  test('TC08.7.2 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockStoresApi(page);
    await page.route('**/stores/search?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    });

    await page.goto('/hr/stores');
    await page.getByPlaceholder('Tìm tên, mã, địa chỉ...').fill('STORE_UNKNOWN_99');

    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy chi nhánh nào');
  });

  test('TC08.7.3 - Lọc danh sách theo pill Đang hoạt động', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: 'Đang hoạt động' }).click();

    await expect(page.locator('tbody tr')).toHaveCount(6);
    await expect(page.locator('tbody .badge-amber')).toHaveCount(0);
    await expect(page.locator('tbody .badge-green')).toHaveCount(6);
  });

  test('TC08.7.4 - Lọc danh sách theo pill Ngưng hoạt động', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: 'Ngưng hoạt động' }).click();

    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('tbody .badge-green')).toHaveCount(0);
    await expect(page.locator('tbody .badge-amber')).toHaveCount(2);
  });
});
