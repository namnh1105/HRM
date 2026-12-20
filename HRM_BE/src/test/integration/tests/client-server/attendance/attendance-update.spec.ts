import { test, expect } from '../../../src/fixtures/test.fixture';

test.describe('TC02.3 - Thống kê tổng quan chấm công', () => {
  test('TC02.3.1 - Lấy dữ liệu thống kê tổng quan chấm công (Attendance Stats)', async ({
    authApi,
    attendanceApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const res = await attendanceApi.getStats(accessToken);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data).toBeTruthy();
  });
});
