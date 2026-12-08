import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { PAYROLL_DATA } from '../../../src/data/payroll.data';

test.describe('TC07.2 - Tải & Điều chỉnh các khoản phụ cấp, thưởng và phạt trên bảng lương', () => {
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
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const listRes = await payrollApi.getByMonthYear(accessToken, PAYROLL_DATA.month, PAYROLL_DATA.year);
    const draft = ((await listRes.json()).data ?? []).find((p: any) => p.status === 'DRAFT');

    test.skip(!draft, 'Không có bảng lương DRAFT nào để test cập nhật bonus');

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
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const listRes = await payrollApi.getByMonthYear(accessToken, PAYROLL_DATA.month, PAYROLL_DATA.year);
    const draft = ((await listRes.json()).data ?? []).find((p: any) => p.status === 'DRAFT');

    test.skip(!draft, 'Không có bảng lương DRAFT nào để test điều chỉnh giảm trừ');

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
