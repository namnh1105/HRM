import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { MESSAGES } from '../../../src/constants/messages';
import { PAYROLL_DATA } from '../../../src/data/payroll.data';

test.describe('TC07.1 - Khởi tạo bảng tính lương tự động', () => {
  test('TC07.1.1 - Khởi tạo bảng tính lương tự động cho toàn công ty thành công', async ({
    page,
    payrollPage,
  }) => {
    await payrollPage.goto();
    await payrollPage.monthInput().fill(PAYROLL_DATA.monthPicker);

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/v1/payrolls/auto-generate') && r.request().method() === 'POST',
        { timeout: 30_000 }
      ),
      payrollPage.clickGenerate(),
    ]);

    expect(res.status()).toBe(200);
    await payrollPage.toast.expectVisible(MESSAGES.toast.payrollGenerated);
  });

  test('TC07.1.2 - Khởi tạo bảng lương thất bại do không chọn Tháng/Năm', async ({
    page,
    payrollPage,
  }) => {
    await payrollPage.goto();

    let apiCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/payrolls/auto-generate')) apiCalled = true;
    });

    await payrollPage.monthInput().fill('');
    await payrollPage.clickGenerate();

    await payrollPage.toast.expectVisible(MESSAGES.toast.payrollMissingMonth);
    expect(apiCalled).toBe(false);
  });

  test('TC07.1.3 - Tự động tính lương có áp dụng mức phạt đi muộn mỗi ca và phụ cấp', async ({
    page,
    payrollPage,
  }) => {
    await payrollPage.goto();
    await payrollPage.monthInput().fill(PAYROLL_DATA.monthPicker);
    await payrollPage.fillPenaltyAndAllowance('50000', '500000');

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/v1/payrolls/auto-generate') && r.request().method() === 'POST',
        { timeout: 30_000 }
      ),
      payrollPage.clickGenerate(),
    ]);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
  });

  test('TC07.1.4 - Ghi đè bảng lương nháp cũ khi tính lại lương (overwriteExisting = true)', async ({
    authApi,
    payrollApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const res = await payrollApi.autoGenerate(accessToken, {
      month: PAYROLL_DATA.month,
      year: PAYROLL_DATA.year,
      overwriteExisting: true,
    });

    expect(res.status()).toBe(200);
  });
});
