import { test, expect } from '../../fixtures/hr.fixture';
import { mockWorkShiftsApi } from '../../helpers/work-shifts/api';
import { MOCK_SHIFTS } from '../../helpers/work-shifts/data';
import { getModal } from '../../helpers/work-shifts/page';


test.describe('TC10 - Trang Ca làm', () => {
  // ─── TC10.10: Xoá ca làm ─────────────────────────────────────────────────────
  test('TC10.10.1 - Hiển thị modal xác nhận khi nhấn nút Xóa ca làm', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Xóa' }).click();
    const modal = getModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Xác nhận xóa');
    await expect(modal).toContainText('Bạn có chắc muốn xóa ca làm Ca hành chính?');
    await expect(modal.getByRole('button', { name: 'Hủy' })).toBeVisible();
    await expect(modal.getByRole('button', { name: 'Xóa' })).toBeVisible();
  });

  test('TC10.10.2 - Hủy thao tác xóa ca làm', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Xóa' }).click();
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();

    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Ca hành chính' })).toBeVisible();
  });

  test('TC10.10.3 - Xác nhận xóa ca làm thành công', async ({ page }) => {
    const shifts = MOCK_SHIFTS.map((s) => ({ ...s }));
    await mockWorkShiftsApi(page, shifts);
    await page.route('**/work-shifts/ws-1', async (route) => {
      if (route.request().method() === 'DELETE') {
        const idx = shifts.findIndex((s) => s.id === 'ws-1');
        if (idx !== -1) shifts.splice(idx, 1);
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
      }
    });

    await page.goto('/hr/work-shifts');
    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Xóa' }).click();
    await getModal(page).getByRole('button', { name: 'Xóa' }).click();

    await expect(page.getByText('Đã xóa ca làm')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Ca hành chính' })).toHaveCount(0);
  });
});
