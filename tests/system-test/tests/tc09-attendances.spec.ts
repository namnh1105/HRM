import { test, expect, Page } from '@playwright/test';
import * as path from 'path';

const HR_STATE_PATH = path.join(__dirname, '../.auth/hr.json');

const MOCK_STORES = [
  { id: 'store-1', name: 'Chi nhánh Hoàn Kiếm', code: 'STORE_HK', isActive: true },
  { id: 'store-2', name: 'Chi nhánh Quận 1', code: 'STORE_Q1', isActive: true },
  { id: 'store-empty', name: 'Chi nhánh Mới', code: 'STORE_NEW', isActive: true },
];

const MOCK_EMPLOYEES_S1 = [
  { id: 'emp-1', fullName: 'Nguyễn Văn An', email: 'an@company.com' },
  { id: 'emp-2', fullName: 'Trần Thị Bình', email: 'binh@company.com' },
];

const MOCK_EMPLOYEES_S2 = [
  { id: 'emp-3', fullName: 'Lê Hoàng Nam', email: 'nam@company.com' },
];

async function mockAttendancesApi(
  page: Page,
  options?: {
    attendancesByStore?: Record<string, any[]>;
    employeesByStore?: Record<string, any[]>;
  }
) {
  const employeesByStore = options?.employeesByStore ?? {
    'store-1': MOCK_EMPLOYEES_S1,
    'store-2': MOCK_EMPLOYEES_S2,
    'store-empty': [],
  };

  const attendancesByStore = options?.attendancesByStore ?? {
    'store-1': [],
    'store-2': [],
    'store-empty': [],
  };

  await page.route('**/stores', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: MOCK_STORES }),
    });
  });

  await page.route('**/employees/store/**', async (route) => {
    const url = route.request().url();
    const match = url.match(/employees\/store\/([^/?]+)/);
    const storeId = match?.[1] ?? 'store-1';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: employeesByStore[storeId] ?? [] }),
    });
  });

  await page.route('**/attendances/store/*/history*', async (route) => {
    const url = route.request().url();
    const match = url.match(/attendances\/store\/([^/]+)\/history/);
    const storeId = match?.[1] ?? 'store-1';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: attendancesByStore[storeId] ?? [] }),
    });
  });
}

test.describe('TC09 - Trang Chấm công', () => {
  test.use({ storageState: HR_STATE_PATH });

  // ─── TC09.1: Giao diện ───────────────────────────────────────────────────────
  test('TC09.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Bảng chấm công', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page);
    await page.goto('/hr/attendances');

    await expect(page.locator('.page-title')).toHaveText('Bảng chấm công');
    await expect(page.locator('.page-subtitle')).toHaveText('Theo dõi chi tiết giờ vào/ra theo từng cơ sở.');
    await expect(page.getByText('Tháng 11/2026')).toBeVisible();
    await expect(page.locator('select.field-input')).toBeVisible();
    await expect(page.locator('input[type="month"]')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  test('TC09.1.2 - Kiểm tra cố định cột Nhân viên khi cuộn ngang bảng (Sticky Column)', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 700 });
    await mockAttendancesApi(page);
    await page.goto('/hr/attendances');

    const stickyTh = page.locator('thead th', { hasText: 'Nhân viên' });
    const stickyTd = page.locator('tbody tr').first().locator('td').first();

    await expect(stickyTh).toHaveCSS('position', 'sticky');
    await expect(stickyTh).toHaveCSS('left', '0px');
    await expect(stickyTd).toHaveCSS('position', 'sticky');
    await expect(stickyTd).toHaveCSS('left', '0px');

    const scrollContainer = page.locator('table').locator('..');
    await scrollContainer.evaluate((el) => {
      el.scrollLeft = 600;
    });

    const box = await stickyTd.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    await expect(stickyTd).toBeVisible();
  });

  // ─── TC09.2: Lọc bảng chấm công theo chi nhánh ───────────────────────────────
  test('TC09.2.1 - Tự động chọn chi nhánh đầu tiên khi tải trang', async ({ page }) => {
    await mockAttendancesApi(page);
    await page.goto('/hr/attendances');

    await expect(page.locator('select.field-input')).toHaveValue('store-1');
    await expect(page.locator('tbody')).toContainText('Nguyễn Văn An');
    await expect(page.locator('tbody')).toContainText('Trần Thị Bình');
  });

  test('TC09.2.2 - Chuyển đổi lọc bảng chấm công sang chi nhánh khác', async ({ page }) => {
    await mockAttendancesApi(page);
    await page.goto('/hr/attendances');

    await page.locator('select.field-input').selectOption({ label: 'Chi nhánh Quận 1' });
    await expect(page.locator('tbody')).toContainText('Lê Hoàng Nam');
    await expect(page.locator('tbody')).not.toContainText('Nguyễn Văn An');
  });

  test('TC09.2.3 - Hiển thị bảng khi chi nhánh chưa có nhân viên nào', async ({ page }) => {
    await mockAttendancesApi(page);
    await page.goto('/hr/attendances');

    await page.locator('select.field-input').selectOption('store-empty');
    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-text')).toHaveText('Không có nhân viên nào');
  });

  // ─── TC09.3: Lọc bảng chấm công theo thời gian ───────────────────────────────
  test('TC09.3.1 - Tự động chọn tháng và năm hiện tại khi vào trang', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page);
    await page.goto('/hr/attendances');

    await expect(page.locator('input[type="month"]')).toHaveValue('2026-11');
    await expect(page.getByText('Tháng 11/2026')).toBeVisible();
  });

  test('TC09.3.2 - Thay đổi tháng lọc có 31 ngày', async ({ page }) => {
    await mockAttendancesApi(page);
    await page.goto('/hr/attendances');

    await page.locator('input[type="month"]').fill('2026-10');
    await expect(page.getByText('Tháng 10/2026')).toBeVisible();
    // 1 cột Nhân viên + 31 cột ngày + 4 cột tổng hợp (✓, U, V, P) = 36 cột
    await expect(page.locator('thead th')).toHaveCount(36);
    await expect(page.locator('thead th').nth(31)).toHaveText('31');
  });

  test('TC09.3.3 - Thay đổi tháng lọc sang Tháng 2 (28 ngày)', async ({ page }) => {
    await mockAttendancesApi(page);
    await page.goto('/hr/attendances');

    await page.locator('input[type="month"]').fill('2026-02');
    await expect(page.getByText('Tháng 02/2026')).toBeVisible();
    // 1 cột Nhân viên + 28 cột ngày + 4 cột tổng hợp = 33 cột
    await expect(page.locator('thead th')).toHaveCount(33);
    await expect(page.locator('thead th').nth(28)).toHaveText('28');
  });

  test('TC09.3.4 - Lọc bảng chấm công trong quá khứ', async ({ page }) => {
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'a-sep',
            employeeId: 'emp-1',
            workDate: '2026-09-10',
            checkInTime: '08:00:00',
            checkOutTime: '17:00:00',
            status: 'ON_TIME',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    await page.locator('input[type="month"]').fill('2026-09');
    await expect(page.getByText('Tháng 09/2026')).toBeVisible();
    await expect(page.locator('tbody tr').first()).toContainText('08:00 - 17:00');
  });

  // ─── TC09.4: Hiển thị chi tiết giờ & Trạng thái ô chấm công ──────────────────
  test('TC09.4.1 - Hiển thị ngày chấm công đi làm đúng giờ (On-time)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'att-1',
            employeeId: 'emp-1',
            workDate: '2026-11-02',
            checkInTime: '08:00:00',
            checkOutTime: '17:00:00',
            status: 'ON_TIME',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    const cell = page.locator('tbody tr').first().getByText('08:00 - 17:00');
    await expect(cell).toBeVisible();
  });

  test('TC09.4.2 - Hiển thị ngày chấm công đi muộn hoặc về sớm', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'att-2',
            employeeId: 'emp-1',
            workDate: '2026-11-03',
            checkInTime: '08:35:00',
            checkOutTime: '17:00:00',
            status: 'LATE',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    const cell = page.locator('tbody tr').first().getByText('08:35 - 17:00');
    await expect(cell).toBeVisible();
  });

  test('TC09.4.3 - Hiển thị ngày nhân viên đã check-in nhưng chưa check-out', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'att-3',
            employeeId: 'emp-1',
            workDate: '2026-11-04',
            checkInTime: '08:00:00',
            checkOutTime: null,
            status: 'ON_TIME',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    await expect(page.locator('tbody tr').first().getByText('08:00 - ...')).toBeVisible();
  });

  test('TC09.4.4 - Hiển thị ngày nhân viên nghỉ phép có phép', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'att-4',
            employeeId: 'emp-1',
            workDate: '2026-11-05',
            status: 'LEAVE',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    const day5Cell = page.locator('tbody tr').first().locator('td').nth(5);
    await expect(day5Cell).toHaveText('P');
  });

  test('TC09.4.5 - Hiển thị ngày nhân viên vắng mặt không phép', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'att-5',
            employeeId: 'emp-1',
            workDate: '2026-11-06',
            status: 'ABSENT',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    const day6Cell = page.locator('tbody tr').first().locator('td').nth(6);
    await expect(day6Cell).toHaveText('V');
  });

  test('TC09.4.6 - Hiển thị ngày không có ca làm việc hoặc chưa phát sinh', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, { attendancesByStore: { 'store-1': [] } });
    await page.goto('/hr/attendances');

    const day1Cell = page.locator('tbody tr').first().locator('td').nth(1);
    await expect(day1Cell).toHaveText('—');
  });

  // ─── TC09.5: Cột tổng hợp thống kê công cuối bảng ────────────────────────────
  test('TC09.5.1 - Tính tổng số ngày làm việc đúng giờ (Cột ✓)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    const onTimeDays = Array.from({ length: 20 }, (_, i) => ({
      id: `ok-${i + 1}`,
      employeeId: 'emp-1',
      workDate: `2026-11-${String(i + 1).padStart(2, '0')}`,
      checkInTime: '08:00:00',
      checkOutTime: '17:00:00',
      status: 'ON_TIME',
    }));
    await mockAttendancesApi(page, { attendancesByStore: { 'store-1': onTimeDays } });
    await page.goto('/hr/attendances');

    const row = page.locator('tbody tr').first();
    // 1 cột tên + 30 ngày -> cột 31 là ✓
    await expect(row.locator('td').nth(31)).toHaveText('20');
  });

  test('TC09.5.2 - Tính tổng số lần đi muộn / về sớm (Cột U)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    const lateDays = [1, 2, 3].map((d) => ({
      id: `late-${d}`,
      employeeId: 'emp-1',
      workDate: `2026-11-0${d}`,
      checkInTime: '08:40:00',
      checkOutTime: '17:00:00',
      status: 'LATE',
    }));
    await mockAttendancesApi(page, { attendancesByStore: { 'store-1': lateDays } });
    await page.goto('/hr/attendances');

    const row = page.locator('tbody tr').first();
    await expect(row.locator('td').nth(32)).toHaveText('3');
  });

  test('TC09.5.3 - Tính tổng số ngày vắng mặt không phép (Cột V)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [{ id: 'abs-1', employeeId: 'emp-1', workDate: '2026-11-05', status: 'ABSENT' }],
      },
    });
    await page.goto('/hr/attendances');

    const row = page.locator('tbody tr').first();
    await expect(row.locator('td').nth(33)).toHaveText('1');
  });

  test('TC09.5.4 - Tính tổng số ngày nghỉ phép (Cột P)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          { id: 'lv-1', employeeId: 'emp-1', workDate: '2026-11-05', status: 'LEAVE' },
          { id: 'lv-2', employeeId: 'emp-1', workDate: '2026-11-06', status: 'LEAVE' },
        ],
      },
    });
    await page.goto('/hr/attendances');

    const row = page.locator('tbody tr').first();
    await expect(row.locator('td').nth(34)).toHaveText('2');
  });
});

