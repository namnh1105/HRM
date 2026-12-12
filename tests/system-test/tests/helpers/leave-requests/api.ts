import type { Page, Route } from '@playwright/test';
import { DEFAULT_STATS, MOCK_LEAVES, type LeaveState } from './data';

export function createLeaveState(overrides: Partial<LeaveState> = {}): LeaveState {
  return {
    rows: MOCK_LEAVES.map((r) => ({ ...r })),
    stats: { ...DEFAULT_STATS },
    ...overrides,
  };
}

export const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** URL API (không phải trang Next `/hr/leave-requests`) kết thúc bằng `suffix`. */
export const isApi = (url: URL, suffix: RegExp) => !url.pathname.startsWith('/hr/') && suffix.test(url.pathname);

/**
 * Mock toàn bộ API của trang Nghỉ phép:
 *  - GET  leave-requests?page&size[&status]  (lọc theo status như server thật)
 *  - GET  leave-requests/stats
 *  - PUT  leave-requests/:id/approve         ({ approved: boolean } → đổi status + cập nhật stats)
 * Trả về `state` để test có thể kiểm tra/thay đổi dữ liệu "server".
 */
export async function mockLeaveRequestsApi(page: Page, state: LeaveState = createLeaveState()) {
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
