import { test, expect } from '../fixtures/hr.fixture';
import { attachHrE2eMock, createHrE2eState } from '../helpers/e2e/hr-flow.api';

test.describe('TC_E2E.2 - Luồng Nhân sự - Hợp đồng - Ca làm - Chấm công (App -> Web)', () => {
  test('TC_E2E.2.1 - Tạo NV + Hợp đồng -> Chấm công đúng giờ -> Kiểm tra Bảng chấm công & HR Dashboard', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-12-08T09:00:00+07:00'));
    const state = createHrE2eState();
    await attachHrE2eMock(page, state);

    // 1. Tạo nhân viên trên Web
    await page.goto('/hr/employees');
    await page.getByRole('button', { name: /Thêm nhân viên/i }).click();
    const empModal = page.locator('.modal').last();
    await empModal.locator('.field-group', { hasText: 'Họ và tên' }).locator('input').fill('Nguyễn Minh Khôi');
    await empModal.locator('.field-group', { hasText: 'Email' }).locator('input').fill('khoi@worksphere.com');
    await empModal.getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByText('Thêm mới thành công')).toBeVisible();

    const empId = state.employees[0].id;

    // 2. Tạo hợp đồng ACTIVE (MONTHLY, lương 10.000.000)
    await page.goto('/hr/contracts');
    await page.getByRole('button', { name: /Thêm hợp đồng/i }).click();
    const ctModal = page.locator('.modal').last();
    await ctModal.locator('.field-group', { hasText: 'ID Nhân viên' }).locator('input').fill(empId);
    await ctModal.locator('.field-group', { hasText: 'Loại hợp đồng' }).locator('select').selectOption('MONTHLY');
    await ctModal.locator('.field-group', { hasText: 'Lương cơ bản' }).locator('input').fill('10000000');
    await ctModal.getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByText('Thêm mới thành công')).toBeVisible();

    // 3. Mô phỏng App Mobile check-in 07:55 và check-out 17:00
    const checkInData = (await page.evaluate(async (id: string) => {
      const res = await fetch('http://136.85.82.55/api/v1/attendances/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: id, workShiftId: 'shift-1', checkInTime: '07:55:00', workDate: '2026-12-08' }),
      });
      return res.json();
    }, empId)) as { data: { status: string } };
    expect(checkInData.data.status).toBe('ON_TIME');

    const checkOutData = (await page.evaluate(async (id: string) => {
      const res = await fetch('http://136.85.82.55/api/v1/attendances/check-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: id, checkOutTime: '17:00:00', workDate: '2026-12-08' }),
      });
      return res.json();
    }, empId)) as { data: { workingHours: number } };
    expect(checkOutData.data.workingHours).toBeCloseTo(8.08, 1);

    // 4. Kiểm tra Bảng chấm công Web & F5
    await page.goto('/hr/attendances');
    const row = page.locator('tbody tr', { hasText: 'Nguyễn Minh Khôi' });
    await expect(row.getByText('07:55 - 17:00')).toBeVisible();
    await expect(row.locator('td').nth(-4)).toHaveText('1'); // cột ✓

    await page.reload();
    await expect(page.locator('tbody tr', { hasText: 'Nguyễn Minh Khôi' }).getByText('07:55 - 17:00')).toBeVisible();

    // 5. Kiểm tra HR Dashboard
    await page.goto('/hr/dashboard');
    const attCard = page.locator('.stat-card').filter({ has: page.locator('.stat-label', { hasText: /^Chấm công hôm nay$/ }) });
    await expect(attCard.locator('.stat-value')).toHaveText('1');
  });

  test('TC_E2E.2.2 - Luồng chấm công đi muộn trên App đồng bộ sang Bảng chấm công & Dashboard Web', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-12-08T09:00:00+07:00'));
    const state = createHrE2eState({
      employees: [
        {
          id: 'emp-1',
          fullName: 'Trần Thị Mai',
          email: 'mai@worksphere.com',
          phone: '0901234567',
          storeId: 'store-1',
          storeName: 'Chi nhánh A',
          position: 'Nhân viên',
          employmentStatus: 'ACTIVE',
          createdAt: '2026-10-01T08:00:00Z',
        },
      ],
    });
    await attachHrE2eMock(page, state);

    await page.goto('/hr/attendances');
    const checkInRes = (await page.evaluate(async () => {
      const res = await fetch('http://136.85.82.55/api/v1/attendances/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: 'emp-1', workShiftId: 'shift-1', checkInTime: '08:20:00', workDate: '2026-12-08' }),
      });
      return res.json();
    })) as { data: { status: string; lateMinutes: number } };
    expect(checkInRes.data.status).toBe('LATE');
    expect(checkInRes.data.lateMinutes).toBe(20);

    await page.reload();
    const row = page.locator('tbody tr', { hasText: 'Trần Thị Mai' });
    await expect(row.getByText('08:20 - ...')).toBeVisible();
    await expect(row.locator('td').nth(-3)).toHaveText('1'); // cột U

    await page.goto('/hr/dashboard');
    const lateCard = page.locator('.stat-card').filter({ has: page.locator('.stat-label', { hasText: /^Đi muộn hôm nay$/ }) });
    await expect(lateCard.locator('.stat-value')).toHaveText('1');
  });

  test('TC_E2E.2.3 - Tác động khi vô hiệu hóa Ca làm hoặc Ngưng hoạt động Chi nhánh', async ({ page }) => {
    const state = createHrE2eState({
      employees: [
        {
          id: 'emp-1',
          fullName: 'Trần Thị Mai',
          email: 'mai@worksphere.com',
          phone: '0901234567',
          storeId: 'store-1',
          storeName: 'Chi nhánh A',
          position: 'Nhân viên',
          employmentStatus: 'ACTIVE',
          createdAt: '2026-10-01T08:00:00Z',
        },
      ],
    });
    await attachHrE2eMock(page, state);

    // 1. Sửa Ca làm bỏ tích Kích hoạt
    await page.goto('/hr/work-shifts');
    await page.locator('tbody tr', { hasText: 'Ca hành chính' }).getByRole('button', { name: 'Sửa' }).click();
    const shiftModal = page.locator('.modal').last();
    await shiftModal.getByLabel('Kích hoạt').uncheck();
    await shiftModal.getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByText('Cập nhật thành công')).toBeVisible();

    // 2. App chấm công vào ca đã tắt bị từ chối
    const checkInBlocked = (await page.evaluate(async () => {
      const res = await fetch('http://136.85.82.55/api/v1/attendances/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: 'emp-1', workShiftId: 'shift-1', checkInTime: '08:00:00', workDate: '2026-12-08' }),
      });
      return { status: res.status, body: await res.json() };
    })) as { status: number; body: unknown };
    expect(checkInBlocked.status).toBe(400);

    // 3. Chuyển Chi nhánh A sang Ngưng hoạt động
    await page.goto('/hr/stores');
    await page.locator('tbody tr', { hasText: 'Chi nhánh A' }).getByRole('button', { name: 'Sửa' }).click();
    const storeModal = page.locator('.modal').last();
    await storeModal.locator('.field-group', { hasText: 'Trạng thái' }).locator('select').selectOption('false');
    await storeModal.getByRole('button', { name: 'Lưu' }).click();
    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: 'Chi nhánh A' })).toContainText('Ngưng hoạt động');
  });
});

