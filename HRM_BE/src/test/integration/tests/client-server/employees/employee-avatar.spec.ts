import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';

test.describe('TC03.2 - Xem chi tiết hồ sơ nhân sự & thông tin liên quan', () => {
  test('TC03.2.1 - Xem chi tiết hồ sơ nhân sự và thông tin liên quan', async ({
    page,
    employeePage,
  }) => {
    await employeePage.goto();
    await employeePage.table.waitFirstRowVisible();

    const detailPromise = page.waitForResponse(
      (r) => /\/api\/v1\/employees\/[^/?]+$/.test(r.url()) && r.request().method() === 'GET'
    );
    const contractsPromise = page.waitForResponse((r) =>
      r.url().includes('/api/v1/contracts/employee/')
    );
    const degreesPromise = page.waitForResponse((r) =>
      r.url().includes('/api/v1/degrees/employee/')
    );

    await employeePage.openFirstRowDetail();

    const [detailRes, contractsRes, degreesRes] = await Promise.all([
      detailPromise,
      contractsPromise,
      degreesPromise,
    ]);

    expect(detailRes.status()).toBe(200);
    expect(contractsRes.status()).toBe(200);
    expect(degreesRes.status()).toBe(200);
    await expect(employeePage.modal).toBeVisible();
  });
});
