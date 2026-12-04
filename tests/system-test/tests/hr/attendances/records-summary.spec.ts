import { test, expect } from '../../fixtures/hr.fixture';
import { mockAttendancesApi } from '../../helpers/attendances/api';

test.describe('TC09 - Trang Chấm công', () => {
  // ─── TC09.4: Hiển thị chi tiết giờ & Trạng thái ô chấm công ──────────────────
  test('TC09.4.1 - Hiển thị ngày chấm công đi làm đúng giờ (On-time)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'att-1',
            employeeId: 'emp-1',
            workDate: '2026-11-02',
            checkInTime: '08:00:00',
            checkOutTime: '17:00:00',
            status: 'ON_TIME',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    const cell = page.locator('tbody tr').first().getByText('08:00 - 17:00');
    await expect(cell).toBeVisible();
  });

  test('TC09.4.2 - Hiển thị ngày chấm công đi muộn hoặc về sớm', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'att-2',
            employeeId: 'emp-1',
            workDate: '2026-11-03',
            checkInTime: '08:35:00',
            checkOutTime: '17:00:00',
            status: 'LATE',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    const cell = page.locator('tbody tr').first().getByText('08:35 - 17:00');
    await expect(cell).toBeVisible();
  });

  test('TC09.4.3 - Hiển thị ngày nhân viên đã check-in nhưng chưa check-out', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'att-3',
            employeeId: 'emp-1',
            workDate: '2026-11-04',
            checkInTime: '08:00:00',
            checkOutTime: null,
            status: 'ON_TIME',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    await expect(page.locator('tbody tr').first().getByText('08:00 - ...')).toBeVisible();
  });

  test('TC09.4.4 - Hiển thị ngày nhân viên nghỉ phép có phép', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'att-4',
            employeeId: 'emp-1',
            workDate: '2026-11-05',
            status: 'LEAVE',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    const day5Cell = page.locator('tbody tr').first().locator('td').nth(5);
    await expect(day5Cell).toHaveText('P');
  });

  test('TC09.4.5 - Hiển thị ngày nhân viên vắng mặt không phép', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          {
            id: 'att-5',
            employeeId: 'emp-1',
            workDate: '2026-11-06',
            status: 'ABSENT',
          },
        ],
      },
    });
    await page.goto('/hr/attendances');

    const day6Cell = page.locator('tbody tr').first().locator('td').nth(6);
    await expect(day6Cell).toHaveText('V');
  });

  test('TC09.4.6 - Hiển thị ngày không có ca làm việc hoặc chưa phát sinh', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, { attendancesByStore: { 'store-1': [] } });
    await page.goto('/hr/attendances');

    const day1Cell = page.locator('tbody tr').first().locator('td').nth(1);
    await expect(day1Cell).toHaveText('—');
  });

  // ─── TC09.5: Cột tổng hợp thống kê công cuối bảng ────────────────────────────
  test('TC09.5.1 - Tính tổng số ngày làm việc đúng giờ (Cột ✓)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    const onTimeDays = Array.from({ length: 20 }, (_, i) => ({
      id: `ok-${i + 1}`,
      employeeId: 'emp-1',
      workDate: `2026-11-${String(i + 1).padStart(2, '0')}`,
      checkInTime: '08:00:00',
      checkOutTime: '17:00:00',
      status: 'ON_TIME',
    }));
    await mockAttendancesApi(page, { attendancesByStore: { 'store-1': onTimeDays } });
    await page.goto('/hr/attendances');

    const row = page.locator('tbody tr').first();
    // 1 cột tên + 30 ngày -> cột 31 là ✓
    await expect(row.locator('td').nth(31)).toHaveText('20');
  });

  test('TC09.5.2 - Tính tổng số lần đi muộn / về sớm (Cột U)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    const lateDays = [1, 2, 3].map((d) => ({
      id: `late-${d}`,
      employeeId: 'emp-1',
      workDate: `2026-11-0${d}`,
      checkInTime: '08:40:00',
      checkOutTime: '17:00:00',
      status: 'LATE',
    }));
    await mockAttendancesApi(page, { attendancesByStore: { 'store-1': lateDays } });
    await page.goto('/hr/attendances');

    const row = page.locator('tbody tr').first();
    await expect(row.locator('td').nth(32)).toHaveText('3');
  });

  test('TC09.5.3 - Tính tổng số ngày vắng mặt không phép (Cột V)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [{ id: 'abs-1', employeeId: 'emp-1', workDate: '2026-11-05', status: 'ABSENT' }],
      },
    });
    await page.goto('/hr/attendances');

    const row = page.locator('tbody tr').first();
    await expect(row.locator('td').nth(33)).toHaveText('1');
  });

  test('TC09.5.4 - Tính tổng số ngày nghỉ phép (Cột P)', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-15T09:00:00'));
    await mockAttendancesApi(page, {
      attendancesByStore: {
        'store-1': [
          { id: 'lv-1', employeeId: 'emp-1', workDate: '2026-11-05', status: 'LEAVE' },
          { id: 'lv-2', employeeId: 'emp-1', workDate: '2026-11-06', status: 'LEAVE' },
        ],
      },
    });
    await page.goto('/hr/attendances');

    const row = page.locator('tbody tr').first();
    await expect(row.locator('td').nth(34)).toHaveText('2');
  });
});
