import { test, expect, Page } from '@playwright/test';
import * as path from 'path';

const HR_STATE_PATH = path.join(__dirname, '../.auth/hr.json');

const MOCK_SHIFTS = [
  {
    id: 'ws-1',
    name: 'Ca hành chính',
    code: 'SHIFT_OFFICE',
    startTime: '08:00',
    endTime: '17:00',
    breakDuration: 1.0,
    description: 'Ca làm việc tiêu chuẩn',
    isActive: true,
    isNightShift: false,
    createdAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 'ws-2',
    name: 'Ca sáng',
    code: 'SHIFT_MORNING',
    startTime: '06:00',
    endTime: '14:00',
    breakDuration: 0.5,
    description: 'Ca sáng nhà hàng',
    isActive: true,
    isNightShift: false,
    createdAt: '2026-10-02T08:00:00Z',
  },
  {
    id: 'ws-3',
    name: 'Ca tối dự phòng',
    code: 'SHIFT_EVENING',
    startTime: '14:00',
    endTime: '22:00',
    breakDuration: 0.5,
    description: 'Ca tối tạm ngưng',
    isActive: false,
    isNightShift: false,
    createdAt: '2026-10-03T08:00:00Z',
  },
];

const DEFAULT_STATS = { total: 6, active: 4, inactive: 1, deleted: 1 };

async function mockWorkShiftsApi(
  page: Page,
  shifts: any[] = MOCK_SHIFTS,
  stats: any = DEFAULT_STATS,
  pagination = { page: 0, size: 10, totalItems: shifts.length, totalPages: 1 }
) {
  await page.route('**/work-shifts/stats', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: stats }),
    });
  });

  await page.route('**/work-shifts?*', async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: shifts, pagination }),
      });
    } else {
      await route.continue();
    }
  });
}

function getModal(page: Page) {
  return page.locator('.modal');
}

function getModalInputByLabel(page: Page, labelText: string) {
  return page
    .locator('.modal .field-group', { has: page.locator('.field-label', { hasText: labelText }) })
    .locator('input, textarea');
}

test.describe('TC10 - Trang Ca làm', () => {
  test.use({ storageState: HR_STATE_PATH });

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

