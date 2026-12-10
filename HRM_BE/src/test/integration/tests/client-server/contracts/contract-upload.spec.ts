import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { createOversizedPdfBuffer, loadContractPdf } from '../../../src/utils/file-helper';

test.describe('TC04.2 - Tải lên và liên kết file scan hợp đồng (PDF)', () => {
  const createdIds: string[] = [];

  test.afterAll(async ({ request }) => {
    if (createdIds.length === 0) return;
    const { AuthApi } = await import('../../../src/api/AuthApi');
    const { ContractApi } = await import('../../../src/api/ContractApi');
    const { accessToken } = await new AuthApi(request).login('hr');
    const api = new ContractApi(request);
    for (const id of createdIds) await api.delete(accessToken, id);
  });

  test('TC04.2.1 - Tạo mới hợp đồng có đính kèm file scan PDF thành công', async ({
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
      baseSalary: '9500000',
      file: loadContractPdf(),
    });

    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/contracts') && r.request().method() === 'POST'),
      contractPage.submitForm(),
    ]);

    expect(res.status()).toBe(201);
    const body = await res.json();
    if (body.data?.id) createdIds.push(body.data.id);
    expect(body.data?.attachmentUrl).toBeTruthy();
  });

  test('TC04.2.2 - Tải lên file scan vượt quá dung lượng tối đa cho phép (>50MB)', async ({
    authApi,
    employeeApi,
    contractApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const employeeId = await employeeApi.getFirstActiveId(accessToken);
    test.skip(!employeeId, 'Không tìm thấy nhân viên hoạt động trong DB');

    const res = await contractApi.createMultipart(accessToken, {
      contractCode: `CTR-LARGE-${Date.now()}`,
      employeeId: employeeId!,
      contractType: 'PROBATION',
      startDate: '2026-11-15',
      baseSalary: '9000000',
      file: createOversizedPdfBuffer(52),
    });

    expect(res.status()).toBe(413);
  });
});
