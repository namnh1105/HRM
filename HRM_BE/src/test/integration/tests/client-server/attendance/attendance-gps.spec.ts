import { test, expect } from '../../../src/fixtures/test.fixture';

test.describe('TC02.1 - Chấm công bằng tọa độ GPS & khuôn mặt', () => {
  test('TC02.1.1 - Check-in thành công bằng khuôn mặt và tọa độ GPS hợp lệ', async ({
    authApi,
    attendanceApi,
  }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await attendanceApi.checkIn(accessToken, process.env.VALID_FACE_IMAGE);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.message || '').toMatch(/Check-in thành công|success/i);
    expect(body.data?.checkInTime).toBeTruthy();
    expect(['PRESENT', 'ON_TIME', 'LATE']).toContain(body.data?.status);
  });

  test('TC02.1.2 - Check-in thất bại do khuôn mặt không khớp', async ({ authApi, attendanceApi }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await attendanceApi.checkIn(accessToken, process.env.INVALID_FACE_IMAGE);

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.message || '').toMatch(/khuôn mặt|không khớp|face/i);
  });

  test('TC02.1.3 - Check-in thất bại do không có ca làm việc phù hợp', async ({
    authApi,
    attendanceApi,
  }) => {
    const { accessToken } = await authApi.login('employeeNoShift');
    const res = await attendanceApi.checkIn(
      accessToken,
      process.env.NO_SHIFT_FACE_IMAGE || process.env.VALID_FACE_IMAGE
    );

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.message || '').toMatch(/Không tìm thấy ca làm việc phù hợp|không có ca làm việc được phân công/i);
  });

  test('TC02.1.4 - Check-in thất bại do nhân viên đã check-in ca này trước đó', async ({
    authApi,
    attendanceApi,
  }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await attendanceApi.checkIn(accessToken, process.env.VALID_FACE_IMAGE);

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.message || '').toMatch(/đã check-in cho ca/i);
  });

  test('TC02.1.5 - Check-in muộn (Tính toán số phút đi muộn và gán trạng thái LATE)', async ({
    authApi,
    attendanceApi,
  }) => {
    const { accessToken } = await authApi.login('employeeLate');
    const res = await attendanceApi.checkIn(
      accessToken,
      process.env.LATE_FACE_IMAGE || process.env.VALID_FACE_IMAGE
    );

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data?.status).toBe('LATE');
    expect(body.data?.lateMinutes).toBeGreaterThan(0);
  });

  test('TC02.1.6 - Check-out thành công bằng nhận diện khuôn mặt', async ({
    authApi,
    attendanceApi,
  }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await attendanceApi.checkOut(accessToken, process.env.VALID_FACE_IMAGE);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.message || '').toMatch(/Check-out thành công|success/i);
    expect(body.data?.checkOutTime).toBeTruthy();
  });
});
