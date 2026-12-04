import { test, expect, type Page, type Route, type Locator } from '@playwright/test';
import * as path from 'path';

// Dùng lại session HR đã đăng nhập sẵn từ auth.setup.ts
const HR_STATE_PATH = path.join(__dirname, '../.auth/hr.json');

// ─── Dữ liệu & hàm mock API (giả lập server, không chạm dữ liệu thật) ─────────────
type PayrollStatus = 'DRAFT' | 'CONFIRMED' | 'PAID' | 'CANCELLED';

type Payroll = {
  id: string;
  employeeId: string;
  employeeName: string;
  month: number;
  year: number;
  baseSalary: number;
  salaryCoefficient: number;
  workingDays: number;
  actualWorkingDays: number;
  workingHours: number;
  lateCount: number;
  latePenalty: number;
  allowance: number;
  netSalary: number;
  status: PayrollStatus;
};

type GenerateRequest = {
  month: number;
  year: number;
  latePenaltyPerShift?: number;
  latePenaltyPerHour?: number;
  allowance?: number;
  overwriteExisting?: boolean;
};

function makePayroll(i: number, month: number, year: number, over: Partial<Payroll> = {}): Payroll {
  return {
    id: `pr-${year}-${month}-${i}`,
    employeeId: `emp-${i}`,
    employeeName: `Nhân viên ${i}`,
    month,
    year,
    baseSalary: 10000000,
    salaryCoefficient: 1.2,
    workingDays: 26,
    actualWorkingDays: 24,
    workingHours: 192,
    lateCount: 2,
    latePenalty: 100000,
    allowance: 1000000,
    netSalary: 12000000,
    status: 'DRAFT',
    ...over,
  };
}

/**
 * 15 nhân viên: tổng phụ cấp 15.000.000, tổng phạt muộn 1.200.000, tổng thực lãnh 185.500.000.
 * (12 người bị phạt 100.000; 14 người thực lãnh 12.000.000 + 1 người 17.500.000)
 */
function makeNovemberPayrolls(): Payroll[] {
  return Array.from({ length: 15 }, (_, k) => {
    const i = k + 1;
    return makePayroll(i, 11, 2026, {
      latePenalty: i <= 12 ? 100000 : 0,
      lateCount: i <= 12 ? 2 : 0,
      netSalary: i === 15 ? 17500000 : 12000000,
    });
  });
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const MONTH_RE = /\/payrolls\/month\/(\d+)\/year\/(\d+)$/;
const GENERATE_RE = /\/payrolls\/auto-generate$/;
const isApi = (url: URL, re: RegExp) => !url.pathname.startsWith('/hr/') && re.test(url.pathname);

type PayrollState = {
  /** Dữ liệu "server" theo khoá `yyyy-m` (VD "2026-11"). Tháng không có khoá → danh sách rỗng. */
  byMonth: Record<string, Payroll[]>;
  /** Xử lý POST auto-generate; mặc định trả thành công, không đổi dữ liệu. */
  onGenerate?: (body: GenerateRequest, state: PayrollState) => { status: number; body: unknown } | Promise<{ status: number; body: unknown }>;
  /** Mọi body POST auto-generate đã nhận. */
  generateRequests: GenerateRequest[];
  /** Số lần GET danh sách lương đã gọi. */
  listCalls: number;
};

const monthKey = (year: number, month: number) => `${year}-${month}`;

function createPayrollState(byMonth: PayrollState['byMonth'] = {}, onGenerate?: PayrollState['onGenerate']): PayrollState {
  return { byMonth, onGenerate, generateRequests: [], listCalls: 0 };
}

/**
 * Mock API trang Bảng lương:
 *  - GET  payrolls/month/:m/year/:y
 *  - POST payrolls/auto-generate
 */
async function mockPayrollsApi(page: Page, state: PayrollState = createPayrollState()) {
  await page.route(
    (url) => isApi(url, MONTH_RE),
    async (route) => {
      const [, m, y] = new URL(route.request().url()).pathname.match(MONTH_RE)!;
      state.listCalls += 1;
      await json(route, { success: true, data: state.byMonth[monthKey(Number(y), Number(m))] ?? [] });
    },
  );

  await page.route(
    (url) => isApi(url, GENERATE_RE),
    async (route) => {
      const req = route.request();
      if (req.method() !== 'POST') return route.continue();
      const body = req.postDataJSON() as GenerateRequest;
      state.generateRequests.push(body);
      const res = state.onGenerate ? await state.onGenerate(body, state) : { status: 200, body: { success: true, data: [] } };
      await json(route, res.body, res.status);
    },
  );

  return state;
}

// ─── Hàm dùng riêng cho test ───────────────────────────────────────────────────────
const URL_PATH = '/hr/payrolls';

const card = (page: import('@playwright/test').Page, label: string) => page.locator('.stat-card', { hasText: label });
const NOV = () => createPayrollState({ [monthKey(2026, 11)]: makeNovemberPayrolls() });
const EMPTY = () => createPayrollState();
const generateBtn = (page: import('@playwright/test').Page) => page.getByRole('button', { name: 'Tạo bảng lương' });
const penaltyShift = (page: import('@playwright/test').Page) => page.getByPlaceholder('Phạt muộn/ca', { exact: true });
const allowanceInput = (page: import('@playwright/test').Page) => page.getByPlaceholder('Phụ cấp', { exact: true });
const overwrite = (page: import('@playwright/test').Page) => page.getByLabel('Ghi đè lương nháp');

/** Mô phỏng backend tạo lương cho các nhân viên theo cấu hình gửi lên. */
function generateRows(body: GenerateRequest, ids: number[], over: Partial<Payroll> = {}): Payroll[] {
  return ids.map((i) =>
    makePayroll(i, body.month, body.year, {
      allowance: body.allowance ?? 0,
      latePenalty: (body.latePenaltyPerShift ?? 0) * 2,
      netSalary: 12000000 - (body.latePenaltyPerShift ?? 0) * 2 + (body.allowance ?? 0),
      ...over,
    }),
  );
}

test.describe('TC13 - Trang Bảng lương', () => {
  test.use({ storageState: HR_STATE_PATH });
  test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });
  // Cố định "hôm nay" = 15/11/2026 để kiểm tra tháng mặc định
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
