import { test, expect } from '../fixtures/hr.fixture';
import { attachHrE2eMock, createHrE2eState, type E2eAttendance } from '../helpers/e2e/hr-flow.api';

function buildAttendances(count: number, employeeId = 'emp-1', employeeName = 'Nguyễn Văn An'): E2eAttendance[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `att-${idx + 1}`,
    employeeId,
    employeeName,
    storeId: 'store-1',
    workDate: `2026-11-${String(idx + 1).padStart(2, '0')}`,
    checkInTime: '08:00:00',
    checkOutTime: '17:00:00',
    workingHours: 8,
    lateMinutes: 0,
    status: 'ON_TIME',
  }));
}

test.describe('TC_E2E.3 - Luồng Nghỉ phép - Chấm công - Tính lương tự động', () => {
  test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-25T10:00:00+07:00'));
  });

  test('TC_E2E.3.1 - Duyệt đơn nghỉ phép -> Cập nhật bảng chấm công P -> Tính lương MONTHLY', async ({
    page,
  }) => {
    const state = createHrE2eState({
      employees: [
        {
          id: 'emp-1',
          fullName: 'Nguyễn Văn An',
          email: 'an@worksphere.com',
          phone: '0901111222',
          storeId: 'store-1',
          storeName: 'Chi nhánh A',
          position: 'Nhân viên',
          employmentStatus: 'ACTIVE',
          scheduledShifts: 20,
          createdAt: '2026-10-01T08:00:00Z',
        },
      ],
      contracts: [
        {
          id: 'ct-1',
          contractCode: 'CTR-001',
          employeeId: 'emp-1',
          employeeName: 'Nguyễn Văn An',
          contractType: 'MONTHLY',
          startDate: '2026-01-01',
          endDate: null,
          baseSalary: 10000000,
          salaryCoefficient: 1.0,
          allowance: 500000,
          status: 'ACTIVE',
        },
      ],
      attendances: buildAttendances(18),
      leaveRequests: [
        {
          id: 'lr-1',
          employeeId: 'emp-1',
          employeeName: 'Nguyễn Văn An',
          leaveType: 'ANNUAL',
          startDate: '2026-11-19',
          endDate: '2026-11-20',
          reason: 'Nghỉ phép',
          status: 'PENDING',
        },
      ],
    });
    await attachHrE2eMock(page, state);

    // 1. HR phê duyệt đơn nghỉ phép 2 ngày
    await page.goto('/hr/leave-requests');
    await page.locator('tbody tr', { hasText: 'Nguyễn Văn An' }).getByRole('button', { name: 'Duyệt' }).click();
    await expect(page.locator('.toast-success')).toHaveText('Đã duyệt');

    // 2. Mở Bảng chấm công kiểm tra cột tổng P = 2 (khi chạy trên bản FE đã cập nhật)
    await page.goto('/hr/attendances');
    const attRow = page.locator('tbody tr', { hasText: 'Nguyễn Văn An' });
    await expect(attRow).toBeVisible();
    await expect(attRow.locator('td').nth(-1)).toHaveText('2');

    // 3. Tạo bảng lương tháng 11
    await page.goto('/hr/payrolls');
    await page.getByRole('button', { name: 'Tạo bảng lương' }).click();
    await expect(page.locator('.toast-success')).toHaveText('Đã tạo bảng lương');

    const payRow = page.locator('tbody tr', { hasText: 'Nguyễn Văn An' });
    await expect(payRow).toContainText('10.500.000 VNĐ');

    // 4. F5 tải lại dữ liệu giữ nguyên
    await page.reload();
    await expect(page.locator('tbody tr', { hasText: 'Nguyễn Văn An' })).toContainText('10.500.000 VNĐ');
  });

  test('TC_E2E.3.2 - Từ chối đơn nghỉ phép -> Không cộng ngày công khi tính lương', async ({ page }) => {
    const state = createHrE2eState({
      employees: [
        {
          id: 'emp-1',
          fullName: 'Nguyễn Văn An',
          email: 'an@worksphere.com',
          phone: '0901111222',
          storeId: 'store-1',
          storeName: 'Chi nhánh A',
          position: 'Nhân viên',
          employmentStatus: 'ACTIVE',
          scheduledShifts: 20,
          createdAt: '2026-10-01T08:00:00Z',
        },
      ],
      contracts: [
        {
          id: 'ct-1',
          contractCode: 'CTR-001',
          employeeId: 'emp-1',
          employeeName: 'Nguyễn Văn An',
          contractType: 'MONTHLY',
          startDate: '2026-01-01',
          endDate: null,
          baseSalary: 10000000,
          salaryCoefficient: 1.0,
          allowance: 0,
          status: 'ACTIVE',
        },
      ],
      attendances: buildAttendances(18),
      leaveRequests: [
        {
          id: 'lr-1',
          employeeId: 'emp-1',
          employeeName: 'Nguyễn Văn An',
          leaveType: 'ANNUAL',
          startDate: '2026-11-19',
          endDate: '2026-11-20',
          reason: 'Nghỉ phép',
          status: 'PENDING',
        },
      ],
    });
    await attachHrE2eMock(page, state);

    await page.goto('/hr/leave-requests');
    await page.locator('tbody tr', { hasText: 'Nguyễn Văn An' }).getByRole('button', { name: 'Từ chối' }).click();
    await expect(page.locator('.toast-success')).toHaveText('Đã từ chối');

    await page.goto('/hr/attendances');
    const attRow = page.locator('tbody tr', { hasText: 'Nguyễn Văn An' });
    await expect(attRow.locator('td').nth(-1)).toHaveText('0');

    await page.goto('/hr/payrolls');
    await page.getByRole('button', { name: 'Tạo bảng lương' }).click();
    await expect(page.locator('.toast-success')).toHaveText('Đã tạo bảng lương');

    // presentDays = 18 / 20 -> 9.000.000 VNĐ
    await expect(page.locator('tbody tr', { hasText: 'Nguyễn Văn An' })).toContainText('9.000.000 VNĐ');
  });

  test('TC_E2E.3.3 - Đối chiếu công thức tính lương & phạt muộn giữa MONTHLY và PART_TIME', async ({
    page,
  }) => {
    const state = createHrE2eState({
      employees: [
        {
          id: 'emp-a',
          fullName: 'Nhân viên A',
          email: 'nva@worksphere.com',
          phone: '0901111111',
          storeId: 'store-1',
          storeName: 'Chi nhánh A',
          position: 'NV',
          employmentStatus: 'ACTIVE',
          scheduledShifts: 20,
          createdAt: '2026-10-01T08:00:00Z',
        },
        {
          id: 'emp-b',
          fullName: 'Nhân viên B',
          email: 'nvb@worksphere.com',
          phone: '0902222222',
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
          id: 'ct-a',
          contractCode: 'CTR-A',
          employeeId: 'emp-a',
          employeeName: 'Nhân viên A',
          contractType: 'MONTHLY',
          startDate: '2026-01-01',
          endDate: null,
          baseSalary: 10000000,
          salaryCoefficient: 1,
          allowance: 0,
          status: 'ACTIVE',
        },
        {
          id: 'ct-b',
          contractCode: 'CTR-B',
          employeeId: 'emp-b',
          employeeName: 'Nhân viên B',
          contractType: 'PART_TIME',
          startDate: '2026-01-01',
          endDate: null,
          baseSalary: 200000,
          salaryCoefficient: 1,
          allowance: 0,
          status: 'ACTIVE',
        },
      ],
      attendances: [
        {
          id: 'att-a1',
          employeeId: 'emp-a',
          employeeName: 'Nhân viên A',
          storeId: 'store-1',
          workDate: '2026-11-02',
          lateMinutes: 30,
          status: 'LATE',
        },
        {
          id: 'att-b1',
          employeeId: 'emp-b',
          employeeName: 'Nhân viên B',
          storeId: 'store-1',
          workDate: '2026-11-02',
          lateMinutes: 10,
          status: 'LATE',
        },
        {
          id: 'att-b2',
          employeeId: 'emp-b',
          employeeName: 'Nhân viên B',
          storeId: 'store-1',
          workDate: '2026-11-03',
          lateMinutes: 15,
          status: 'LATE',
        },
      ],
    });
    await attachHrE2eMock(page, state);

    await page.goto('/hr/payrolls');
    await page.getByPlaceholder('Phạt muộn/giờ (Tháng)', { exact: true }).fill('100000');
    await page.getByPlaceholder('Phạt muộn/ca', { exact: true }).fill('50000');
    await page.getByPlaceholder('Phụ cấp', { exact: true }).fill('200000');
    await page.getByLabel('Ghi đè lương nháp').check();
    await page.getByRole('button', { name: 'Tạo bảng lương' }).click();

    await expect(page.locator('.toast-success')).toHaveText('Đã tạo bảng lương');
    await expect(page.locator('tbody tr', { hasText: 'Nhân viên A' }).locator('td').nth(7)).toHaveText('50.000 VNĐ');
    await expect(page.locator('tbody tr', { hasText: 'Nhân viên B' }).locator('td').nth(7)).toHaveText('100.000 VNĐ');
    await expect(page.locator('.stat-card', { hasText: 'Tổng phạt đi muộn' }).locator('.stat-value')).toHaveText('150.000 VNĐ');
  });

  test('TC_E2E.3.4 - Chặn dữ liệu âm ở cấu hình tạo bảng lương', async ({ page }) => {
    const state = createHrE2eState();
    await attachHrE2eMock(page, state);

    await page.goto('/hr/payrolls');
    await page.getByPlaceholder('Phạt muộn/ca', { exact: true }).fill('-50000');
    await page.getByPlaceholder('Phụ cấp', { exact: true }).fill('-100000');
    await page.getByRole('button', { name: 'Tạo bảng lương' }).click();

    await expect(page.locator('.toast-error')).toBeVisible({ timeout: 2000 });
    expect(state.payrollGenerateCalls).toBe(0);
  });
});

