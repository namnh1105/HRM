import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { uniqueShiftCode, uniqueSuffix } from '../../../src/utils/generate-data';

test.describe('TC05.3 - Chặn phân trùng ca (Shift Overlap) & Tìm kiếm/Lọc ca trên Web', () => {
  test('TC05.3.1 - Chặn phân trùng ca làm việc (Shift Overlap) cho cùng nhân viên trong ngày', async ({
    authApi,
    employeeApi,
    shiftApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const employeeId = await employeeApi.getFirstActiveId(accessToken);
    const shiftRes = await shiftApi.create(accessToken, {
      name: `Ca Overlap ${uniqueSuffix().slice(-6)}`,
      code: uniqueShiftCode('OVL'),
      startTime: '08:00',
      endTime: '17:00',
    });
    const shiftId = (await shiftRes.json()).data?.id || '';
    test.skip(!employeeId || !shiftId, 'Thiếu dữ liệu nền để test Shift Overlap');

    try {
      const date = '2026-11-22';
      await shiftApi.assign(accessToken, { employeeId: employeeId!, workShiftId: shiftId, date });

      const duplicateRes = await shiftApi.assign(accessToken, {
        employeeId: employeeId!,
        workShiftId: shiftId,
        date,
      });

      expect(duplicateRes.status()).toBe(400);
      const body = await duplicateRes.json();
      expect(body.message || '').toMatch(/đã được gán ca|already|trùng/i);
    } finally {
      await shiftApi.delete(accessToken, shiftId);
    }
  });

  test('TC05.3.2 - Tìm kiếm và lọc danh sách ca làm việc trên Web', async ({ shiftPage }) => {
    await shiftPage.goto();
    await shiftPage.table.search('Tìm tên ca...', 'Hành');
    await shiftPage.table.clickFilterPill('Đang bật');
    await shiftPage.table.waitVisible();
  });
});
