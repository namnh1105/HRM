import { test, expect } from '../../../src/fixtures/test.fixture';
import { PAYROLL_DATA } from '../../../src/data/payroll.data';

test.describe('TC07.3 - Chốt và khóa bảng lương tháng', () => {
  let confirmedPayrollId = '';
  let createdEmployeeId = '';

  test.afterAll(async ({ request }) => {
    if (!createdEmployeeId) return;
    const { AuthApi } = await import('../../../src/api/AuthApi');
    const { EmployeeApi } = await import('../../../src/api/EmployeeApi');
    const { accessToken } = await new AuthApi(request).login('hr');
    await new EmployeeApi(request).delete(accessToken, createdEmployeeId).catch(() => {});
  });

  test('TC07.3.1 - Chốt / Xác nhận bảng lương nhân viên sang trạng thái CONFIRMED', async ({
    authApi,
    employeeApi,
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const ensured = await payrollApi.ensureDraft(
      accessToken,
      employeeApi,
      PAYROLL_DATA.month,
      PAYROLL_DATA.year
    );
    const draft = ensured.payroll;
    if (ensured.createdEmployeeId) createdEmployeeId = ensured.createdEmployeeId;

    expect(draft, 'Không tạo/tìm được bảng lương DRAFT để chốt').toBeTruthy();

    const res = await payrollApi.confirm(accessToken, draft.id);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data?.status).toBe('CONFIRMED');
    confirmedPayrollId = draft.id;
  });

  test('TC07.3.2 - Chặn chỉnh sửa đối với bảng lương đã được xác nhận (Đã chốt)', async ({
    authApi,
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    let targetId = confirmedPayrollId;

    if (!targetId) {
      const listRes = await payrollApi.getByMonthYear(accessToken, PAYROLL_DATA.month, PAYROLL_DATA.year);
      const confirmed = ((await listRes.json()).data ?? []).find(
        (p: any) => p.status === 'CONFIRMED' || p.status === 'PAID'
      );
      targetId = confirmed?.id || '';
    }

    test.skip(!targetId, 'Không có bảng lương CONFIRMED/PAID nào để test chặn sửa');

    const res = await payrollApi.update(accessToken, targetId, { bonus: 9999999 });
    expect(res.status()).toBe(400);
  });
});
