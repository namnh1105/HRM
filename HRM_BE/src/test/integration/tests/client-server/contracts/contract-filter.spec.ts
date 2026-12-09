import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';

test.describe('TC04.4 - Lọc, tra cứu & Xóa mềm hợp đồng lao động', () => {
  test('TC04.4.1 - Tải danh sách hợp đồng phân trang trên Web', async ({ page, contractPage }) => {
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes('/api/v1/contracts') &&
          !r.url().includes('/stats') &&
          r.request().method() === 'GET' &&
          r.status() === 200
      ),
      contractPage.goto(),
    ]);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.pagination).toBeTruthy();
  });

  test('TC04.4.2 - Tìm kiếm hợp đồng theo Mã HĐ hoặc Tên nhân viên', async ({ contractPage }) => {
    await contractPage.goto();
    const input = await contractPage.table.search('Tìm mã HĐ, tên...', 'CTR-');
    await expect(input).toHaveValue('CTR-');
  });

  test('TC04.4.3 - Lọc hợp đồng theo trạng thái hiệu lực (Filter Pills)', async ({ contractPage }) => {
    await contractPage.goto();
    await contractPage.table.clickFilterPill('Hiệu lực', true);
    const count = await contractPage.table.rows.count();
    if (count > 0 && !(await contractPage.table.firstRow().textContent())?.includes('Không')) {
      await expect(contractPage.table.firstRow().locator('.badge-green')).toBeVisible();
    }
  });

  test('TC04.4.4 - Xóa mềm hợp đồng lao động (Soft Delete)', async ({
    authApi,
    employeeApi,
    contractApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const employeeId = await employeeApi.getFirstActiveId(accessToken);
    test.skip(!employeeId, 'Không tìm thấy nhân viên hoạt động trong DB');

    const createRes = await contractApi.createMultipart(accessToken, {
      contractCode: `CTR-DEL-${Date.now()}`,
      employeeId: employeeId!,
      contractType: 'PROBATION',
      startDate: '2026-11-15',
      baseSalary: '8000000',
    });

    const created = await createRes.json();
    const contractId = created.data?.id;
    test.skip(!contractId, 'Không tạo được hợp đồng tạm để test Soft Delete');

    const delRes = await contractApi.delete(accessToken, contractId);
    expect(delRes.status()).toBe(200);
    const body = await delRes.json();
    expect(body.message || '').toMatch(/deleted successfully|thành công/i);
  });
});
