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
    employeeApi,
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const { payroll: draft, createdEmployeeId } = await payrollApi.ensureDraft(
      accessToken,
      employeeApi,
      PAYROLL_DATA.month,
      PAYROLL_DATA.year
    );

    expect(draft, 'Không tạo/tìm được bảng lương DRAFT để test xóa mềm').toBeTruthy();

    try {
      const delRes = await payrollApi.delete(accessToken, draft.id);
      expect(delRes.status()).toBe(200);
      const body = await delRes.json();
      expect(body.message || '').toMatch(/deleted successfully|thành công/i);
    } finally {
      if (createdEmployeeId) {
        await employeeApi.delete(accessToken, createdEmployeeId).catch(() => {});
      }
    }
  });
});
