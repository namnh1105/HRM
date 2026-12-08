import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { MESSAGES } from '../../../src/constants/messages';
import { uniqueEmail, uniqueSuffix } from '../../../src/utils/generate-data';

test.describe('TC03.1 - Thêm mới hồ sơ nhân sự', () => {
  const createdIds: string[] = [];
  let createdEmail = '';

  test.afterAll(async ({ request }) => {
    if (createdIds.length === 0) return;
    const { AuthApi } = await import('../../../src/api/AuthApi');
    const { EmployeeApi } = await import('../../../src/api/EmployeeApi');
    const { accessToken } = await new AuthApi(request).login('hr');
    const api = new EmployeeApi(request);
    for (const id of createdIds) await api.delete(accessToken, id);
  });

  test('TC03.1.1 - Thêm mới nhân viên thành công với thông tin hợp lệ', async ({
    page,
    employeePage,
  }) => {
    await employeePage.goto();
    await employeePage.openCreateModal();

    const suffix = uniqueSuffix();
    createdEmail = uniqueEmail('it_an');

    await employeePage.fillForm({
      fullName: `Nguyễn Văn An ${suffix}`,
      email: createdEmail,
      phone: '0987654321',
      status: 'ACTIVE',
    });

    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/employees') && r.request().method() === 'POST'),
      employeePage.submitForm(),
    ]);

    expect(res.status()).toBe(201);
    const body = await res.json();
    if (body.data?.id) createdIds.push(body.data.id);

    await employeePage.toast.expectVisible(MESSAGES.toast.created);
    await expect(employeePage.modal).toBeHidden();
  });

  test('TC03.1.2 - Thêm mới thất bại do bỏ trống trường bắt buộc', async ({ page, employeePage }) => {
    await employeePage.goto();
    await employeePage.openCreateModal();

    let postCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/employees') && req.method() === 'POST') postCalled = true;
    });

    await employeePage.fillForm({ phone: '0987654321' });
    await employeePage.submitForm();

    await employeePage.toast.expectVisible(MESSAGES.toast.missingRequired);
    expect(postCalled).toBe(false);
  });

  test('TC03.1.3 - Thêm mới thất bại do trùng lặp Email đã tồn tại', async ({
    page,
    authApi,
    employeeApi,
    employeePage,
  }) => {
    let existingEmail = createdEmail;
    if (!existingEmail) {
      const { accessToken } = await authApi.login('hr');
      const listRes = await employeeApi.list(accessToken, 0, 5);
      const listBody = await listRes.json();
      existingEmail = listBody.data?.[0]?.email || 'an.nguyen@hrm.com';
    }

    await employeePage.goto();
    await employeePage.openCreateModal();
    await employeePage.fillForm({
      fullName: 'Trần Văn Bình',
      email: existingEmail,
      phone: '0912345678',
    });

    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/employees') && r.request().method() === 'POST'),
      employeePage.submitForm(),
    ]);

    expect([400, 409]).toContain(res.status());
    await employeePage.toast.expectVisible(MESSAGES.toast.failed);
  });

  test('TC03.1.4 - Thêm mới thất bại do Email sai định dạng', async ({ page, employeePage }) => {
    await employeePage.goto();
    await employeePage.openCreateModal();

    const emailInput = employeePage.modal.locator('input[type="email"]');
    await employeePage.fillForm({ fullName: 'Nguyễn Văn Sai Email', email: 'nguyenvanan.com' });

    const isInvalid = await emailInput.evaluate((el: HTMLInputElement) => !el.checkValidity());
    expect(isInvalid).toBe(true);

    let postCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/employees') && req.method() === 'POST') postCalled = true;
    });

    await employeePage.submitForm();
    await page.waitForTimeout(500);
    expect(postCalled).toBe(false);
  });
});
