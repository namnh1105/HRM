import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { MESSAGES } from '../../../src/constants/messages';

test.describe('TC04.3 - Gia hạn / Cập nhật trạng thái hợp đồng lao động', () => {
  test('TC04.3.1 - Cập nhật thông tin hợp đồng thành công (Gia hạn / Đổi lương)', async ({
    page,
    contractPage,
  }) => {
    await contractPage.goto();
    await contractPage.table.waitFirstRowVisible();
    await contractPage.openFirstRowEdit();

    await contractPage.modal.locator('input[type="date"]').nth(1).fill('2027-11-15');
    await contractPage.modal.locator('input[type="number"]').first().fill('12000000');

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => /\/api\/v1\/contracts\/[^/?]+$/.test(r.url()) && r.request().method() === 'PUT'
      ),
      contractPage.submitForm(),
    ]);

    expect(res.status()).toBe(200);
    await contractPage.toast.expectVisible(MESSAGES.toast.updated);
  });

  test('TC04.3.2 - Chấm dứt hiệu lực hợp đồng (Chuyển trạng thái TERMINATED)', async ({
    page,
    contractPage,
  }) => {
    await contractPage.goto();
    await contractPage.table.waitFirstRowVisible();
    await contractPage.openFirstRowEdit();

    await contractPage.modal.locator('select.field-input').last().selectOption('TERMINATED');

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => /\/api\/v1\/contracts\/[^/?]+$/.test(r.url()) && r.request().method() === 'PUT'
      ),
      contractPage.submitForm(),
    ]);

    expect(res.status()).toBe(200);
    await expect(contractPage.table.firstRow().getByText('Đã chấm dứt')).toBeVisible();
  });
});
