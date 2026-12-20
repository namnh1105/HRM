import { test, expect } from '../../../src/fixtures/test.fixture';
import { uniqueEmail, uniqueSuffix } from '../../../src/utils/generate-data';

test.describe('TC03.5 - Xóa / Vô hiệu hóa hồ sơ nhân sự (Soft Delete)', () => {
  let deletedEmployeeId = '';

  test('TC03.5.1 - Xóa mềm (Soft Delete) nhân viên qua API Backend', async ({
    authApi,
    employeeApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const createRes = await employeeApi.create(accessToken, {
      fullName: `IT SoftDelete ${uniqueSuffix()}`,
      email: uniqueEmail('it_del'),
      phone: '0900112233',
    });

    const created = await createRes.json();
    deletedEmployeeId = created.data?.id || '';
    expect(deletedEmployeeId, 'Cần tạo được nhân viên trước khi xóa mềm').toBeTruthy();

    const delRes = await employeeApi.delete(accessToken, deletedEmployeeId);
    expect(delRes.status()).toBe(200);
    const body = await delRes.json();
    expect(body.message || '').toMatch(/deleted successfully|thành công/i);
  });

  test('TC03.5.2 - Kiểm tra nhân viên đã xóa mềm không còn xuất hiện trong danh sách Active', async ({
    authApi,
    employeeApi,
  }) => {
    test.skip(!deletedEmployeeId, 'Chưa có employeeId từ TC03.5.1');

    const { accessToken } = await authApi.login('hr');
    const listRes = await employeeApi.list(accessToken, 0, 100);

    expect(listRes.status()).toBe(200);
    const body = await listRes.json();
    const ids = (body.data ?? []).map((e: any) => e.id);
    expect(ids).not.toContain(deletedEmployeeId);
  });
});
