import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { PAYROLL_DATA } from '../../../src/data/payroll.data';

test.describe('TC07.2 - Tải & Điều chỉnh các khoản phụ cấp, thưởng và phạt trên bảng lương', () => {
  const cleanupPayrolls: string[] = [];
  const cleanupEmployees: string[] = [];

  test.afterAll(async ({ request }) => {
    const { AuthApi } = await import('../../../src/api/AuthApi');
    const { PayrollApi } = await import('../../../src/api/PayrollApi');
    const { EmployeeApi } = await import('../../../src/api/EmployeeApi');
    const { accessToken } = await new AuthApi(request).login('hr');
    const payrollApi = new PayrollApi(request);
    const employeeApi = new EmployeeApi(request);
    for (const id of cleanupPayrolls) {
      await payrollApi.delete(accessToken, id).catch(() => {});
    }
    for (const id of cleanupEmployees) {
      await employeeApi.delete(accessToken, id).catch(() => {});
    }
  });

  test('TC07.2.1 - Tải danh sách bảng lương theo Tháng và Năm trên Web', async ({
    page,
    payrollPage,
  }) => {
    await payrollPage.goto();

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes(`/api/v1/payrolls/month/${PAYROLL_DATA.month}/year/${PAYROLL_DATA.year}`) &&
          r.request().method() === 'GET'
      ),
      payrollPage.monthInput().fill(PAYROLL_DATA.monthPicker),
    ]);

    expect(res.status()).toBe(200);
    await expect(page.getByText('Tổng thực lãnh')).toBeVisible();
  });

  test('TC07.2.2 - Cập nhật điều chỉnh tiền thưởng (Bonus) hoặc phụ cấp trên bảng lương', async ({
    authApi,
    employeeApi,
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const { payroll: draft, createdPayrollId, createdEmployeeId } = await payrollApi.ensureDraft(
      accessToken,
      employeeApi,
      PAYROLL_DATA.month,
      PAYROLL_DATA.year
    );
    if (createdPayrollId) cleanupPayrolls.push(createdPayrollId);
    if (createdEmployeeId) cleanupEmployees.push(createdEmployeeId);

    expect(draft, 'Không tạo/tìm được bảng lương DRAFT để test cập nhật bonus').toBeTruthy();

    const oldNet = Number(draft.netSalary ?? 0);
    const res = await payrollApi.update(accessToken, draft.id, {
      bonus: 2000000,
      note: 'IT Test - Thưởng vượt KPI',
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Number(body.data?.netSalary ?? 0)).toBeGreaterThanOrEqual(oldNet);
  });

  test('TC07.2.3 - Kiểm tra tính toán lại Thực lĩnh (Net Salary) khi thay đổi các khoản giảm trừ', async ({
    authApi,
    employeeApi,
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const { payroll: draft, createdPayrollId, createdEmployeeId } = await payrollApi.ensureDraft(
      accessToken,
      employeeApi,
      PAYROLL_DATA.month,
      PAYROLL_DATA.year
    );
    if (createdPayrollId) cleanupPayrolls.push(createdPayrollId);
    if (createdEmployeeId) cleanupEmployees.push(createdEmployeeId);

    expect(draft, 'Không tạo/tìm được bảng lương DRAFT để test điều chỉnh giảm trừ').toBeTruthy();

    const currentPenalty = Number(draft.latePenalty ?? 0);
    const currentNet = Number(draft.netSalary ?? 0);

    const res = await payrollApi.update(accessToken, draft.id, {
      latePenalty: currentPenalty + 200000,
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Number(body.data?.netSalary ?? 0)).toBe(currentNet - 200000);
  });
});
