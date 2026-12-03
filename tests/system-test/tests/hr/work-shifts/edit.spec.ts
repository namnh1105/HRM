import { test, expect } from '../../fixtures/hr.fixture';
import { mockWorkShiftsApi } from '../../helpers/work-shifts/api';
import { DEFAULT_STATS, MOCK_SHIFTS } from '../../helpers/work-shifts/data';
import { getModal, getModalInputByLabel } from '../../helpers/work-shifts/page';


test.describe('TC10 - Trang Ca làm', () => {
  // ─── TC10.9: Sửa ca làm ──────────────────────────────────────────────────────
  test('TC10.9.1 - Mở modal Sửa và kiểm tra trường Mã ca bị ẩn', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    const modal = getModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Sửa ca làm');
    await expect(getModalInputByLabel(page, 'Tên ca')).toHaveValue('Ca hành chính');
    await expect(modal.locator('.field-label', { hasText: 'Mã ca (Cố định)' })).toHaveCount(0);
  });

  test('TC10.9.2 - Cập nhật thông tin ca làm thành công', async ({ page }) => {
    const shifts = MOCK_SHIFTS.map((s) => ({ ...s }));
    await mockWorkShiftsApi(page, shifts);
    await page.route('**/work-shifts/ws-1', async (route) => {
      if (route.request().method() === 'PUT') {
        const body = route.request().postDataJSON();
        Object.assign(shifts[0], body);
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: shifts[0] }) });
      }
    });

    await page.goto('/hr/work-shifts');
    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca hành chính văn phòng');
    await getModalInputByLabel(page, 'Giờ vào').fill('08:30');
    await getModalInputByLabel(page, 'Giờ ra').fill('17:30');
    await getModalInputByLabel(page, 'Nghỉ giữa ca (giờ)').fill('1');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    const row = page.locator('tbody tr', { hasText: 'Ca hành chính văn phòng' });
    await expect(row).toContainText('08:30');
    await expect(row).toContainText('17:30');
  });

  test('TC10.9.3 - Bật / Tắt trạng thái kích hoạt ca làm', async ({ page }) => {
    const shifts = MOCK_SHIFTS.map((s) => ({ ...s }));
    const stats = { ...DEFAULT_STATS };
    await page.route('**/work-shifts/stats', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: stats }) });
    });
    await page.route('**/work-shifts?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: shifts, pagination: { page: 0, size: 10, totalItems: shifts.length, totalPages: 1 } }),
      });
    });
    await page.route('**/work-shifts/ws-1', async (route) => {
      if (route.request().method() === 'PUT') {
        const body = route.request().postDataJSON();
        Object.assign(shifts[0], body);
        stats.active -= 1;
        stats.inactive += 1;
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: shifts[0] }) });
      }
    });

    await page.goto('/hr/work-shifts');
    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    await getModal(page).locator('#ws-active').uncheck();
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: 'Ca hành chính' }).locator('.badge-amber')).toHaveText('Đang tắt');
    await expect(page.locator('.stat-card', { hasText: 'Ngưng hoạt động' }).locator('.stat-value')).toHaveText('2');
    await expect(page.locator('.stat-card', { hasText: 'Đang hoạt động' }).locator('.stat-value')).toHaveText('3');
  });

  test('TC10.9.4 - Cập nhật thất bại khi xóa trống Tên ca', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Vui lòng nhập tên ca')).toBeVisible();
  });

  test('TC10.9.5 - Cập nhật thất bại khi sửa Tên ca chỉ có khoảng trắng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: chưa validate tên ca chỉ chứa khoảng trắng');
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Tên ca').fill(' ');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Tên ca không được để trống hoặc chỉ chứa khoảng trắng')).toBeVisible({ timeout: 2000 });
  });

  test('TC10.9.6 - Cập nhật thất bại khi Giờ ra <= Giờ vào ở ca ngày thông thường', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: chưa validate giờ ra <= giờ vào cho ca ngày');
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Giờ vào').fill('08:00');
    await getModalInputByLabel(page, 'Giờ ra').fill('07:30');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Đối với ca ngày thông thường, giờ ra phải lớn hơn giờ vào')).toBeVisible({ timeout: 2000 });
  });

  test('TC10.9.7 - Chuyển đổi ca làm việc thành ca đêm thành công', async ({ page }) => {
    const shifts = MOCK_SHIFTS.map((s) => ({ ...s }));
    await mockWorkShiftsApi(page, shifts);
    await page.route('**/work-shifts/ws-1', async (route) => {
      if (route.request().method() === 'PUT') {
        const body = route.request().postDataJSON();
        Object.assign(shifts[0], body);
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: shifts[0] }) });
      }
    });

    await page.goto('/hr/work-shifts');
    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca trực đêm');
    await getModalInputByLabel(page, 'Giờ vào').fill('21:00');
    await getModalInputByLabel(page, 'Giờ ra').fill('05:00');
    await getModal(page).locator('#ws-night').check();
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    const row = page.locator('tbody tr', { hasText: 'Ca trực đêm' });
    await expect(row).toContainText('21:00');
    await expect(row).toContainText('05:00');
  });

  test('TC10.9.8 - Cập nhật thất bại khi sửa Thời gian nghỉ giữa ca là số âm', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: chưa validate thời gian nghỉ giữa ca < 0');
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Nghỉ giữa ca (giờ)').fill('-1');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Thời gian nghỉ giữa ca không được nhỏ hơn 0')).toBeVisible({ timeout: 2000 });
  });

  test('TC10.9.9 - Cập nhật thất bại khi Thời gian nghỉ giữa ca >= Tổng thời lượng ca', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: chưa validate thời gian nghỉ >= tổng thời lượng ca');
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Giờ vào').fill('08:00');
    await getModalInputByLabel(page, 'Giờ ra').fill('12:00');
    await getModalInputByLabel(page, 'Nghỉ giữa ca (giờ)').fill('4.5');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Thời gian nghỉ giữa ca không được vượt quá tổng thời gian của ca làm việc')).toBeVisible({
      timeout: 2000,
    });
  });

  test('TC10.9.10 - Hủy thao tác sửa ca làm', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca sửa dở dang');
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();

    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Ca hành chính' })).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: 'Ca sửa dở dang' })).toHaveCount(0);
  });
});
