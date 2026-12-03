import { test, expect } from '../../fixtures/hr.fixture';
import { mockWorkShiftsApi } from '../../helpers/work-shifts/api';
import { DEFAULT_STATS, MOCK_SHIFTS } from '../../helpers/work-shifts/data';
import { getModal, getModalInputByLabel } from '../../helpers/work-shifts/page';


test.describe('TC10 - Trang Ca làm', () => {
  // ─── TC10.6: Thêm ca làm mới ─────────────────────────────────────────────────
  test('TC10.6.1 - Mở popup Thêm ca làm', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    const modal = getModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Thêm ca làm');
    await expect(getModalInputByLabel(page, 'Tên ca')).toBeVisible();
    await expect(getModalInputByLabel(page, 'Mã ca (Cố định)')).toBeVisible();
    await expect(getModalInputByLabel(page, 'Giờ vào')).toBeVisible();
    await expect(getModalInputByLabel(page, 'Giờ ra')).toBeVisible();
    await expect(getModalInputByLabel(page, 'Nghỉ giữa ca (giờ)')).toBeVisible();
    await expect(modal.locator('#ws-active')).toBeVisible();
    await expect(modal.locator('#ws-night')).toBeVisible();
    await expect(getModalInputByLabel(page, 'Mô tả')).toBeVisible();
  });

  test('TC10.6.2 - Tự động viết hoa Mã ca khi nhập liệu', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    const codeInput = getModalInputByLabel(page, 'Mã ca (Cố định)');
    await codeInput.fill('shift_morning');
    await expect(codeInput).toHaveValue('SHIFT_MORNING');
  });

  test('TC10.6.3 - Thêm ca làm việc hành chính thành công với thông tin hợp lệ', async ({ page }) => {
    const shifts = [...MOCK_SHIFTS];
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
    await page.route('**/work-shifts', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        const created = { id: 'ws-new', ...body, createdAt: '2026-11-01T08:00:00Z' };
        shifts.push(created);
        stats.total += 1;
        stats.active += 1;
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: created }) });
      }
    });

    await page.goto('/hr/work-shifts');
    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca hành chính mới');
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill('SHIFT_OFFICE_NEW');
    await getModalInputByLabel(page, 'Giờ vào').fill('08:00');
    await getModalInputByLabel(page, 'Giờ ra').fill('17:00');
    await getModalInputByLabel(page, 'Nghỉ giữa ca (giờ)').fill('1');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Thêm mới thành công')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    const newRow = page.locator('tbody tr', { hasText: 'Ca hành chính mới' });
    await expect(newRow).toBeVisible();
    await expect(newRow.locator('.badge-green')).toHaveText('Đang bật');
    await page.reload();
    await expect(page.locator('.stat-card', { hasText: 'Tổng số ca' }).locator('.stat-value')).toHaveText('7');
  });

  test('TC10.6.4 - Thêm ca làm việc ban đêm thành công với thông tin hợp lệ', async ({ page }) => {
    const shifts = [...MOCK_SHIFTS];
    await mockWorkShiftsApi(page, shifts);
    await page.route('**/work-shifts', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        const created = { id: 'ws-night', ...body, createdAt: '2026-11-01T08:00:00Z' };
        shifts.push(created);
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: created }) });
      }
    });

    await page.goto('/hr/work-shifts');
    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca đêm');
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill('SHIFT_NIGHT');
    await getModalInputByLabel(page, 'Giờ vào').fill('22:00');
    await getModalInputByLabel(page, 'Giờ ra').fill('06:00');
    await getModal(page).locator('#ws-night').check();
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Thêm mới thành công')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Ca đêm' })).toBeVisible();
  });

  test('TC10.6.5 - Thêm ca làm thất bại khi để trống Tên ca', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill('SHIFT_NIGHT');
    await getModalInputByLabel(page, 'Giờ vào').fill('22:00');
    await getModalInputByLabel(page, 'Giờ ra').fill('06:00');
    await getModal(page).locator('#ws-night').check();
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Vui lòng nhập tên ca')).toBeVisible();
  });

  test('TC10.6.6 - Thêm ca làm thất bại khi để trống Mã ca', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca đêm 1');
    await getModalInputByLabel(page, 'Giờ vào').fill('22:00');
    await getModalInputByLabel(page, 'Giờ ra').fill('06:00');
    await getModal(page).locator('#ws-night').check();
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Vui lòng nhập mã ca')).toBeVisible();
  });

  test('TC10.6.7 - Thêm ca làm thất bại khi nhập trùng Mã ca', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: frontend chỉ hiển thị "Thao tác thất bại" thay vì thông báo chi tiết');
    await mockWorkShiftsApi(page);
    await page.route('**/work-shifts', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Mã ca đã tồn tại trong hệ thống' }),
        });
      }
    });

    await page.goto('/hr/work-shifts');
    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca đêm 1');
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill('SHIFT_NIGHT');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Mã ca đã tồn tại trong hệ thống')).toBeVisible({ timeout: 2000 });
  });

  test('TC10.6.8 - Thêm ca làm thất bại khi Tên ca chỉ có khoảng trắng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: chưa validate tên ca chỉ chứa khoảng trắng');
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill(' ');
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill('SHIFT_TEST');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Tên ca không được để trống hoặc chỉ chứa khoảng trắng')).toBeVisible({ timeout: 2000 });
  });

  test('TC10.6.9 - Thêm ca làm thất bại khi Mã ca chỉ có khoảng trắng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: chưa validate mã ca chỉ chứa khoảng trắng');
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca sáng');
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill(' ');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Mã ca không được để trống hoặc chỉ chứa khoảng trắng')).toBeVisible({ timeout: 2000 });
  });

  test('TC10.6.10 - Thêm ca làm thất bại khi Mã ca chứa khoảng trắng hoặc ký tự đặc biệt', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: chưa validate ký tự đặc biệt trong mã ca');
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca chiều');
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill('SHIFT CHIEU@1');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(
      page.getByText('Mã ca chỉ được chứa chữ cái, số và dấu gạch dưới, không chứa khoảng trắng hay ký tự đặc biệt')
    ).toBeVisible({ timeout: 2000 });
  });

  test('TC10.6.11 - Thêm ca làm thất bại khi Giờ ra <= Giờ vào ở ca ngày thông thường', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: chưa validate giờ ra <= giờ vào cho ca ngày');
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca sáng lỗi');
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill('SHIFT_ERR1');
    await getModalInputByLabel(page, 'Giờ vào').fill('08:00');
    await getModalInputByLabel(page, 'Giờ ra').fill('08:00');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(
      page.getByText('Đối với ca ngày thông thường, giờ ra phải lớn hơn giờ vào (hoặc tích chọn Ca đêm nếu làm việc qua đêm)')
    ).toBeVisible({ timeout: 2000 });
  });

  test('TC10.6.12 - Thêm ca làm thất bại khi Thời gian nghỉ giữa ca là số âm', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: chưa validate thời gian nghỉ giữa ca < 0');
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca chiều');
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill('SHIFT_AFT');
    await getModalInputByLabel(page, 'Nghỉ giữa ca (giờ)').fill('-1');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Thời gian nghỉ giữa ca không được nhỏ hơn 0')).toBeVisible({ timeout: 2000 });
  });

  test('TC10.6.13 - Thêm ca làm thất bại khi Thời gian nghỉ giữa ca >= Tổng thời lượng ca', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC10.csv: chưa validate thời gian nghỉ >= tổng thời lượng ca');
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca 4 tiếng');
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill('SHIFT_4H');
    await getModalInputByLabel(page, 'Giờ vào').fill('08:00');
    await getModalInputByLabel(page, 'Giờ ra').fill('12:00');
    await getModalInputByLabel(page, 'Nghỉ giữa ca (giờ)').fill('4.5');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Thời gian nghỉ giữa ca không được vượt quá tổng thời gian của ca làm việc')).toBeVisible({
      timeout: 2000,
    });
  });

  test('TC10.6.14 - Thêm ca làm thành công ở trạng thái Không kích hoạt', async ({ page }) => {
    const shifts = [...MOCK_SHIFTS];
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
    await page.route('**/work-shifts', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        const created = { id: 'ws-spare', ...body, createdAt: '2026-11-01T08:00:00Z' };
        shifts.push(created);
        stats.inactive += 1;
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: created }) });
      }
    });

    await page.goto('/hr/work-shifts');
    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModalInputByLabel(page, 'Tên ca').fill('Ca tăng cường dự phòng');
    await getModalInputByLabel(page, 'Mã ca (Cố định)').fill('SHIFT_SPARE');
    await getModalInputByLabel(page, 'Giờ vào').fill('13:00');
    await getModalInputByLabel(page, 'Giờ ra').fill('21:00');
    await getModal(page).locator('#ws-active').uncheck();
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Thêm mới thành công')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    const row = page.locator('tbody tr', { hasText: 'Ca tăng cường dự phòng' });
    await expect(row).toBeVisible();
    await expect(row.locator('.badge-amber')).toHaveText('Đang tắt');
    await page.reload();
    await expect(page.locator('.stat-card', { hasText: 'Ngưng hoạt động' }).locator('.stat-value')).toHaveText('2');
  });

  test('TC10.6.15 - Đóng modal khi nhấn nút Hủy', async ({ page }) => {
    await mockWorkShiftsApi(page);
    await page.goto('/hr/work-shifts');

    await page.getByRole('button', { name: /Thêm ca/i }).click();
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();

    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr')).toHaveCount(3);
  });
});
