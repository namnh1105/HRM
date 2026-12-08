import { test, expect } from '../../../src/fixtures/test.fixture';
import { PAYROLL_DATA } from '../../../src/data/payroll.data';

test.describe('TC07.4 - Tra cứu phiếu lương cá nhân & Xóa mềm bảng lương nháp', () => {
  test('TC07.4.1 - Nhân viên tra cứu phiếu lương cá nhân của chính mình', async ({
    authApi,
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await payrollApi.getMe(accessToken);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('TC07.4.2 - Xóa mềm bản ghi bảng lương ở trạng thái Nháp', async ({
    authApi,
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const listRes = await payrollApi.getByMonthYear(accessToken, PAYROLL_DATA.month, PAYROLL_DATA.year);
    const draft = ((await listRes.json()).data ?? []).find((p: any) => p.status === 'DRAFT');

    test.skip(!draft, 'Không có bảng lương DRAFT nào để test xóa mềm');

    const delRes = await payrollApi.delete(accessToken, draft.id);
    expect(delRes.status()).toBe(200);
    const body = await delRes.json();
    expect(body.message || '').toMatch(/deleted successfully|thành công/i);
  });
});
