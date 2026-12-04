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

type Contract = {
  id: string;
  contractCode: string;
  employeeId: string;
  employeeName: string;
  contractType: string;
  startDate: string;
  endDate: string | null;
  signingDate?: string | null;
  baseSalary: number;
  salaryCoefficient: number;
  allowance: number;
  status: 'ACTIVE' | 'EXPIRED' | 'TERMINATED' | 'RENEWED';
  note?: string;
  attachmentUrl?: string | null;
};

type ContractStats = { total: number; active: number; inactive: number; deleted: number };

const EMPLOYEE_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0123456789ab';
const UNKNOWN_EMPLOYEE_ID = '00000000-0000-0000-0000-000000000000';
const MIN_SALARY = 2340000;

const MOCK_CONTRACTS: Contract[] = [
  {
    id: 'ct-1',
    contractCode: 'CTR-001',
    employeeId: EMPLOYEE_ID,
    employeeName: 'Nguyễn Văn An',
    contractType: 'DEFINITE_TERM',
    startDate: '2024-01-01',
    endDate: '2024-12-31',
    signingDate: '2023-12-20',
    baseSalary: 15000000,
    salaryCoefficient: 1.5,
    allowance: 500000,
    status: 'ACTIVE',
  },
  {
    id: 'ct-2',
    contractCode: 'CTR-002',
    employeeId: 'b2c3d4e5-f6a7-4b8c-9d0e-123456789abc',
    employeeName: 'Trần Thị Bích',
    contractType: 'INDEFINITE_TERM',
    startDate: '2022-05-01',
    endDate: null,
    signingDate: '2022-04-25',
    baseSalary: 20000000,
    salaryCoefficient: 1.0,
    allowance: 0,
    status: 'ACTIVE',
  },
  {
    id: 'ct-3',
    contractCode: 'CTR-003',
    employeeId: 'c3d4e5f6-a7b8-4c9d-8e0f-23456789abcd',
    employeeName: 'Lê Minh Châu',
    contractType: 'PROBATION',
    startDate: '2023-03-01',
    endDate: '2023-05-01',
    baseSalary: 8000000,
    salaryCoefficient: 1.0,
    allowance: 0,
    status: 'EXPIRED',
  },
  {
    id: 'ct-4',
    contractCode: 'CTR-004',
    employeeId: 'd4e5f6a7-b8c9-4d0e-9f12-3456789abcde',
    employeeName: 'Phạm Quốc Dũng',
    contractType: 'SEASONAL',
    startDate: '2023-06-01',
    endDate: '2023-09-01',
    baseSalary: 9000000,
    salaryCoefficient: 1.0,
    allowance: 0,
    status: 'TERMINATED',
  },
];

const DEFAULT_STATS: ContractStats = { total: 35, active: 28, inactive: 4, deleted: 3 };

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const isApi = (url: URL, suffix: RegExp) => !url.pathname.startsWith('/hr/') && suffix.test(url.pathname);

/** Trạng thái giả lập của "server" cho 1 test. */
type ContractState = {
  rows: Contract[];
  stats: ContractStats | null;
  totalItems?: number;
  /** Nếu có: mọi POST/PUT trả lỗi này (mô phỏng backend từ chối dữ liệu). */
  writeError?: { status: number; message: string };
  /** Body (multipart) của các request POST/PUT đã nhận — để test kiểm tra FE gửi gì lên. */
  requests: { method: string; url: string; fields: Record<string, string>; files: { name: string; filename: string }[] }[];
};

function createContractState(overrides: Partial<ContractState> = {}): ContractState {
  return {
    rows: MOCK_CONTRACTS.map((c) => ({ ...c })),
    stats: { ...DEFAULT_STATS },
    requests: [],
    ...overrides,
  };
}

/** Parse body multipart/form-data (FE gửi FormData) thành field + file. */
function parseMultipart(body: string | null, contentType: string | undefined) {
  const fields: Record<string, string> = {};
  const files: { name: string; filename: string }[] = [];
  const boundary = contentType?.match(/boundary=(.+)$/)?.[1];
  if (!body || !boundary) return { fields, files };
  for (const part of body.split(`--${boundary}`)) {
    const head = part.match(/Content-Disposition:\s*form-data;\s*name="([^"]+)"(?:;\s*filename="([^"]*)")?/i);
    if (!head) continue;
    if (head[2] !== undefined) {
      files.push({ name: head[1], filename: head[2] });
    } else {
      const value = part.split('\r\n\r\n').slice(1).join('\r\n\r\n').replace(/\r\n$/, '');
      fields[head[1]] = value;
    }
  }
  return { fields, files };
}

/**
 * Mock toàn bộ API trang Hợp đồng (không chạm dữ liệu thật):
 *  - GET  contracts?page&size
 *  - GET  contracts/stats
 *  - POST contracts        (multipart) → tạo mới, áp mặc định hệ số 1.0 / phụ cấp 0.0 như BE
 *  - PUT  contracts/:id    (multipart) → chỉ cập nhật field có gửi lên như BE
 */
async function mockContractsApi(page: Page, state: ContractState = createContractState()) {
  await page.route(
    (url) => isApi(url, /\/contracts\/stats$/),
    (route) => json(route, { success: true, data: state.stats }),
  );

  await page.route(
    (url) => isApi(url, /\/contracts$/),
    async (route) => {
      const req = route.request();
      if (req.resourceType() === 'document') return route.continue();

      if (req.method() === 'GET') {
        const params = new URL(req.url()).searchParams;
        const size = Number(params.get('size') ?? 10);
        const totalItems = state.totalItems ?? state.rows.length;
        return json(route, {
          success: true,
          data: state.rows,
          pagination: {
            page: Number(params.get('page') ?? 0),
            size,
            totalItems,
            totalPages: Math.max(1, Math.ceil(totalItems / size)),
          },
        });
      }

      if (req.method() !== 'POST') return route.continue();
      const { fields, files } = parseMultipart(req.postData(), req.headers()['content-type']);
      state.requests.push({ method: 'POST', url: req.url(), fields, files });
      if (state.writeError) return json(route, { success: false, message: state.writeError.message }, state.writeError.status);

      const created: Contract = {
        id: `ct-new-${state.rows.length + 1}`,
        contractCode: fields.contractCode,
        employeeId: fields.employeeId,
        employeeName: 'Nhân viên mới',
        contractType: fields.contractType,
        startDate: fields.startDate,
        endDate: fields.endDate || null,
        signingDate: fields.signingDate || null,
        baseSalary: Number(fields.baseSalary),
        salaryCoefficient: fields.salaryCoefficient ? Number(fields.salaryCoefficient) : 1.0,
        allowance: fields.allowance ? Number(fields.allowance) : 0.0,
        status: 'ACTIVE',
        note: fields.note,
        attachmentUrl: files.length ? `https://files.example/${files[0].filename}` : null,
      };
      state.rows.push(created);
      if (state.stats) {
        state.stats.total += 1;
        state.stats.active += 1;
      }
      await json(route, { success: true, data: created }, 201);
    },
  );

  await page.route(
    (url) => isApi(url, /\/contracts\/[^/]+$/) && !/\/contracts\/stats$/.test(url.pathname),
    async (route) => {
      const req = route.request();
      if (req.method() !== 'PUT') return route.continue();
      const id = new URL(req.url()).pathname.split('/').pop()!;
      const { fields, files } = parseMultipart(req.postData(), req.headers()['content-type']);
      state.requests.push({ method: 'PUT', url: req.url(), fields, files });
      if (state.writeError) return json(route, { success: false, message: state.writeError.message }, state.writeError.status);

      const row = state.rows.find((r) => r.id === id);
      if (!row) return json(route, { success: false, message: 'Not found' }, 404);
      if (fields.endDate) row.endDate = fields.endDate;
      if (fields.baseSalary) row.baseSalary = Number(fields.baseSalary);
      if (fields.salaryCoefficient) row.salaryCoefficient = Number(fields.salaryCoefficient);
      if (fields.allowance) row.allowance = Number(fields.allowance);
      if (fields.status) row.status = fields.status as Contract['status'];
      if (fields.note) row.note = fields.note;
      if (files.length) row.attachmentUrl = `https://files.example/${files[0].filename}`;
      await json(route, { success: true, data: row });
    },
  );

  return state;
}

const getModal = (page: Page) => page.locator('.modal');

/** Ô nhập / select / textarea trong modal theo nhãn (khớp một phần). */
function field(page: Page, labelText: string): Locator {
  return page
    .locator('.modal .field-group', { has: page.locator('.field-label', { hasText: labelText }) })
    .locator('input, select, textarea');
}

const EMPLOYEE_FIELD = 'ID Nhân viên';

async function openCreateModal(page: Page) {
  await page.getByRole('button', { name: /Thêm hợp đồng/i }).click();
  await getModal(page).waitFor();
}

async function openEditModal(page: Page, rowText: string) {
  await page.locator('tbody tr', { hasText: rowText }).getByRole('button', { name: 'Sửa' }).click();
  await getModal(page).waitFor();
}

const save = (page: Page) => getModal(page).getByRole('button', { name: 'Lưu' }).click();

const filePayload = (name: string, mimeType: string, size = 1024) => ({
  name,
  mimeType,
  buffer: Buffer.alloc(size, 'a'),
});

// ─── Hàm dùng riêng cho test ───────────────────────────────────────────────────────
const URL_PATH = '/hr/contracts';
type Form = Partial<{
  employeeId: string;
  type: string;
  start: string;
  end: string;
  signing: string;
  salary: string;
  coefficient: string;
  allowance: string;
}>;

/** Điền các trường của modal Thêm hợp đồng (chỉ điền trường được truyền vào). */
async function fillForm(page: Page, f: Form) {
  if (f.employeeId !== undefined) await field(page, 'ID Nhân viên').fill(f.employeeId);
  if (f.type) await field(page, 'Loại hợp đồng').selectOption(f.type);
  if (f.start) await field(page, 'Từ ngày').fill(f.start);
  if (f.end) await field(page, 'Đến ngày').fill(f.end);
  if (f.signing) await field(page, 'Ngày ký').fill(f.signing);
  if (f.salary !== undefined) await field(page, 'Lương cơ bản').fill(f.salary);
  if (f.coefficient !== undefined) await field(page, 'Hệ số lương').fill(f.coefficient);
  if (f.allowance !== undefined) await field(page, 'Phụ cấp').fill(f.allowance);
}

/** Mở trang, mở modal Thêm; backend giả lập từ chối mọi POST với `message` (nếu truyền). */
async function setupCreate(page: Page, writeErrorMessage?: string) {
  const state = createContractState(
    writeErrorMessage ? { writeError: { status: 400, message: writeErrorMessage } } : {},
  );
  await mockContractsApi(page, state);
  await page.goto(URL_PATH);
  await openCreateModal(page);
  return state;
}

const BUG = 'Bug đã ghi nhận trong TC12 (DS TC hệ thống): ';
const EXPECT_ERR = { timeout: 2000 };
const ROW = 'Nguyễn Văn An'; // ct-1: DEFINITE_TERM, 01/01/2024 - 31/12/2024, 15.000.000, hệ số 1.5, phụ cấp 500.000

/** Mở trang + modal Sửa của ROW; backend giả lập từ chối mọi PUT với `message` (nếu truyền). */
async function setupEdit(page: Page, writeErrorMessage?: string, tweak?: (s: ReturnType<typeof createContractState>) => void) {
  const state = createContractState(writeErrorMessage ? { writeError: { status: 400, message: writeErrorMessage } } : {});
  tweak?.(state);
  await mockContractsApi(page, state);
  await page.goto(URL_PATH);
  await openEditModal(page, ROW);
  return state;
}

test.describe('TC12 - Trang Hợp đồng', () => {
  test.use({ storageState: HR_STATE_PATH });

  // ─── TC12.1: Giao diện ───────────────────────────────────────────────────────
  test('TC12.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Hợp đồng', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await expect(page.locator('.page-title')).toHaveText('Hợp đồng lao động');
    await expect(page.locator('.page-subtitle')).toHaveText('Quản lý danh sách hợp đồng và trạng thái hiệu lực');
    await expect(page.getByRole('button', { name: /Thêm hợp đồng/i })).toBeVisible();

    await expect(page.locator('.stat-card')).toHaveCount(4);
    for (const label of ['Tổng hợp đồng', 'Đang hiệu lực', 'Sắp hết hạn', 'Đã thanh lý']) {
      await expect(page.locator('.stat-card', { hasText: label })).toBeVisible();
    }

    const toolbar = page.locator('.toolbar-right');
    for (const pill of ['Tất cả', 'Hiệu lực', 'Hết hạn/Khác']) {
      await expect(toolbar.getByRole('button', { name: pill, exact: true })).toBeVisible();
    }
    await expect(page.getByPlaceholder('Tìm mã HĐ, tên...')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  // ─── TC12.2: Thẻ Tổng hợp đồng ───────────────────────────────────────────────
  test('TC12.2.1 - Hiển thị tổng số lượng hợp đồng trong hệ thống', async ({ page }) => {
    await mockContractsApi(page, createContractState({ stats: { total: 35, active: 28, inactive: 4, deleted: 3 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Tổng hợp đồng' });
    await expect(card.locator('.stat-label')).toHaveText('Tổng hợp đồng');
    await expect(card.locator('.stat-value')).toHaveText('35');
  });

  test('TC12.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng hợp đồng)', async ({ page }) => {
    await mockContractsApi(page, createContractState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Tổng hợp đồng' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC12.3: Thẻ Đang hiệu lực ───────────────────────────────────────────────
  test('TC12.3.1 - Hiển thị số lượng hợp đồng đang có hiệu lực', async ({ page }) => {
    await mockContractsApi(page, createContractState({ stats: { total: 35, active: 28, inactive: 4, deleted: 3 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Đang hiệu lực' });
    await expect(card.locator('.stat-label')).toHaveText('Đang hiệu lực');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--green\)/);
    await expect(card.locator('.stat-value')).toHaveText('28');
  });

  test('TC12.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang hiệu lực)', async ({ page }) => {
    await mockContractsApi(page, createContractState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Đang hiệu lực' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC12.4: Thẻ Sắp hết hạn ─────────────────────────────────────────────────
  test('TC12.4.1 - Hiển thị số lượng hợp đồng sắp hết hạn', async ({ page }) => {
    await mockContractsApi(page, createContractState({ stats: { total: 35, active: 28, inactive: 4, deleted: 3 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Sắp hết hạn' });
    await expect(card.locator('.stat-label')).toHaveText('Sắp hết hạn');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--amber\)/);
    await expect(card.locator('.stat-value')).toHaveText('4');
  });

  test('TC12.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Sắp hết hạn)', async ({ page }) => {
    await mockContractsApi(page, createContractState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Sắp hết hạn' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC12.5: Thẻ Đã thanh lý ─────────────────────────────────────────────────
  test('TC12.5.1 - Hiển thị số lượng hợp đồng đã hết hạn hoặc chấm dứt', async ({ page }) => {
    await mockContractsApi(page, createContractState({ stats: { total: 35, active: 28, inactive: 4, deleted: 3 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Đã thanh lý' });
    await expect(card.locator('.stat-label')).toHaveText('Đã thanh lý');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--red\)/);
    await expect(card.locator('.stat-value')).toHaveText('3');
  });

  test('TC12.5.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đã thanh lý)', async ({ page }) => {
    await mockContractsApi(page, createContractState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Đã thanh lý' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC12.7: Danh sách hợp đồng ──────────────────────────────────────────────
  test('TC12.7.1 - Hiển thị đầy đủ thông tin các cột trong danh sách', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await expect(page.locator('thead th')).toHaveText(['Nhân viên', 'Loại', 'Từ ngày', 'Đến ngày', 'Trạng thái', 'Hành động']);

    const row = page.locator('tbody tr', { hasText: 'Nguyễn Văn An' });
    await expect(row.locator('td').nth(1)).toHaveText('Xác định thời hạn');
    await expect(row.locator('td').nth(2)).toHaveText(viDate('2024-01-01'));
    await expect(row.locator('td').nth(3)).toHaveText(viDate('2024-12-31'));
    await expect(row.locator('td').nth(4)).toHaveText('Hiệu lực');
    await expect(row.getByRole('button', { name: 'Sửa' })).toBeVisible();

    // Hợp đồng không thời hạn: cột "Đến ngày" hiển thị "—"
    await expect(page.locator('tbody tr', { hasText: 'Trần Thị Bích' }).locator('td').nth(3)).toHaveText('—');
  });

  test('TC12.7.2 - Chuyển trang và thay đổi kích thước trang', async ({ page }) => {
    await mockContractsApi(page, createContractState({ totalItems: 35 }));
    await page.goto(URL_PATH);

    await expect(page.locator('.table-pagination-info')).toHaveText('35 hợp đồng');
    await expect(page.getByRole('button', { name: 'Trang 4' })).toBeVisible(); // 35 / 10 = 4 trang

    const nextRequest = page.waitForRequest((r) => /\/contracts\?/.test(r.url()) && r.url().includes('page=1'));
    await page.getByRole('button', { name: 'Trang sau' }).click();
    await nextRequest;
    await expect(page.getByRole('button', { name: 'Trang 2' })).toHaveAttribute('aria-current', 'page');

    const sizeRequest = page.waitForRequest((r) => /\/contracts\?/.test(r.url()) && r.url().includes('size=20'));
    await page.getByLabel('Số bản ghi mỗi trang').selectOption('20');
    await sizeRequest;
    await expect(page.getByLabel('Số bản ghi mỗi trang')).toHaveValue('20');
    await expect(page.getByRole('button', { name: 'Trang 3' })).toHaveCount(0); // 35 / 20 = 2 trang
    await expect(page.getByRole('button', { name: 'Trang 1' })).toHaveAttribute('aria-current', 'page');
  });

  test('TC12.7.3 - Hiển thị trạng thái rỗng khi không có hợp đồng', async ({ page }) => {
    await mockContractsApi(page, createContractState({ rows: [] }));
    await page.goto(URL_PATH);

    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-state svg')).toBeVisible();
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy hợp đồng nào');
  });

  // ─── TC12.8: Tìm kiếm & Lọc hợp đồng ─────────────────────────────────────────
  test('TC12.8.1 - Tìm kiếm hợp đồng theo Tên nhân viên', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await page.getByPlaceholder('Tìm mã HĐ, tên...').fill('Nguyễn Văn');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('Nguyễn Văn An');
  });

  test('TC12.8.2 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await page.getByPlaceholder('Tìm mã HĐ, tên...').fill('HOP_DONG_999');
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy hợp đồng nào');
  });

  test('TC12.8.3 - Lọc danh sách theo pill "Hiệu lực"', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await page.locator('.toolbar-right').getByRole('button', { name: 'Hiệu lực', exact: true }).click();
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('tbody .badge-green')).toHaveCount(2);
    await expect(page.locator('tbody .badge-green').first()).toHaveText('Hiệu lực');
    await expect(page.locator('tbody .badge-red, tbody .badge-amber')).toHaveCount(0);
  });

  test('TC12.8.4 - Lọc danh sách theo pill "Hết hạn/Khác"', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await page.locator('.toolbar-right').getByRole('button', { name: 'Hết hạn/Khác', exact: true }).click();
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('tbody .badge-red')).toHaveText('Hết hạn');
    await expect(page.locator('tbody .badge-amber')).toHaveText('Đã chấm dứt');
    await expect(page.locator('tbody .badge-green')).toHaveCount(0);
  });
  // ─── TC12.6: Thêm hợp đồng mới ───────────────────────────────────────────────
  test('TC12.6.1 - Mở popup Thêm hợp đồng', async ({ page }) => {
    await setupCreate(page);

    const modal = getModal(page);
    await expect(modal.locator('.modal-title')).toHaveText('Thêm hợp đồng');
    for (const label of [
      'ID Nhân viên (UUID)',
      'Loại hợp đồng',
      'Từ ngày',
      'Đến ngày',
      'Ngày ký',
      'Lương cơ bản',
      'Hệ số lương',
      'Phụ cấp',
      'Ghi chú',
      'Đính kèm tài liệu',
      'Trạng thái',
    ]) {
      await expect(modal.locator('.field-label', { hasText: label })).toBeVisible();
    }
  });

  test('TC12.6.2 - Thêm hợp đồng mới thành công kèm đính kèm file', async ({ page }) => {
    const state = await setupCreate(page);
    const total = page.locator('.stat-card', { hasText: 'Tổng hợp đồng' }).locator('.stat-value');
    await expect(total).toHaveText('35');

    await fillForm(page, {
      employeeId: EMPLOYEE_ID,
      type: 'DEFINITE_TERM',
      start: '2024-01-01',
      end: '2025-01-01',
      signing: '2023-12-25',
      salary: '15000000',
      coefficient: '1.2',
      allowance: '1000000',
    });
    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('hopdong.pdf', 'application/pdf'));
    await expect(getModal(page)).toContainText('Đã chọn: hopdong.pdf');
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    await expect(getModal(page)).toBeHidden();
    await expect(total).toHaveText('36');
    await expect(page.locator('tbody tr', { hasText: 'Nhân viên mới' }).locator('.badge-green')).toHaveText('Hiệu lực');

    const sent = state.requests[0];
    expect(sent.fields).toMatchObject({
      employeeId: EMPLOYEE_ID,
      contractType: 'DEFINITE_TERM',
      startDate: '2024-01-01',
      endDate: '2025-01-01',
      signingDate: '2023-12-25',
      baseSalary: '15000000',
      salaryCoefficient: '1.2',
      allowance: '1000000',
    });
    expect(sent.files.map((f) => f.filename)).toEqual(['hopdong.pdf']);
  });

  test('TC12.6.3 - Thêm hợp đồng thành công khi không đính kèm file', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, type: 'DEFINITE_TERM', start: '2024-01-01', end: '2025-01-01', salary: '15000000' });
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Nhân viên mới' }).locator('.badge-green')).toHaveText('Hiệu lực');
    expect(state.requests[0].files).toHaveLength(0);
  });

  test('TC12.6.4 - Thêm hợp đồng thành công loại Không xác định thời hạn (để trống Đến ngày)', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, type: 'INDEFINITE_TERM', start: '2026-01-01', salary: '15000000' });
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    await expect(getModal(page)).toBeHidden();
    const row = page.locator('tbody tr', { hasText: 'Nhân viên mới' });
    await expect(row.locator('td').nth(3)).toHaveText('—');
    await expect(row.locator('.badge-green')).toHaveText('Hiệu lực');
    expect(state.requests[0].fields.endDate).toBeUndefined();
  });

  test('TC12.6.5 - Thêm hợp đồng thành công khi Ngày kết thúc bằng Ngày bắt đầu', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, type: 'SEASONAL', start: '2024-05-01', end: '2024-05-01', salary: '15000000' });
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    await expect(page.locator('.toast-error')).toHaveCount(0);
    await expect(getModal(page)).toBeHidden();
    const row = page.locator('tbody tr', { hasText: 'Nhân viên mới' });
    await expect(row.locator('td').nth(2)).toHaveText(viDate('2024-05-01'));
    await expect(row.locator('td').nth(3)).toHaveText(viDate('2024-05-01'));
    expect(state.requests[0].fields).toMatchObject({ startDate: '2024-05-01', endDate: '2024-05-01' });
  });

  test('TC12.6.6 - Tự động áp dụng giá trị mặc định khi để trống Hệ số lương và Phụ cấp', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, start: '2024-01-01', salary: '15000000' });
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    // FE không gửi 2 trường này → backend áp mặc định (ContractService.createContract: 1.0 / 0.0)
    expect(state.requests[0].fields.salaryCoefficient).toBeUndefined();
    expect(state.requests[0].fields.allowance).toBeUndefined();

    await openEditModal(page, 'Nhân viên mới');
    await expect(field(page, 'Hệ số lương')).toHaveValue('1');
    await expect(field(page, 'Phụ cấp')).toHaveValue('0');
  });

  test('TC12.6.7 - Thêm hợp đồng thành công với Lương cơ bản đúng bằng mức tối thiểu (2.340.000 VNĐ)', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, start: '2024-01-01', salary: String(MIN_SALARY) });
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    await expect(getModal(page)).toBeHidden();
    expect(state.requests[0].fields.baseSalary).toBe('2340000');

    // Bảng danh sách không có cột Lương → kiểm tra mức lương lưu được qua modal Sửa
    await openEditModal(page, 'Nhân viên mới');
    await expect(field(page, 'Lương cơ bản')).toHaveValue('2340000');
  });

  test('TC12.6.8 - Thêm hợp đồng thất bại khi để trống ID Nhân viên', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: '', salary: '10000000' });
    await save(page);

    await expect(page.locator('.toast-error')).toHaveText('Vui lòng điền đủ thông tin');
    await expect(getModal(page)).toBeVisible();
    expect(state.requests).toHaveLength(0);
  });

  test('TC12.6.9 - Thêm hợp đồng thất bại khi ID Nhân viên chỉ có khoảng trắng', async ({ page }) => {
    test.fail(true, BUG + 'chưa trim/validate ID nhân viên chỉ chứa khoảng trắng');
    const msg = 'ID Nhân viên không được để trống hoặc chỉ chứa khoảng trắng';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: ' ', salary: '10000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.10 - Thêm hợp đồng thất bại khi ID Nhân viên không tồn tại trong hệ thống', async ({ page }) => {
    test.fail(true, BUG + 'FE chỉ hiển thị "Thao tác thất bại", không hiển thị thông báo chi tiết từ backend');
    const msg = 'Nhân viên không tồn tại trong hệ thống';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: UNKNOWN_EMPLOYEE_ID, salary: '10000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.11 - Thêm hợp đồng thất bại khi để trống Đến ngày đối với hợp đồng có thời hạn', async ({ page }) => {
    test.fail(true, BUG + 'chưa bắt buộc Đến ngày với hợp đồng có thời hạn');
    const msg = 'Hợp đồng có thời hạn bắt buộc phải có ngày kết thúc';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, type: 'DEFINITE_TERM', start: '2025-01-01', salary: '12000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.12 - Thêm hợp đồng thất bại khi Ngày kết thúc nhỏ hơn Ngày bắt đầu', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate ngày kết thúc < ngày bắt đầu ở FE; backend trả thông báo tiếng Anh và FE không hiển thị');
    const msg = 'Ngày kết thúc không được trước ngày bắt đầu';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, start: '2024-06-01', end: '2024-01-01', salary: '15000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.13 - Thêm hợp đồng thất bại khi Ngày ký sau Ngày kết thúc hợp đồng', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate ngày ký > ngày kết thúc');
    const msg = 'Ngày ký không được sau ngày kết thúc hợp đồng';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, start: '2024-01-01', end: '2024-12-31', signing: '2025-01-15', salary: '15000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.14 - Thêm hợp đồng thất bại khi trùng khoảng thời gian với hợp đồng hiệu lực khác', async ({ page }) => {
    test.fail(true, BUG + 'chưa kiểm tra chồng chéo thời gian với hợp đồng đang hiệu lực');
    const msg = 'Nhân viên đã có hợp đồng lao động đang còn hiệu lực trong khoảng thời gian này';
    await setupCreate(page, msg);

    // Nhân viên đang có HĐ hiệu lực 01/01/2024 - 31/12/2024 (ct-1)
    await fillForm(page, { employeeId: EMPLOYEE_ID, start: '2024-06-01', end: '2025-06-01', salary: '15000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.15 - Thêm hợp đồng thất bại khi để trống Lương cơ bản', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: '' });
    await save(page);

    await expect(page.locator('.toast-error')).toHaveText('Vui lòng nhập lương cơ bản');
    await expect(getModal(page)).toBeVisible();
    expect(state.requests).toHaveLength(0);
  });

  test('TC12.6.16 - Thêm hợp đồng thất bại khi Lương cơ bản nhỏ hơn mức tối thiểu 2.340.000 VNĐ', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate lương cơ bản tối thiểu');
    const msg = 'Lương cơ bản tối thiểu là 2.340.000 VNĐ';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: String(MIN_SALARY - 1) });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.17 - Thêm hợp đồng thất bại khi Hệ số lương <= 0', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate hệ số lương > 0');
    const msg = 'Hệ số lương phải lớn hơn 0';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: '15000000', coefficient: '0' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.18 - Thêm hợp đồng thất bại khi Phụ cấp có giá trị âm', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate phụ cấp >= 0');
    const msg = 'Tiền phụ cấp phải lớn hơn hoặc bằng 0';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: '15000000', allowance: '-1000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.19 - Thêm hợp đồng thất bại khi đính kèm file sai định dạng', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate định dạng file đính kèm');
    const msg = 'Định dạng tệp không được hỗ trợ (chỉ chấp nhận PDF, DOC, DOCX, JPG, PNG)';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: '15000000' });
    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('hopdong.exe', 'application/x-msdownload'));
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.20 - Thêm hợp đồng thất bại khi file đính kèm vượt quá dung lượng cho phép', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate dung lượng file đính kèm (tối đa 10MB)');
    const msg = 'Dung lượng tệp vượt quá giới hạn cho phép (tối đa 10MB)';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: '15000000' });
    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('scan_hd.pdf', 'application/pdf', 15 * 1024 * 1024));
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.21 - Hủy thao tác thêm hợp đồng khi nhấn nút "Hủy" hoặc icon "X"', async ({ page }) => {
    const state = await setupCreate(page);
    const rowsBefore = await page.locator('tbody tr').count();

    // Nhấn "Hủy"
    await fillForm(page, { salary: '15000000' });
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(getModal(page)).toBeHidden();

    // Mở lại: dữ liệu nhập dở đã bị hủy; nhấn icon "X"
    await openCreateModal(page);
    await expect(field(page, 'Lương cơ bản')).toHaveValue('');
    await fillForm(page, { salary: '15000000' });
    await getModal(page).locator('.modal-header button').click();
    await expect(getModal(page)).toBeHidden();

    expect(state.requests).toHaveLength(0);
    await expect(page.locator('tbody tr')).toHaveCount(rowsBefore);
  });
  // ─── TC12.9: Sửa hợp đồng ────────────────────────────────────────────────────
  test('TC12.9.1 - Mở modal Sửa và kiểm tra trường ID Nhân viên bị ẩn', async ({ page }) => {
    await setupEdit(page);

    const modal = getModal(page);
    await expect(modal.locator('.modal-title')).toHaveText('Sửa hợp đồng');
    await expect(modal.locator('.field-label', { hasText: 'ID Nhân viên' })).toHaveCount(0);

    await expect(field(page, 'Loại hợp đồng')).toHaveValue('DEFINITE_TERM');
    await expect(field(page, 'Từ ngày')).toHaveValue('2024-01-01');
    await expect(field(page, 'Đến ngày')).toHaveValue('2024-12-31');
    await expect(field(page, 'Lương cơ bản')).toHaveValue('15000000');
    await expect(field(page, 'Hệ số lương')).toHaveValue('1.5');
    await expect(field(page, 'Phụ cấp')).toHaveValue('500000');
    await expect(field(page, 'Trạng thái')).toHaveValue('ACTIVE');
  });

  test('TC12.9.2 - Cập nhật thông tin hợp đồng thành công', async ({ page }) => {
    const state = await setupEdit(page);

    await field(page, 'Đến ngày').fill('2025-06-30');
    await field(page, 'Lương cơ bản').fill('18000000');
    await field(page, 'Phụ cấp').fill('2000000');
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Cập nhật thành công');
    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: ROW }).locator('td').nth(3)).toHaveText(viDate('2025-06-30'));

    expect(state.requests[0].fields).toMatchObject({ endDate: '2025-06-30', baseSalary: '18000000', allowance: '2000000' });
    // Bảng không có cột Lương → kiểm tra mức lương mới qua modal Sửa
    await openEditModal(page, ROW);
    await expect(field(page, 'Lương cơ bản')).toHaveValue('18000000');
  });

  test('TC12.9.3 - Chuyển đổi trạng thái hợp đồng (Gia hạn / Chấm dứt)', async ({ page }) => {
    const state = await setupEdit(page);
    const row = page.locator('tbody tr', { hasText: ROW });

    await field(page, 'Trạng thái').selectOption('RENEWED');
    await save(page);
    await expect(page.locator('.toast-success').last()).toHaveText('Cập nhật thành công');
    await expect(row.locator('.badge-blue')).toHaveText('Đã gia hạn');
    expect(state.requests[0].fields.status).toBe('RENEWED');

    await openEditModal(page, ROW);
    await field(page, 'Trạng thái').selectOption('TERMINATED');
    await save(page);
    await expect(row.locator('.badge-amber')).toHaveText('Đã chấm dứt');
    expect(state.requests[1].fields.status).toBe('TERMINATED');
  });

  test('TC12.9.4 - Cập nhật thành công khi Ngày kết thúc bằng Ngày bắt đầu', async ({ page }) => {
    const state = await setupEdit(page, undefined, (s) => {
      s.rows[0].startDate = '2024-05-01';
    });

    await field(page, 'Đến ngày').fill('2024-05-01');
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Cập nhật thành công');
    await expect(page.locator('.toast-error')).toHaveCount(0);
    await expect(getModal(page)).toBeHidden();
    expect(state.requests[0].fields.endDate).toBe('2024-05-01');
  });

  test('TC12.9.5 - Tự động áp dụng giá trị mặc định khi xóa trống Hệ số lương và Phụ cấp', async ({ page }) => {
    const state = await setupEdit(page);

    await field(page, 'Hệ số lương').fill('');
    await field(page, 'Phụ cấp').fill('');
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Cập nhật thành công');
    // FE không gửi 2 trường rỗng → để backend xử lý (mặc định 1.0 / 0.0 theo đặc tả)
    expect(state.requests[0].fields.salaryCoefficient).toBeUndefined();
    expect(state.requests[0].fields.allowance).toBeUndefined();
  });

  test('TC12.9.6 - Cập nhật thành công với Lương cơ bản đúng bằng mức tối thiểu 2.340.000 VNĐ', async ({ page }) => {
    const state = await setupEdit(page);

    await field(page, 'Lương cơ bản').fill(String(MIN_SALARY));
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Cập nhật thành công');
    await expect(getModal(page)).toBeHidden();
    expect(state.requests[0].fields.baseSalary).toBe('2340000');

    await openEditModal(page, ROW);
    await expect(field(page, 'Lương cơ bản')).toHaveValue('2340000');
  });

  test('TC12.9.7 - Đính kèm file tài liệu mới thành công khi cập nhật hợp đồng', async ({ page }) => {
    const state = await setupEdit(page);

    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('phu_luc_gia_han.pdf', 'application/pdf'));
    await expect(getModal(page)).toContainText('Đã chọn: phu_luc_gia_han.pdf');
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Cập nhật thành công');
    expect(state.requests[0].files.map((f) => f.filename)).toEqual(['phu_luc_gia_han.pdf']);
  });

  test('TC12.9.8 - Cập nhật thất bại khi sửa Đến ngày đứng trước Từ ngày', async ({ page }) => {
    test.fail(true, BUG + 'FE chưa validate; backend trả thông báo tiếng Anh và FE chỉ hiển thị "Thao tác thất bại"');
    const msg = 'Ngày kết thúc không được trước ngày bắt đầu';
    await setupEdit(page, msg);

    await field(page, 'Đến ngày').fill('2023-12-01');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.9 - Cập nhật thất bại khi xóa trắng Đến ngày ở HĐ có thời hạn', async ({ page }) => {
    test.fail(true, BUG + 'chưa bắt buộc Đến ngày với hợp đồng có thời hạn');
    const msg = 'Hợp đồng có thời hạn bắt buộc phải có ngày kết thúc';
    await setupEdit(page, msg);

    await field(page, 'Đến ngày').fill('');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.10 - Cập nhật thất bại khi sửa Ngày ký sau Ngày kết thúc hợp đồng', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate ngày ký > ngày kết thúc');
    const msg = 'Ngày ký không được sau ngày kết thúc hợp đồng';
    await setupEdit(page, msg);

    await field(page, 'Đến ngày').fill('2024-12-31');
    await field(page, 'Ngày ký').fill('2025-01-15');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.11 - Cập nhật thất bại khi sửa thời hạn trùng lặp với hợp đồng hiệu lực khác', async ({ page }) => {
    test.fail(true, BUG + 'chưa kiểm tra chồng chéo thời gian với hợp đồng hiệu lực khác');
    const msg = 'Nhân viên đã có hợp đồng lao động đang còn hiệu lực trong khoảng thời gian này';
    await setupEdit(page, msg);

    // Nhân viên có HĐ khác hiệu lực 01/07/2025 - 31/12/2025 → kéo dài Đến ngày sang 30/09/2025 sẽ đè lên
    await field(page, 'Đến ngày').fill('2025-09-30');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.12 - Cập nhật thất bại khi xóa trống Lương cơ bản', async ({ page }) => {
    test.fail(true, BUG + 'modal Sửa không kiểm tra lương cơ bản rỗng (chỉ modal Thêm có kiểm tra)');
    const msg = 'Vui lòng nhập lương cơ bản';
    await setupEdit(page, msg);

    await field(page, 'Lương cơ bản').fill('');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.13 - Cập nhật thất bại khi sửa Lương cơ bản < mức tối thiểu 2.340.000 VNĐ', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate lương cơ bản tối thiểu');
    const msg = 'Lương cơ bản tối thiểu là 2.340.000 VNĐ';
    await setupEdit(page, msg);

    await field(page, 'Lương cơ bản').fill(String(MIN_SALARY - 1));
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.14 - Cập nhật thất bại khi sửa Hệ số lương <= 0', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate hệ số lương > 0');
    const msg = 'Hệ số lương phải lớn hơn 0';
    await setupEdit(page, msg);

    await field(page, 'Hệ số lương').fill('0');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.15 - Cập nhật thất bại khi sửa Phụ cấp là số âm', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate phụ cấp >= 0');
    const msg = 'Tiền phụ cấp phải lớn hơn hoặc bằng 0';
    await setupEdit(page, msg);

    await field(page, 'Phụ cấp').fill('-500000');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.16 - Cập nhật thất bại khi đính kèm file mới sai định dạng', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate định dạng file đính kèm');
    const msg = 'Định dạng tệp không được hỗ trợ (chỉ chấp nhận PDF, DOC, DOCX, JPG, PNG)';
    await setupEdit(page, msg);

    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('phu_luc.exe', 'application/x-msdownload'));
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.17 - Cập nhật thất bại khi file đính kèm mới vượt quá dung lượng', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate dung lượng file đính kèm (tối đa 10MB)');
    const msg = 'Dung lượng tệp vượt quá giới hạn cho phép (tối đa 10MB)';
    await setupEdit(page, msg);

    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('phu_luc_heavy.pdf', 'application/pdf', 15 * 1024 * 1024));
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.18 - Hủy thao tác sửa hợp đồng khi nhấn nút "Hủy" hoặc icon "X"', async ({ page }) => {
    const state = await setupEdit(page);

    // Nhấn "Hủy"
    await field(page, 'Lương cơ bản').fill('25000000');
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(getModal(page)).toBeHidden();

    // Mở lại: dữ liệu cũ giữ nguyên; sửa dở rồi nhấn icon "X"
    await openEditModal(page, ROW);
    await expect(field(page, 'Lương cơ bản')).toHaveValue('15000000');
    await field(page, 'Lương cơ bản').fill('25000000');
    await getModal(page).locator('.modal-header button').click();
    await expect(getModal(page)).toBeHidden();

    expect(state.requests).toHaveLength(0);
    await openEditModal(page, ROW);
    await expect(field(page, 'Lương cơ bản')).toHaveValue('15000000');
  });
});
