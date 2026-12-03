import { test, expect, type Page, type Route, type Locator } from '@playwright/test';
import * as path from 'path';

// Dùng lại session HR đã đăng nhập sẵn từ auth.setup.ts
const HR_STATE_PATH = path.join(__dirname, '../.auth/hr.json');

// ─── Dữ liệu & hàm mock API (giả lập server, không chạm dữ liệu thật) ─────────────
/**
 * Trang hiển thị ngày bằng `toLocaleDateString('vi-VN')` (VD "1/12/2026" hoặc "01/12/2026"
 * tuỳ phiên bản ICU) nên so khớp bằng regex thay vì chuỗi cố định.
 * @param iso dạng yyyy-mm-dd
 */
function viDate(iso: string): RegExp {
  const [y, m, d] = iso.split('-').map(Number);
  return new RegExp(`(^|\\D)0?${d}/0?${m}/${y}($|\\D)`);
}

type LeaveRequest = {
  id: string;
  employeeName: string;
  type: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
};

type LeaveRequestStats = {
  total: number;
  active: number;
  inactive: number;
  deleted: number;
};

const MOCK_LEAVES: LeaveRequest[] = [
  {
    id: 'lr-1',
    employeeName: 'Nguyễn Thị Mai',
    type: 'Nghỉ phép năm',
    startDate: '2026-12-10',
    endDate: '2026-12-12',
    reason: 'Việc gia đình',
    status: 'PENDING',
  },
  {
    id: 'lr-2',
    employeeName: 'Trần Văn Nam',
    type: 'Nghỉ ốm',
    startDate: '2026-11-03',
    endDate: '2026-11-04',
    reason: 'Khám bệnh định kỳ',
    status: 'APPROVED',
  },
  {
    id: 'lr-3',
    employeeName: 'Lê Hoàng Long',
    type: 'Nghỉ không lương',
    startDate: '2026-11-20',
    endDate: '2026-11-25',
    reason: 'Du lịch cá nhân',
    status: 'REJECTED',
  },
  {
    id: 'lr-4',
    employeeName: 'Phạm Quốc Bảo',
    type: 'Nghỉ phép năm',
    startDate: '2026-12-15',
    endDate: '2026-12-16',
    reason: 'Con ốm cần chăm sóc',
    status: 'PENDING',
  },
];

const DEFAULT_STATS: LeaveRequestStats = { total: 20, active: 5, inactive: 14, deleted: 1 };

/** Trạng thái giả lập của "server" cho 1 test (có thể bị thay đổi bởi duyệt/từ chối). */
type LeaveState = {
  rows: LeaveRequest[];
  stats: LeaveRequestStats | null;
  /** Ghi đè tổng số bản ghi trả về ở `pagination` (mặc định = số dòng của rows). */
  totalItems?: number;
};

function createLeaveState(overrides: Partial<LeaveState> = {}): LeaveState {
  return {
    rows: MOCK_LEAVES.map((r) => ({ ...r })),
    stats: { ...DEFAULT_STATS },
    ...overrides,
  };
}

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** URL API (không phải trang Next `/hr/leave-requests`) kết thúc bằng `suffix`. */
const isApi = (url: URL, suffix: RegExp) => !url.pathname.startsWith('/hr/') && suffix.test(url.pathname);

/**
 * Mock toàn bộ API của trang Nghỉ phép:
 *  - GET  leave-requests?page&size[&status]  (lọc theo status như server thật)
 *  - GET  leave-requests/stats
 *  - PUT  leave-requests/:id/approve         ({ approved: boolean } → đổi status + cập nhật stats)
 * Trả về `state` để test có thể kiểm tra/thay đổi dữ liệu "server".
 */
async function mockLeaveRequestsApi(page: Page, state: LeaveState = createLeaveState()) {
  await page.route(
    (url) => isApi(url, /\/leave-requests\/stats$/),
    (route) => json(route, { success: true, data: state.stats }),
  );

  await page.route(
    (url) => isApi(url, /\/leave-requests$/),
    async (route) => {
      const req = route.request();
      if (req.resourceType() === 'document' || req.method() !== 'GET') return route.continue();
      const params = new URL(req.url()).searchParams;
      const status = params.get('status');
      const size = Number(params.get('size') ?? 10);
      const pageNo = Number(params.get('page') ?? 0);
      const data = status ? state.rows.filter((r) => r.status === status) : state.rows;
      const totalItems = state.totalItems ?? data.length;
      await json(route, {
        success: true,
        data,
        pagination: { page: pageNo, size, totalItems, totalPages: Math.max(1, Math.ceil(totalItems / size)) },
      });
    },
  );

  await page.route(
    (url) => isApi(url, /\/leave-requests\/[^/]+\/approve$/),
    async (route) => {
      const req = route.request();
      if (req.method() !== 'PUT') return route.continue();
      const id = new URL(req.url()).pathname.split('/').slice(-2)[0];
      const { approved } = req.postDataJSON() as { approved: boolean };
      const row = state.rows.find((r) => r.id === id);
      if (!row) return json(route, { success: false, message: 'Not found' }, 404);
      row.status = approved ? 'APPROVED' : 'REJECTED';
      if (state.stats) {
        state.stats.active -= 1;
        state.stats.inactive += 1;
      }
      await json(route, { success: true, data: row });
    },
  );

  return state;
}

// ─── Hàm dùng riêng cho test ───────────────────────────────────────────────────────
const URL_PATH = '/hr/leave-requests';

test.describe('TC11 - Trang Nghỉ phép', () => {
  test.use({ storageState: HR_STATE_PATH });

  // ─── TC11.1: Giao diện ───────────────────────────────────────────────────────
  test('TC11.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Đơn nghỉ phép', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    await expect(page.locator('.page-title')).toHaveText('Đơn nghỉ phép');
    await expect(page.locator('.page-subtitle')).toHaveText('Duyệt đơn chờ xử lý và theo dõi lịch sử nghỉ phép');

    await expect(page.locator('.stat-card')).toHaveCount(4);

    const toolbar = page.locator('.toolbar-right');
    for (const pill of ['Tất cả', 'Chờ duyệt', 'Đã duyệt', 'Từ chối']) {
      await expect(toolbar.getByRole('button', { name: pill, exact: true })).toBeVisible();
    }
    await expect(page.getByPlaceholder('Tìm tên, lý do...')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  // ─── TC11.2: Thẻ Tổng đơn nghỉ ───────────────────────────────────────────────
  test('TC11.2.1 - Hiển thị tổng số lượng đơn nghỉ phép trong hệ thống', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ stats: { total: 20, active: 5, inactive: 14, deleted: 1 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Tổng đơn nghỉ' });
    await expect(card.locator('.stat-label')).toHaveText('Tổng đơn nghỉ');
    await expect(card.locator('.stat-value')).toHaveText('20');
  });

  test('TC11.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng đơn nghỉ)', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Tổng đơn nghỉ' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC11.3: Thẻ Đang chờ duyệt ──────────────────────────────────────────────
  test('TC11.3.1 - Hiển thị số lượng đơn nghỉ phép đang chờ xử lý', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ stats: { total: 20, active: 5, inactive: 14, deleted: 1 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Đang chờ duyệt' });
    await expect(card.locator('.stat-label')).toHaveText('Đang chờ duyệt');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--amber\)/);
    await expect(card.locator('.stat-value')).toHaveText('5');
  });

  test('TC11.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang chờ duyệt)', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Đang chờ duyệt' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC11.4: Thẻ Đã xử lý ────────────────────────────────────────────────────
  test('TC11.4.1 - Hiển thị số lượng đơn đã được phê duyệt hoặc từ chối', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ stats: { total: 20, active: 5, inactive: 14, deleted: 1 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Đã xử lý' });
    await expect(card.locator('.stat-label')).toHaveText('Đã xử lý');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--green\)/);
    await expect(card.locator('.stat-value')).toHaveText('14');
  });

  test('TC11.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đã xử lý)', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Đã xử lý' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC11.5: Thẻ Đã xóa ──────────────────────────────────────────────────────
  test('TC11.5.1 - Hiển thị số lượng đơn nghỉ phép đã bị hủy / xóa', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ stats: { total: 20, active: 5, inactive: 14, deleted: 1 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Đã xóa' });
    await expect(card.locator('.stat-label')).toHaveText('Đã xóa');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--red\)/);
    await expect(card.locator('.stat-value')).toHaveText('1');
  });

  test('TC11.5.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đã xóa)', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Đã xóa' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC11.6: Danh sách nghỉ phép ─────────────────────────────────────────────
  test('TC11.6.1 - Hiển thị đầy đủ thông tin các cột trong danh sách', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    await expect(page.locator('thead th')).toHaveText([
      'Nhân viên',
      'Loại nghỉ',
      'Từ ngày',
      'Đến ngày',
      'Lý do',
      'Trạng thái',
      'Hành động',
    ]);

    const row = page.locator('tbody tr', { hasText: 'Nguyễn Thị Mai' });
    await expect(row.locator('td').nth(1).locator('.badge-blue')).toHaveText('Nghỉ phép năm');
    await expect(row.locator('td').nth(2)).toHaveText(viDate('2026-12-10'));
    await expect(row.locator('td').nth(3)).toHaveText(viDate('2026-12-12'));
    await expect(row.locator('td').nth(4)).toHaveText('Việc gia đình');
    await expect(row.locator('td').nth(5)).toHaveText('Chờ duyệt');
  });

  test('TC11.6.2 - Chuyển trang và thay đổi kích thước trang', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ totalItems: 25 }));
    await page.goto(URL_PATH);

    await expect(page.locator('.table-pagination-info')).toHaveText('25 đơn');
    await expect(page.getByRole('button', { name: 'Trang 3' })).toBeVisible(); // 25 đơn / 10 = 3 trang

    const nextRequest = page.waitForRequest((r) => /leave-requests\?/.test(r.url()) && r.url().includes('page=1'));
    await page.getByRole('button', { name: 'Trang sau' }).click();
    await nextRequest;
    await expect(page.getByRole('button', { name: 'Trang 2' })).toHaveAttribute('aria-current', 'page');

    const sizeRequest = page.waitForRequest((r) => /leave-requests\?/.test(r.url()) && r.url().includes('size=20'));
    await page.getByLabel('Số bản ghi mỗi trang').selectOption('20');
    await sizeRequest;
    await expect(page.getByLabel('Số bản ghi mỗi trang')).toHaveValue('20');
    await expect(page.getByRole('button', { name: 'Trang 3' })).toHaveCount(0); // 25 / 20 = 2 trang
    await expect(page.getByRole('button', { name: 'Trang 1' })).toHaveAttribute('aria-current', 'page');
  });

  test('TC11.6.3 - Hiển thị trạng thái rỗng khi không có đơn nghỉ phép', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ rows: [] }));
    await page.goto(URL_PATH);

    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-state svg')).toBeVisible();
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy đơn nào');
  });

  // ─── TC11.7: Tìm kiếm & Lọc đơn nghỉ phép ────────────────────────────────────
  test('TC11.7.1 - Tìm kiếm đơn theo tên nhân viên', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    await page.getByPlaceholder('Tìm tên, lý do...').fill('Mai');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('Nguyễn Thị Mai');
  });

  test('TC11.7.2 - Tìm kiếm đơn theo Lý do nghỉ phép', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    await page.getByPlaceholder('Tìm tên, lý do...').fill('việc gia đình');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('Việc gia đình');
  });

  test('TC11.7.3 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    await page.getByPlaceholder('Tìm tên, lý do...').fill('LY_DO_KHONG_CO');
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy đơn nào');
  });

  test('TC11.7.4 - Lọc danh sách theo pill "Chờ duyệt"', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    const req = page.waitForRequest((r) => /leave-requests\?/.test(r.url()) && r.url().includes('status=PENDING'));
    await page.locator('.toolbar-right').getByRole('button', { name: 'Chờ duyệt', exact: true }).click();
    await req;

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(page.locator('tbody .badge-amber')).toHaveCount(2);
    await expect(page.locator('tbody .badge-amber').first()).toHaveText('Chờ duyệt');
    for (const row of await rows.all()) {
      await expect(row.getByRole('button', { name: 'Duyệt' })).toBeVisible();
      await expect(row.getByRole('button', { name: 'Từ chối' })).toBeVisible();
    }
  });

  test('TC11.7.5 - Lọc danh sách theo pill "Đã duyệt"', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    const req = page.waitForRequest((r) => /leave-requests\?/.test(r.url()) && r.url().includes('status=APPROVED'));
    await page.locator('.toolbar-right').getByRole('button', { name: 'Đã duyệt', exact: true }).click();
    await req;

    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody .badge-green')).toHaveText('Đã duyệt');
    await expect(page.locator('tbody button')).toHaveCount(0); // cột Hành động không có nút
  });

  test('TC11.7.6 - Lọc danh sách theo pill "Từ chối"', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    const req = page.waitForRequest((r) => /leave-requests\?/.test(r.url()) && r.url().includes('status=REJECTED'));
    await page.locator('.toolbar-right').getByRole('button', { name: 'Từ chối', exact: true }).click();
    await req;

    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody .badge-red')).toHaveText('Từ chối / Hủy');
  });
  // ─── TC11.8: Phê duyệt đơn nghỉ phép ─────────────────────────────────────────
  test('TC11.8.1 - Phê duyệt đơn nghỉ phép đang chờ thành công', async ({ page }) => {
    const state = createLeaveState();
    await mockLeaveRequestsApi(page, state);
    await page.goto(URL_PATH);

    const pending = page.locator('.stat-card', { hasText: 'Đang chờ duyệt' }).locator('.stat-value');
    const done = page.locator('.stat-card', { hasText: 'Đã xử lý' }).locator('.stat-value');
    await expect(pending).toHaveText('5');
    await expect(done).toHaveText('14');

    const row = page.locator('tbody tr', { hasText: 'Nguyễn Thị Mai' });
    await expect(row.locator('.badge-amber')).toHaveText('Chờ duyệt');

    const approve = page.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/leave-requests/lr-1/approve'));
    await row.getByRole('button', { name: 'Duyệt' }).click();
    expect((await approve).postDataJSON()).toEqual({ approved: true });

    await expect(page.locator('.toast-success')).toHaveText('Đã duyệt');
    await expect(row.locator('.badge-green')).toHaveText('Đã duyệt');
    await expect(pending).toHaveText('4');
    await expect(done).toHaveText('15');
    await expect(row.getByRole('button')).toHaveCount(0);
  });

  // ─── TC11.9: Từ chối đơn nghỉ phép ───────────────────────────────────────────
  test('TC11.9.1 - Từ chối đơn nghỉ phép đang chờ thành công', async ({ page }) => {
    const state = createLeaveState();
    await mockLeaveRequestsApi(page, state);
    await page.goto(URL_PATH);

    const pending = page.locator('.stat-card', { hasText: 'Đang chờ duyệt' }).locator('.stat-value');
    const done = page.locator('.stat-card', { hasText: 'Đã xử lý' }).locator('.stat-value');

    const row = page.locator('tbody tr', { hasText: 'Phạm Quốc Bảo' });
    await expect(row.locator('.badge-amber')).toHaveText('Chờ duyệt');

    const reject = page.waitForRequest((r) => r.method() === 'PUT' && r.url().endsWith('/leave-requests/lr-4/approve'));
    await row.getByRole('button', { name: 'Từ chối' }).click();
    expect((await reject).postDataJSON()).toEqual({ approved: false });

    await expect(page.locator('.toast-success')).toHaveText('Đã từ chối');
    await expect(row.locator('.badge-red')).toHaveText('Từ chối / Hủy');
    await expect(pending).toHaveText('4');
    await expect(done).toHaveText('15');
    await expect(row.getByRole('button')).toHaveCount(0);
  });

  test('TC11.9.2 - Kiểm tra ẩn nút hành động đối với các đơn đã xử lý', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    for (const name of ['Trần Văn Nam', 'Lê Hoàng Long']) {
      const row = page.locator('tbody tr', { hasText: name });
      await expect(row).toBeVisible();
      await expect(row.locator('td').last()).toBeEmpty();
      await expect(row.getByRole('button', { name: 'Duyệt' })).toHaveCount(0);
      await expect(row.getByRole('button', { name: 'Từ chối' })).toHaveCount(0);
    }
  });
});
