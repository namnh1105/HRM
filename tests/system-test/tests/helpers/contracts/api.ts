import type { Page, Route } from '@playwright/test';
import { DEFAULT_STATS, MOCK_CONTRACTS, isApi, json, type Contract, type ContractState } from './data';

export function createContractState(overrides: Partial<ContractState> = {}): ContractState {
  return {
    rows: MOCK_CONTRACTS.map((c) => ({ ...c })),
    stats: { ...DEFAULT_STATS },
    requests: [],
    ...overrides,
  };
}

/** Parse body multipart/form-data (FE gửi FormData) thành field + file. */
export function parseMultipart(body: string | null, contentType: string | undefined) {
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
export async function mockContractsApi(page: Page, state: ContractState = createContractState()) {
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

