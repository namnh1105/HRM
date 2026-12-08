import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { MESSAGES } from '../../../src/constants/messages';

test.describe('TC04.1 - Tạo mới hợp đồng lao động liên kết nhân sự', () => {
  const createdIds: string[] = [];

  test.afterAll(async ({ request }) => {
    if (createdIds.length === 0) return;
    const { AuthApi } = await import('../../../src/api/AuthApi');
    const { ContractApi } = await import('../../../src/api/ContractApi');
    const { accessToken } = await new AuthApi(request).login('hr');
    const api = new ContractApi(request);
    for (const id of createdIds) await api.delete(accessToken, id);
  });

  test('TC04.1.1 - Tạo mới hợp đồng lao động thành công với thông tin hợp lệ', async ({
    page,
    authApi,
    employeeApi,
    contractPage,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const employeeId = await employeeApi.getFirstActiveId(accessToken);
    test.skip(!employeeId, 'Không tìm thấy nhân viên hoạt động trong DB');

    await contractPage.goto();
    await contractPage.openCreateModal();
    await contractPage.fillCreateForm({
      employeeId: employeeId!,
      contractType: 'PROBATION',
      startDate: '2026-11-15',
      baseSalary: '8000000',
    });

    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/contracts') && r.request().method() === 'POST'),
      contractPage.submitForm(),
    ]);

    expect(res.status()).toBe(201);
    const body = await res.json();
    if (body.data?.id) createdIds.push(body.data.id);
    await contractPage.toast.expectVisible(MESSAGES.toast.created);
  });

  test('TC04.1.2 - Tạo mới thất bại do bỏ trống ID Nhân viên', async ({ page, contractPage }) => {
    await contractPage.goto();
    await contractPage.openCreateModal();

    let postCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/contracts') && req.method() === 'POST') postCalled = true;
    });

    await contractPage.fillCreateForm({ baseSalary: '10000000' });
    await contractPage.submitForm();

    await contractPage.toast.expectVisible(MESSAGES.toast.missingRequired);
    expect(postCalled).toBe(false);
  });

  test('TC04.1.3 - Tạo mới thất bại do bỏ trống Lương cơ bản', async ({ page, contractPage }) => {
    await contractPage.goto();
    await contractPage.openCreateModal();

    let postCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/contracts') && req.method() === 'POST') postCalled = true;
    });

    await contractPage.fillCreateForm({ employeeId: '11111111-1111-1111-1111-111111111111' });
    await contractPage.submitForm();

    await contractPage.toast.expectVisible(MESSAGES.toast.missingBaseSalary);
    expect(postCalled).toBe(false);
  });

  test('TC04.1.4 - Tạo mới thất bại do ID Nhân viên không tồn tại trong CSDL', async ({
    page,
    contractPage,
  }) => {
    await contractPage.goto();
    await contractPage.openCreateModal();
    await contractPage.fillCreateForm({
      employeeId: '00000000-0000-0000-0000-000000000000',
      baseSalary: '9000000',
    });

    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/contracts') && r.request().method() === 'POST'),
      contractPage.submitForm(),
    ]);

    expect([400, 404]).toContain(res.status());
    await contractPage.toast.expectVisible(MESSAGES.toast.failed);
  });
});
