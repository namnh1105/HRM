import { test, expect } from '../../../src/fixtures/test.fixture';
import { PAYROLL_DATA } from '../../../src/data/payroll.data';

test.describe('TC07.3 - Chốt và khóa bảng lương tháng', () => {
  let confirmedPayrollId = '';

  test('TC07.3.1 - Chốt / Xác nhận bảng lương nhân viên sang trạng thái CONFIRMED', async ({
    authApi,
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const listRes = await payrollApi.getByMonthYear(accessToken, PAYROLL_DATA.month, PAYROLL_DATA.year);
    const draft = ((await listRes.json()).data ?? []).find((p: any) => p.status === 'DRAFT');

    test.skip(!draft, 'Không có bảng lương DRAFT nào để chốt');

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
