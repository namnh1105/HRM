import { test, expect } from '../../fixtures/hr.fixture';
import { mockAttendancesApi } from '../../helpers/attendances/api';

test.describe('TC09 - Trang Chấm công', () => {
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
});
