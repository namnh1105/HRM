import { test, expect } from '../fixtures/hr.fixture';
import { attachHrE2eMock, createHrE2eState } from '../helpers/e2e/hr-flow.api';

test.describe('TC_E2E.4 - Luồng Nghỉ việc / Chấm dứt hợp đồng - Bảng lương & Tài khoản', () => {
  test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-25T10:00:00+07:00'));
  });

  test('TC_E2E.4.1 - Bỏ qua nhân viên không có hợp đồng ACTIVE khi tạo bảng lương tự động', async ({ page }) => {
    const state = createHrE2eState({
      employees: [
        {
          id: 'emp-x',
          fullName: 'Nhân viên X',
          email: 'nvx@worksphere.com',
          phone: '0903333333',
          storeId: 'store-1',
          storeName: 'Chi nhánh A',
          position: 'NV',
          employmentStatus: 'ACTIVE',
          scheduledShifts: 20,
          createdAt: '2026-10-01T08:00:00Z',
        },
      ],
      contracts: [
        {
          id: 'ct-x',
          contractCode: 'CTR-X',
          employeeId: 'emp-x',
          employeeName: 'Nhân viên X',
          contractType: 'MONTHLY',
          startDate: '2025-01-01',
          endDate: '2025-12-31',
          baseSalary: 10000000,
          salaryCoefficient: 1,
          allowance: 0,
          status: 'EXPIRED',
        },
      ],
      attendances: [
        {
          id: 'att-x1',
          employeeId: 'emp-x',
          employeeName: 'Nhân viên X',
          storeId: 'store-1',
          workDate: '2026-11-02',
          status: 'ON_TIME',
        },
      ],
    });
    await attachHrE2eMock(page, state);

    await page.goto('/hr/payrolls');
    await page.getByRole('button', { name: 'Tạo bảng lương' }).click();

    await expect(page.locator('.toast-error')).toContainText(/Thiếu hợp đồng: 1/);
    expect(state.payrolls).toHaveLength(0);
  });

  test('TC_E2E.4.2 - Nhân viên nghỉ việc (TERMINATED) + khóa tài khoản -> Không tính lương & bị chặn App', async ({
    page,
  }) => {
    const state = createHrE2eState({
      employees: [
        {
          id: 'emp-y',
          fullName: 'Nhân viên Y',
          email: 'nvy@worksphere.com',
          phone: '0904444444',
          storeId: 'store-1',
          storeName: 'Chi nhánh A',
          position: 'NV',
          employmentStatus: 'TERMINATED',
          accountLocked: true,
          scheduledShifts: 20,
          createdAt: '2026-10-01T08:00:00Z',
        },
      ],
      contracts: [
        {
          id: 'ct-y',
          contractCode: 'CTR-Y',
          employeeId: 'emp-y',
          employeeName: 'Nhân viên Y',
          contractType: 'MONTHLY',
          startDate: '2026-01-01',
          endDate: '2026-11-10',
          baseSalary: 10000000,
          salaryCoefficient: 1,
          allowance: 0,
          status: 'TERMINATED',
        },
      ],
    });
    await attachHrE2eMock(page, state);

    await page.goto('/hr/payrolls');

    // 1. Không thể đăng nhập hoặc check-in trên App Mobile
    const appLogin = await page.evaluate(async () => {
      const res = await fetch('http://136.85.82.55/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nvy@worksphere.com', password: '123456' }),
      });
      return res.status;
    });
    expect(appLogin).toBe(403);

    const appCheckIn = await page.evaluate(async () => {
      const res = await fetch('http://136.85.82.55/api/v1/attendances/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ employeeId: 'emp-y', workShiftId: 'shift-1' }),
      });
      return res.status;
    });
    expect(appCheckIn).toBe(403);

    // 2. Tạo bảng lương tháng mới không phát sinh bảng lương cho Y
    await page.getByRole('button', { name: 'Tạo bảng lương' }).click();
    await expect(page.locator('.toast-error')).toContainText(/Thiếu hợp đồng: 1/);
    expect(state.payrolls).toHaveLength(0);
  });
});

