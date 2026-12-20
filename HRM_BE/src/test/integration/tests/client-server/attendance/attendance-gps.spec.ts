import { test, expect } from '../../../src/fixtures/test.fixture';
import { AuthApi } from '../../../src/api/AuthApi';
import { ShiftApi } from '../../../src/api/ShiftApi';
import { API_BASE_URL } from '../../../src/constants/endpoints';
import { uniqueShiftCode } from '../../../src/utils/generate-data';

function formatHHmm(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getServerDateAndMinutes(): { today: string; nowMinutes: number } {
  const now = new Date();
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(API_BASE_URL);
  if (isLocal) {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return { today: `${y}-${m}-${d}`, nowMinutes: now.getHours() * 60 + now.getMinutes() };
  }
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return { today: `${y}-${m}-${d}`, nowMinutes: now.getUTCHours() * 60 + now.getUTCMinutes() };
}

test.describe('TC02.1 - Chấm công bằng tọa độ GPS & khuôn mặt', () => {
  const createdShiftIds: string[] = [];
  const createdAssignmentIds: string[] = [];

  test.beforeAll(async ({ request }) => {
    const authApi = new AuthApi(request);
    const shiftApi = new ShiftApi(request);

    const [hrSession, empSession, lateSession] = await Promise.all([
      authApi.login('hr'),
      authApi.login('employee'),
      authApi.login('employeeLate'),
    ]);

    const hrToken = hrSession.accessToken;
    const empId: string | undefined = empSession.user?.employee?.id;
    const lateEmpId: string | undefined = lateSession.user?.employee?.id;
    const { today, nowMinutes } = getServerDateAndMinutes();

    // 1. Tạo & phân ca hợp lệ cho EMP_EMAIL (TC02.1.1, TC02.1.4, TC02.1.6)
    if (empId) {
      const startMin = nowMinutes <= 23 * 60 ? nowMinutes + 10 : Math.max(0, nowMinutes - 10);
      const endMin = Math.min(startMin + 120, 23 * 60 + 59);
      const shiftRes = await shiftApi.create(hrToken, {
        name: `Auto Shift Normal ${Date.now().toString().slice(-4)}`,
        code: uniqueShiftCode('ATN'),
        startTime: formatHHmm(startMin),
        endTime: formatHHmm(endMin),
        breakDuration: 0,
      });
      if (shiftRes.ok()) {
        const shiftId = (await shiftRes.json()).data?.id;
        if (shiftId) {
          createdShiftIds.push(shiftId);
          const assignRes = await shiftApi.assign(hrToken, {
            employeeId: empId,
            workShiftId: shiftId,
            date: today,
          });
          if (assignRes.ok()) {
            const assignId = (await assignRes.json()).data?.id;
            if (assignId) createdAssignmentIds.push(assignId);
          }
        }
      }
    }

    // 2. Tạo & phân ca đi muộn cho EMP_LATE_EMAIL (TC02.1.5: startTime trước hiện tại ~30 phút)
    if (lateEmpId) {
      const startMin = Math.max(0, nowMinutes - 30);
      const endMin = Math.min(Math.max(startMin + 120, nowMinutes + 60), 23 * 60 + 59);
      const shiftRes = await shiftApi.create(hrToken, {
        name: `Auto Shift Late ${Date.now().toString().slice(-4)}`,
        code: uniqueShiftCode('ATL'),
        startTime: formatHHmm(startMin),
        endTime: formatHHmm(endMin),
        breakDuration: 0,
      });
      if (shiftRes.ok()) {
        const shiftId = (await shiftRes.json()).data?.id;
        if (shiftId) {
          createdShiftIds.push(shiftId);
          const assignRes = await shiftApi.assign(hrToken, {
            employeeId: lateEmpId,
            workShiftId: shiftId,
            date: today,
          });
          if (assignRes.ok()) {
            const assignId = (await assignRes.json()).data?.id;
            if (assignId) createdAssignmentIds.push(assignId);
          }
        }
      }
    }
  });

  test.afterAll(async ({ request }) => {
    if (createdAssignmentIds.length === 0 && createdShiftIds.length === 0) return;
    const authApi = new AuthApi(request);
    const shiftApi = new ShiftApi(request);
    const { accessToken } = await authApi.login('hr');

    for (const id of createdAssignmentIds) {
      await shiftApi.deleteAssignment(accessToken, id).catch(() => {});
    }
    for (const id of createdShiftIds) {
      await shiftApi.delete(accessToken, id).catch(() => {});
    }
  });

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
