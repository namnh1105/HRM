import type { Page, Route } from '@playwright/test';
import {
  GENERATE_RE,
  MONTH_RE,
  isApi,
  json,
  makePayroll,
  monthKey,
  type GenerateRequest,
  type Payroll,
  type PayrollState,
} from './data';

export function createPayrollState(byMonth: PayrollState['byMonth'] = {}, onGenerate?: PayrollState['onGenerate']): PayrollState {
  return { byMonth, onGenerate, generateRequests: [], listCalls: 0 };
}

/**
 * Mock API trang Bảng lương:
 *  - GET  payrolls/month/:m/year/:y
 *  - POST payrolls/auto-generate
 */
export async function mockPayrollsApi(page: Page, state: PayrollState = createPayrollState()) {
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
/** Mô phỏng backend tạo lương cho các nhân viên theo cấu hình gửi lên. */
export function generateRows(body: GenerateRequest, ids: number[], over: Partial<Payroll> = {}): Payroll[] {
  return ids.map((i) =>
    makePayroll(i, body.month, body.year, {
      allowance: body.allowance ?? 0,
      latePenalty: (body.latePenaltyPerShift ?? 0) * 2,
      netSalary: 12000000 - (body.latePenaltyPerShift ?? 0) * 2 + (body.allowance ?? 0),
      ...over,
    }),
  );
}
