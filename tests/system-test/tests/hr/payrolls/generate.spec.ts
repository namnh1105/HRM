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

  // ─── TC13.6: Tạo bảng lương tự động ──────────────────────────────────────────
  test('TC13.6.1 - Tạo bảng lương tự động cho tháng được chọn thành công', async ({ page }) => {
    const state = createPayrollState({}, (body, s) => {
      s.byMonth[monthKey(body.year, body.month)] = generateRows(body, [1, 2, 3]);
      return { status: 200, body: { success: true, data: s.byMonth[monthKey(body.year, body.month)] } };
    });
    await mockPayrollsApi(page, state);
    await page.goto(URL_PATH);

    await page.locator('input[type="month"]').fill('2026-10');
    await expect(page.locator('.empty-text')).toHaveText('Chưa có dữ liệu bảng lương');
    await penaltyShift(page).fill('50000');
    await allowanceInput(page).fill('500000');
    await expect(overwrite(page)).toBeChecked();
    await generateBtn(page).click();

    await expect(page.locator('.toast-success')).toHaveText('Đã tạo bảng lương');
    expect(state.generateRequests[0]).toEqual({
      month: 10,
      year: 2026,
      latePenaltyPerShift: 50000,
      latePenaltyPerHour: 0,
      allowance: 500000,
      overwriteExisting: true,
    });
    await expect(page.locator('.table-title')).toContainText('Bảng lương tháng 10/2026');
    await expect(page.locator('tbody tr')).toHaveCount(3);
    await expect(card(page, 'Số nhân viên').locator('.stat-value')).toHaveText('3');
    await expect(card(page, 'Tổng phụ cấp').locator('.stat-value')).toHaveText('1.500.000 VNĐ');
    await expect(card(page, 'Tổng phạt đi muộn').locator('.stat-value')).toHaveText('300.000 VNĐ');
  });

  test('TC13.6.2 - Trạng thái nút khi đang xử lý tạo bảng lương', async ({ page }) => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const state = createPayrollState({}, async (body, s) => {
      await gate; // giữ request "đang xử lý"
      s.byMonth[monthKey(body.year, body.month)] = generateRows(body, [1]);
      return { status: 200, body: { success: true, data: [] } };
    });
    await mockPayrollsApi(page, state);
    await page.goto(URL_PATH);

    await generateBtn(page).click();
    await expect(generateBtn(page)).toBeDisabled();
    expect(state.generateRequests).toHaveLength(1);

    release();
    await expect(page.locator('.toast-success')).toHaveText('Đã tạo bảng lương');
    await expect(generateBtn(page)).toBeEnabled();
    expect(state.generateRequests).toHaveLength(1);
  });

  test('TC13.6.3 - Tạo bảng lương khi chưa có dữ liệu chấm công trong tháng', async ({ page }) => {
    // Backend chọn nhánh "tạo bảng lương với Ca thực tế = 0, Giờ làm = 0"
    const state = createPayrollState({}, (body, s) => {
      s.byMonth[monthKey(body.year, body.month)] = generateRows(body, [1], {
        actualWorkingDays: 0,
        workingHours: 0,
        lateCount: 0,
        latePenalty: 0,
      });
      return { status: 200, body: { success: true, data: [] } };
    });
    await mockPayrollsApi(page, state);
    await page.goto(URL_PATH);

    await page.locator('input[type="month"]').fill('2027-01');
    await generateBtn(page).click();

    await expect(page.locator('.toast-success')).toHaveText('Đã tạo bảng lương');
    const cells = page.locator('tbody tr').first().locator('td');
    await expect(cells.nth(4)).toHaveText('0');
    await expect(cells.nth(5)).toHaveText('0 giờ');
  });

  test('TC13.6.4 - Không cho phép ghi đè bảng lương đã thanh toán (PAID)', async ({ page }) => {
    test.fail(true, 'Lệch đặc tả: FE chỉ hiển thị "Tạo bảng lương thất bại", không hiển thị thông báo chi tiết từ backend');
    const msg = 'Bảng lương đã thanh toán, không thể tạo lại hoặc ghi đè';
    const paid = [makePayroll(1, 11, 2026, { status: 'PAID' })];
    const state = createPayrollState({ [monthKey(2026, 11)]: paid }, () => ({ status: 400, body: { success: false, message: msg } }));
    await mockPayrollsApi(page, state);
    await page.goto(URL_PATH);

    await generateBtn(page).click();

    await expect(page.getByText(msg)).toBeVisible({ timeout: 2000 });
  });

  // ─── TC13.8: Tùy chọn Ghi đè lương nháp ──────────────────────────────────────
  test('TC13.8.1 - Tích chọn Ghi đè lương nháp khi tạo lại bảng lương', async ({ page }) => {
    const state: PayrollState = createPayrollState(
      { [monthKey(2026, 11)]: [makePayroll(1, 11, 2026, { latePenalty: 0, netSalary: 12000000 })] },
      (body, s) => {
        // overwriteExisting = true → xoá bản nháp cũ, tính lại theo mức phạt mới
        s.byMonth[monthKey(body.year, body.month)] = generateRows(body, [1]);
        return { status: 200, body: { success: true, data: [] } };
      },
    );
    await mockPayrollsApi(page, state);
    await page.goto(URL_PATH);
    await expect(page.locator('tbody tr').first().locator('td').nth(7)).toHaveText('0 VNĐ');

    await penaltyShift(page).fill('75000');
    await expect(overwrite(page)).toBeChecked();
    await generateBtn(page).click();

    await expect(page.locator('.toast-success')).toHaveText('Đã tạo bảng lương');
    expect(state.generateRequests[0].overwriteExisting).toBe(true);
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first().locator('td').nth(7)).toHaveText('150.000 VNĐ');
  });

  test('TC13.8.2 - Bỏ chọn Ghi đè lương nháp', async ({ page }) => {
    const state: PayrollState = createPayrollState(
      { [monthKey(2026, 11)]: [makePayroll(1, 11, 2026, { latePenalty: 0, netSalary: 12000000 })] },
      (body, s) => {
        // overwriteExisting = false → giữ bản ghi cũ, chỉ bổ sung nhân viên mới
        const key = monthKey(body.year, body.month);
        const existing = s.byMonth[key];
        const fresh = generateRows(body, [1, 2]).filter((r) => !existing.some((e) => e.employeeId === r.employeeId));
        s.byMonth[key] = [...existing, ...fresh];
        return { status: 200, body: { success: true, data: [] } };
      },
    );
    await mockPayrollsApi(page, state);
    await page.goto(URL_PATH);

    await penaltyShift(page).fill('75000');
    await overwrite(page).uncheck();
    await generateBtn(page).click();

    await expect(page.locator('.toast-success')).toHaveText('Đã tạo bảng lương');
    expect(state.generateRequests[0].overwriteExisting).toBe(false);
    await expect(page.locator('tbody tr')).toHaveCount(2);
    // Bản ghi cũ giữ nguyên (phạt 0), nhân viên mới được tính theo mức phạt mới
    await expect(page.locator('tbody tr', { hasText: 'Nhân viên 1' }).locator('td').nth(7)).toHaveText('0 VNĐ');
    await expect(page.locator('tbody tr', { hasText: 'Nhân viên 2' }).locator('td').nth(7)).toHaveText('150.000 VNĐ');
  });
});
