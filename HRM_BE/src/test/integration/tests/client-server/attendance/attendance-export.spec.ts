import { test, expect } from '../../../src/fixtures/test.fixture';

test.describe('TC02.4 - Tra cứu lịch sử chấm công cá nhân', () => {
  test('TC02.4.1 - Tra cứu lịch sử chấm công cá nhân theo khoảng ngày', async ({
    authApi,
    attendanceApi,
  }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await attendanceApi.getMyHistory(accessToken, '2026-11-01', '2026-11-14');

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(Array.isArray(body.data)).toBe(true);
  });
});
