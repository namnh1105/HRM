import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { MESSAGES } from '../../../src/constants/messages';

test.describe('TC03.3 - Cập nhật thông tin hồ sơ nhân sự', () => {
  test('TC03.3.1 - Cập nhật thông tin nhân viên thành công', async ({ page, employeePage }) => {
    await employeePage.goto();
    await employeePage.table.waitFirstRowVisible();
    await employeePage.openFirstRowEdit();

    const phoneInput = employeePage.modal.locator('input.field-input').nth(2);
    const originalPhone = await phoneInput.inputValue();
    await phoneInput.fill('0911223344');

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => /\/api\/v1\/employees\/[^/?]+$/.test(r.url()) && r.request().method() === 'PUT'
      ),
      employeePage.submitForm(),
    ]);

    expect(res.status()).toBe(200);
    await employeePage.toast.expectVisible(MESSAGES.toast.updated);

    if (originalPhone && originalPhone !== '0911223344') {
      await employeePage.openFirstRowEdit();
      await employeePage.fillForm({ phone: originalPhone });
      await employeePage.submitForm();
    }
  });

  test('TC03.3.2 - Cập nhật trạng thái nhân viên sang "Đã nghỉ" (TERMINATED)', async ({
    page,
    employeePage,
  }) => {
    await employeePage.goto();
    await employeePage.table.waitFirstRowVisible();
    await employeePage.openFirstRowEdit();

    const statusSelect = employeePage.modal.locator('select.field-input');
    const originalStatus = await statusSelect.inputValue();
    await statusSelect.selectOption('TERMINATED');

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => /\/api\/v1\/employees\/[^/?]+$/.test(r.url()) && r.request().method() === 'PUT'
      ),
      employeePage.submitForm(),
    ]);

    expect(res.status()).toBe(200);
    await expect(employeePage.table.firstRow().getByText('Đã nghỉ')).toBeVisible();

    if (originalStatus && originalStatus !== 'TERMINATED') {
      await employeePage.openFirstRowEdit();
      await employeePage.fillForm({ status: originalStatus });
      await employeePage.submitForm();
    }
  });
});
