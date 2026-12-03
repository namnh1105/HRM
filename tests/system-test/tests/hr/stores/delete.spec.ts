import { test, expect } from '../../fixtures/hr.fixture';
import { mockStoresApi } from '../../helpers/stores/api';
import { MOCK_STORES } from '../../helpers/stores/data';
import { getModal, getModalInputByLabel } from '../../helpers/stores/page';

test.describe('TC08 - Trang Chi nhánh', () => {
  // ─── TC08.9: Xoá chi nhánh ───────────────────────────────────────────────────
  test('TC08.9.1 - Hiển thị modal xác nhận khi nhấn nút Xóa chi nhánh', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' }).getByRole('button', { name: 'Xóa' }).click();

    const modal = getModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Xác nhận xóa');
    await expect(modal).toContainText('Bạn có chắc muốn xóa chi nhánh Chi nhánh Hoàn Kiếm?');
    await expect(modal.getByRole('button', { name: 'Hủy' })).toBeVisible();
    await expect(modal.getByRole('button', { name: 'Xóa' })).toBeVisible();
  });

  test('TC08.9.2 - Hủy thao tác xóa chi nhánh', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' }).getByRole('button', { name: 'Xóa' }).click();
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();

    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' })).toBeVisible();
  });

  test('TC08.9.3 - Xác nhận xóa chi nhánh thành công', async ({ page }) => {
    let stores = MOCK_STORES.map((s) => ({ ...s }));
    await page.route('**/stores', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
    if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: stores }) });
      }
    });
    await page.route('**/stores/s1', async (route) => {
      if (route.request().method() === 'DELETE') {
        stores = stores.filter((s) => s.id !== 's1');
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
      }
    });

    await page.goto('/hr/stores');
    await page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' }).getByRole('button', { name: 'Xóa' }).click();
    await getModal(page).getByRole('button', { name: 'Xóa' }).click();

    await expect(page.getByText('Đã xóa chi nhánh')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' })).toHaveCount(0);
    await expect(page.locator('.stat-card', { hasText: 'Tổng chi nhánh' }).locator('.stat-value')).toHaveText('7');
  });
});
