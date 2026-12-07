import { test, expect } from '../../fixtures/hr.fixture';
import type { Page } from '@playwright/test';
import { createPayrollState, generateRows, mockPayrollsApi } from '../../helpers/payrolls/api';
import { makeNovemberPayrolls, makePayroll, monthKey, type PayrollState } from '../../helpers/payrolls/data';

const URL_PATH = '/hr/payrolls';
const card = (page: Page, label: string) => page.locator('.stat-card', { hasText: label });
const NOV = () => createPayrollState({ [monthKey(2026, 11)]: makeNovemberPayrolls() });
const EMPTY = () => createPayrollState();
const generateBtn = (page: Page) => page.getByRole('button', { name: 'Tạo bảng lương' });
const penaltyShift = (page: Page) => page.getByPlaceholder('Phạt muộn/ca', { exact: true });
const allowanceInput = (page: Page) => page.getByPlaceholder('Phụ cấp', { exact: true });
const overwrite = (page: Page) => page.getByLabel('Ghi đè lương nháp');

test.describe('TC13 - Trang Bảng lương', () => {
  test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T10:00:00+07:00'));
  });

  // ─── TC13.1: Giao diện ───────────────────────────────────────────────────────
  test('TC13.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Bảng lương', async ({ page }) => {
    await mockPayrollsApi(page, NOV());
    await page.goto(URL_PATH);

    await expect(page.locator('.page-title')).toHaveText('Bảng lương');
    await expect(page.locator('.page-subtitle')).toHaveText('Tính lương theo chấm công và hợp đồng');
    await expect(page.getByRole('button', { name: 'Tạo bảng lương' })).toBeVisible();
    await expect(page.locator('.stat-card')).toHaveCount(4);

    const toolbar = page.locator('.toolbar-right');
    await expect(toolbar.locator('input[type="month"]')).toBeVisible();
    await expect(toolbar.getByPlaceholder('Phạt muộn/ca', { exact: true })).toBeVisible();
    await expect(toolbar.getByPlaceholder('Phụ cấp', { exact: true })).toBeVisible();
    await expect(toolbar.getByLabel('Ghi đè lương nháp')).toBeVisible();
    await expect(toolbar.getByRole('button', { name: 'Làm mới' })).toBeVisible();
    await expect(page.locator('thead th')).toHaveCount(11);
  });

  // ─── TC13.2: Thẻ Số nhân viên ────────────────────────────────────────────────
  test('TC13.2.1 - Hiển thị tổng số lượng nhân viên trong bảng lương', async ({ page }) => {
    await mockPayrollsApi(page, NOV());
    await page.goto(URL_PATH);

    await expect(card(page, 'Số nhân viên').locator('.stat-value')).toHaveText('15');
  });

  test('TC13.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Số nhân viên)', async ({ page }) => {
    await mockPayrollsApi(page, EMPTY());
    await page.goto(URL_PATH);

    await expect(card(page, 'Số nhân viên').locator('.stat-value')).toHaveText('0');
  });

  // ─── TC13.3: Thẻ Tổng phụ cấp ────────────────────────────────────────────────
  test('TC13.3.1 - Tính tổng phụ cấp của toàn bộ nhân viên trong tháng', async ({ page }) => {
    await mockPayrollsApi(page, NOV());
    await page.goto(URL_PATH);

    const value = card(page, 'Tổng phụ cấp').locator('.stat-value');
    await expect(value).toHaveAttribute('style', /var\(--green\)/);
    await expect(value).toHaveText('15.000.000 VNĐ');
  });

  test('TC13.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng phụ cấp)', async ({ page }) => {
    test.fail(true, 'Lệch đặc tả: khi rỗng trang hiển thị "0 VNĐ" (reduce → 0 → formatMoney) thay vì "—"');
    await mockPayrollsApi(page, EMPTY());
    await page.goto(URL_PATH);

    await expect(card(page, 'Tổng phụ cấp').locator('.stat-value')).toHaveText('—', { timeout: 2000 });
  });

  // ─── TC13.4: Thẻ Tổng phạt đi muộn ───────────────────────────────────────────
  test('TC13.4.1 - Tính tổng tiền phạt đi muộn của toàn bộ nhân viên trong tháng', async ({ page }) => {
    await mockPayrollsApi(page, NOV());
    await page.goto(URL_PATH);

    const value = card(page, 'Tổng phạt đi muộn').locator('.stat-value');
    await expect(value).toHaveAttribute('style', /var\(--red\)/);
    await expect(value).toHaveText('1.200.000 VNĐ');
  });

  test('TC13.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng phạt đi muộn)', async ({ page }) => {
    test.fail(true, 'Lệch đặc tả: khi rỗng trang hiển thị "0 VNĐ" thay vì "—"');
    await mockPayrollsApi(page, EMPTY());
    await page.goto(URL_PATH);

    await expect(card(page, 'Tổng phạt đi muộn').locator('.stat-value')).toHaveText('—', { timeout: 2000 });
  });

  // ─── TC13.5: Thẻ Tổng thực lãnh ──────────────────────────────────────────────
  test('TC13.5.1 - Tính tổng số tiền thực lãnh của toàn bộ nhân viên trong tháng', async ({ page }) => {
    await mockPayrollsApi(page, NOV());
    await page.goto(URL_PATH);

    const value = card(page, 'Tổng thực lãnh').locator('.stat-value');
    await expect(value).toHaveAttribute('style', /var\(--green\)/);
    await expect(value).toHaveText('185.500.000 VNĐ');
  });

  test('TC13.5.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng thực lãnh)', async ({ page }) => {
    test.fail(true, 'Lệch đặc tả: khi rỗng trang hiển thị "0 VNĐ" thay vì "—"');
    await mockPayrollsApi(page, EMPTY());
    await page.goto(URL_PATH);

    await expect(card(page, 'Tổng thực lãnh').locator('.stat-value')).toHaveText('—', { timeout: 2000 });
  });

  // ─── TC13.7: Lọc theo thời gian ──────────────────────────────────────────────
  test('TC13.7.1 - Tự động chọn tháng/năm hiện tại khi tải trang', async ({ page }) => {
    await mockPayrollsApi(page, NOV());
    await page.goto(URL_PATH);

    await expect(page.locator('input[type="month"]')).toHaveValue('2026-11');
    await expect(page.locator('.table-title')).toContainText('Bảng lương tháng 11/2026');
  });

  test('TC13.7.2 - Chuyển đổi lọc bảng lương sang tháng khác', async ({ page }) => {
    const state = createPayrollState({
      [monthKey(2026, 11)]: makeNovemberPayrolls(),
      [monthKey(2026, 9)]: [makePayroll(1, 9, 2026, { employeeName: 'Chốt tháng chín', status: 'CONFIRMED' })],
    });
    await mockPayrollsApi(page, state);
    await page.goto(URL_PATH);

    const req = page.waitForRequest((r) => r.url().endsWith('/payrolls/month/9/year/2026'));
    await page.locator('input[type="month"]').fill('2026-09');
    await req;

    await expect(page.locator('.table-title')).toContainText('Bảng lương tháng 09/2026');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('Chốt tháng chín');
    await expect(card(page, 'Số nhân viên').locator('.stat-value')).toHaveText('1');
  });

  test('TC13.7.3 - Lọc tháng chưa tính bảng lương', async ({ page }) => {
    await mockPayrollsApi(page, NOV());
    await page.goto(URL_PATH);

    await page.locator('input[type="month"]').fill('2026-12');
    await expect(page.locator('.empty-state svg')).toBeVisible();
    await expect(page.locator('.empty-text')).toHaveText('Chưa có dữ liệu bảng lương');
  });

  // ─── TC13.9: Làm mới danh sách ───────────────────────────────────────────────
  test('TC13.9.1 - Nhấn nút Làm mới để cập nhật lại dữ liệu bảng lương', async ({ page }) => {
    const state = NOV();
    await mockPayrollsApi(page, state);
    await page.goto(URL_PATH);
    await expect(card(page, 'Số nhân viên').locator('.stat-value')).toHaveText('15');

    // Đánh dấu để chắc chắn trang không bị tải lại; server có thêm 1 nhân viên mới
    await page.evaluate(() => ((window as any).__noReload = true));
    state.byMonth[monthKey(2026, 11)].push(makePayroll(16, 11, 2026));
    const before = state.listCalls;

    await page.getByRole('button', { name: 'Làm mới' }).click();

    await expect(card(page, 'Số nhân viên').locator('.stat-value')).toHaveText('16');
    expect(state.listCalls).toBeGreaterThan(before);
    expect(await page.evaluate(() => (window as any).__noReload)).toBe(true);
  });

  // ─── TC13.10: Danh sách chi tiết bảng lương 11 cột ───────────────────────────
  test('TC13.10.1 - Hiển thị đầy đủ 11 cột dữ liệu trong bảng lương', async ({ page }) => {
    await mockPayrollsApi(page, NOV());
    await page.goto(URL_PATH);

    await expect(page.locator('thead th')).toHaveText([
      'Nhân viên', 'Lương cơ bản', 'Hệ số', 'Ca dự kiến', 'Ca thực tế', 'Giờ làm', 'Đi muộn', 'Phạt', 'Phụ cấp', 'Thực lãnh', 'Trạng thái',
    ]);

    const cells = page.locator('tbody tr').first().locator('td');
    await expect(cells.nth(0)).toHaveText('Nhân viên 1');
    await expect(cells.nth(1)).toHaveText('10.000.000 VNĐ');
    await expect(cells.nth(2)).toHaveText('1.2');
    await expect(cells.nth(3)).toHaveText('26');
    await expect(cells.nth(4)).toHaveText('24');
    await expect(cells.nth(5)).toHaveText('192 giờ');
    await expect(cells.nth(6)).toHaveText('2');
    await expect(cells.nth(7)).toHaveText('100.000 VNĐ');
    await expect(cells.nth(8)).toHaveText('1.000.000 VNĐ');
    await expect(cells.nth(9)).toHaveText('12.000.000 VNĐ');
    await expect(cells.nth(10)).toHaveText('Nháp');
  });

  test('TC13.10.2 - Hiển thị trạng thái bảng lương dạng Badge màu', async ({ page }) => {
    const rows = (['DRAFT', 'CONFIRMED', 'PAID', 'CANCELLED'] as const).map((status, k) =>
      makePayroll(k + 1, 11, 2026, { status, employeeName: `NV ${status}` }),
    );
    await mockPayrollsApi(page, createPayrollState({ [monthKey(2026, 11)]: rows }));
    await page.goto(URL_PATH);

    const badge = (name: string) => page.locator('tbody tr', { hasText: name }).locator('.badge');
    await expect(badge('NV DRAFT')).toHaveClass(/badge-amber/);
    await expect(badge('NV DRAFT')).toHaveText('Nháp');
    await expect(badge('NV CONFIRMED')).toHaveClass(/badge-green/);
    await expect(badge('NV CONFIRMED')).toHaveText('Đã xác nhận');
    await expect(badge('NV PAID')).toHaveClass(/badge-green/);
    await expect(badge('NV PAID')).toHaveText('Đã thanh toán');
    await expect(badge('NV CANCELLED')).toHaveClass(/badge-red/);
    await expect(badge('NV CANCELLED')).toHaveText('Đã hủy');
  });
});
