import { test, expect } from '../../../src/fixtures/test.fixture';
import { uniqueShiftCode, uniqueSuffix } from '../../../src/utils/generate-data';

test.describe('TC05.2 - Phân ca làm việc cho nhân viên theo ngày', () => {
  let shiftId = '';
  let employeeId = '';
  const assignDate = '2026-11-20';

  test.beforeAll(async ({ request }) => {
    const { AuthApi } = await import('../../../src/api/AuthApi');
    const { EmployeeApi } = await import('../../../src/api/EmployeeApi');
    const { ShiftApi } = await import('../../../src/api/ShiftApi');
    const { accessToken } = await new AuthApi(request).login('hr');
    employeeId = (await new EmployeeApi(request).getFirstActiveId(accessToken)) || '';
    const shiftRes = await new ShiftApi(request).create(accessToken, {
      name: `Ca Phan Ca ${uniqueSuffix().slice(-6)}`,
      code: uniqueShiftCode('ASG'),
      startTime: '08:00',
      endTime: '17:00',
    });
    if (shiftRes.ok()) {
      const body = await shiftRes.json();
      shiftId = body.data?.id || '';
    }
  });

  test.afterAll(async ({ request }) => {
    if (!shiftId) return;
    const { AuthApi } = await import('../../../src/api/AuthApi');
    const { ShiftApi } = await import('../../../src/api/ShiftApi');
    const { accessToken } = await new AuthApi(request).login('hr');
    await new ShiftApi(request).delete(accessToken, shiftId);
  });

  test('TC05.2.1 - Phân ca làm việc cho nhân viên thành công qua API', async ({
    authApi,
    shiftApi,
  }) => {
    test.skip(!employeeId || !shiftId, 'Thiếu employeeId hoặc workShiftId');

    const { accessToken } = await authApi.login('hr');
    const res = await shiftApi.assign(accessToken, { employeeId, workShiftId: shiftId, date: assignDate });

    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.message || '').toMatch(/assigned successfully|thành công/i);
  });

  test('TC05.2.2 - Phân ca thất bại do ID Nhân viên không tồn tại', async ({ authApi, shiftApi }) => {
    test.skip(!shiftId, 'Thiếu workShiftId');

    const { accessToken } = await authApi.login('hr');
    const res = await shiftApi.assign(accessToken, {
      employeeId: '00000000-0000-0000-0000-000000000000',
      workShiftId: shiftId,
      date: assignDate,
    });

    expect(res.status()).toBe(404);
  });

  test('TC05.2.3 - Tra cứu lịch phân ca của nhân viên theo ngày', async ({ authApi, shiftApi }) => {
    test.skip(!employeeId, 'Thiếu employeeId');

    const { accessToken } = await authApi.login('hr');
    const res = await shiftApi.getByEmployeeDate(accessToken, employeeId, assignDate);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
  });
});
