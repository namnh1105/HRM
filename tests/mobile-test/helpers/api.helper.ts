import { MOBILE_CONFIG } from '../config/appium.config';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@worksphere.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Password123@';
const USER2_EMP_ID = 'e60a0c11-b3e0-4ed1-8a7f-b63bfedccd06';

let cachedAdminToken: string | null = null;

async function getAdminToken(): Promise<string> {
  if (cachedAdminToken) return cachedAdminToken;
  const res = await fetch(`${MOBILE_CONFIG.apiBaseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  const json: any = await res.json();
  cachedAdminToken = json?.data?.accessToken || '';
  return cachedAdminToken!;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getRelevantDates(): string[] {
  const now = new Date();
  const utcDate = now.toISOString().split('T')[0];
  const localDate = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  return utcDate === localDate ? [utcDate] : [utcDate, localDate];
}

export async function clearUser2ShiftsToday(): Promise<void> {
  const token = await getAdminToken();
  if (!token) return;

  for (const date of getRelevantDates()) {
    const listRes = await fetch(
      `${MOBILE_CONFIG.apiBaseUrl}/employee-work-shifts/employee/${USER2_EMP_ID}/date?date=${date}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const listJson: any = await listRes.json().catch(() => ({}));
    const items: any[] = Array.isArray(listJson?.data)
      ? listJson.data
      : listJson?.data
        ? [listJson.data]
        : [];

    for (const item of items) {
      if (item?.id) {
        await fetch(`${MOBILE_CONFIG.apiBaseUrl}/employee-work-shifts/${item.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
    }
  }
}

/**
 * Tạo và phân công ca mới tinh cho `user2` để từng test case `@device` chạy độc lập,
 * không bị đụng lỗi "Nhân viên đã check-in cho ca ... hôm nay".
 */
export async function assignFreshUser2Shift(mode: 'on_time' | 'late'): Promise<void> {
  const token = await getAdminToken();
  if (!token) return;

  await clearUser2ShiftsToday();

  const now = new Date();
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const startTotalMin =
    mode === 'on_time'
      ? Math.min(23 * 60 + 50, utcMinutes + 15)
      : Math.max(0, utcMinutes - 30);

  const startTime = `${pad2(Math.floor(startTotalMin / 60))}:${pad2(startTotalMin % 60)}`;
  const endTime = '23:59';
  const suffix = `${Date.now().toString().slice(-6)}`;

  const createRes = await fetch(`${MOBILE_CONFIG.apiBaseUrl}/work-shifts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      name: mode === 'on_time' ? `Ca Đúng Giờ ${suffix}` : `Ca Đi Muộn ${suffix}`,
      code: `TC15_${mode === 'on_time' ? 'ON' : 'LT'}_${suffix}`,
      startTime,
      endTime,
      breakDuration: 0,
      isNightShift: true,
      isActive: true,
    }),
  });
  const createJson: any = await createRes.json().catch(() => ({}));
  const workShiftId = createJson?.data?.id;
  if (!workShiftId) return;

  for (const date of getRelevantDates()) {
    await fetch(`${MOBILE_CONFIG.apiBaseUrl}/employee-work-shifts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        employeeId: USER2_EMP_ID,
        workShiftId,
        date,
      }),
    }).catch(() => {});
  }
}
