import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';

test.describe('TC02.2 - Tải và hiển thị dữ liệu bảng công tổng hợp trên Web', () => {
  test('TC02.2.1 - Tải bảng tổng hợp chấm công tháng theo Chi nhánh trên Web', async ({
    page,
    attendancePage,
  }) => {
    const storesPromise = page.waitForResponse(
      (r) => r.url().includes('/api/v1/stores') && r.request().method() === 'GET'
    );
    const historyPromise = page.waitForResponse(
      (r) => r.url().includes('/api/v1/attendances/store/') && r.url().includes('/history')
    );

    await attendancePage.goto();

    const [storesRes, historyRes] = await Promise.all([storesPromise, historyPromise]);
    expect(storesRes.status()).toBe(200);
    expect(historyRes.status()).toBe(200);
    await attendancePage.table.waitVisible();
  });

  test('TC02.2.2 - Thay đổi Chi nhánh (Store) lọc dữ liệu chấm công trên Web', async ({
    page,
    attendancePage,
  }) => {
    await attendancePage.goto();
    const storeSelect = attendancePage.storeSelect();
    await expect(storeSelect).toBeVisible();
    await page.waitForTimeout(1000);

    const optionCount = await storeSelect.locator('option').count();
    test.skip(optionCount < 2, 'Cần ít nhất 2 chi nhánh trong DB để test đổi chi nhánh');

    const secondValue = await storeSelect.locator('option').nth(1).getAttribute('value');
    expect(secondValue).toBeTruthy();

    const [historyRes] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes(`/api/v1/attendances/store/${secondValue}/history`) && r.status() === 200
      ),
      storeSelect.selectOption(secondValue!),
    ]);

    expect(historyRes.status()).toBe(200);
  });

  test('TC02.2.3 - Chuyển đổi Tháng/Năm xem công trên giao diện Web', async ({
    page,
    attendancePage,
  }) => {
    await attendancePage.goto();
    const monthInput = attendancePage.monthInput();
    await expect(monthInput).toBeVisible();

    const [historyRes] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes('/api/v1/attendances/store/') &&
          r.url().includes('startDate=2026-10-01') &&
          r.url().includes('endDate=2026-10-31')
      ),
      monthInput.fill('2026-10'),
    ]);

    expect(historyRes.status()).toBe(200);
    // 1 cột Nhân viên + 31 ngày tháng 10 + 4 cột tổng hợp = 36 cột
    const headerCount = await attendancePage.table.headers.count();
    expect(headerCount).toBeGreaterThanOrEqual(32);
  });
});
