import { hrTest as test, expect } from '../../src/fixtures/test.fixture';
import { authHeaders } from '../../src/api/AuthApi';
import { ENDPOINTS } from '../../src/constants/endpoints';

test.describe('TC09 - Tích hợp Giao tiếp Liên Service & Đồng bộ Web', () => {
  const cleanupPayrolls: string[] = [];

  test.afterAll(async ({ request }) => {
    if (cleanupPayrolls.length === 0) return;
    const { AuthApi } = await import('../../src/api/AuthApi');
    const { accessToken } = await new AuthApi(request).login('hr');
    for (const id of cleanupPayrolls) {
      await request.delete(ENDPOINTS.payrolls.byId(id), { headers: authHeaders(accessToken) }).catch(() => {});
    }
  });

  test('TC09.2.3 - Tích hợp đồng bộ trạng thái đơn nghỉ phép đã duyệt lên bảng tổng hợp công Web (/hr/attendances)', async ({
    page,
    request,
    authApi,
    leaveApi,
    attendancePage,
  }) => {
    const empSession = await authApi.login('employee');
    const adminSession = await authApi.login('admin');

    const empId = empSession.user?.employee?.id;
    const empName =
      empSession.user?.employee?.fullName ||
      empSession.user?.fullName ||
      'tester2';

    // Đảm bảo nhân viên có gán chi nhánh (store) để hiển thị trên bảng công /hr/attendances
    const storesRes = await request.get(ENDPOINTS.stores.base, {
      headers: authHeaders(adminSession.accessToken),
    });
    const storesList = (await storesRes.json()).data ?? [];
    const firstStoreId = Array.isArray(storesList) ? storesList[0]?.id : storesList?.content?.[0]?.id;
    if (empId && firstStoreId && !empSession.user?.employee?.storeId) {
      await request.put(ENDPOINTS.employees.byId(empId), {
        headers: authHeaders(adminSession.accessToken),
        data: {
          firstName: empSession.user?.employee?.firstName || 'Tester',
          lastName: empSession.user?.employee?.lastName || 'Two',
          email: empSession.user?.email,
          storeId: firstStoreId,
        },
      });
    }

    const now = new Date();
    const targetYear = now > new Date('2026-11-10T00:00:00Z') ? now.getFullYear() + 1 : 2026;
    const targetMonth = `${targetYear}-11`;
    const targetDate = `${targetMonth}-10`;

    const createLeaveRes = await leaveApi.create(empSession.accessToken, {
      leaveType: 'ANNUAL_LEAVE',
      startDate: targetDate,
      endDate: targetDate,
      reason: 'TC09.2.3 kiem tra dong bo phep len bang cong Web',
    });

    let leaveId = '';
    if (createLeaveRes.ok()) {
      leaveId = (await createLeaveRes.json()).data?.id || '';
    } else {
      const listRes = await leaveApi.list(adminSession.accessToken);
      const listBody = await listRes.json();
      const items = Array.isArray(listBody.data) ? listBody.data : listBody.data?.content ?? [];
      const found = items.find(
        (lr: any) => lr.startDate === targetDate && (lr.status === 'PENDING' || lr.status === 'APPROVED')
      );
      leaveId = found?.id || '';
    }
    test.skip(!leaveId, `Không tạo/tìm được đơn nghỉ phép ngày ${targetDate} để kiểm thử`);

    await leaveApi.approve(adminSession.accessToken, leaveId, true);

    // Mở trang Web bảng công /hr/attendances và chọn tháng tương ứng
    await attendancePage.goto();
    await attendancePage.monthInput().fill(targetMonth);
    await attendancePage.monthInput().dispatchEvent('change');
    await page.waitForTimeout(1200);

    // Đảm bảo chọn đúng chi nhánh (store) có nhân viên tester2
    const options = await attendancePage.storeSelect().locator('option').all();
    let empRow = page.locator('tbody tr').filter({ hasText: empName }).first();
    if (!(await empRow.isVisible().catch(() => false))) {
      for (const opt of options) {
        const val = await opt.getAttribute('value');
        if (val) {
          await attendancePage.storeSelect().selectOption(val);
          await page.waitForTimeout(900);
          if (await empRow.isVisible().catch(() => false)) break;
        }
      }
    }
    const rowVisible = await empRow.isVisible().catch(() => false);
    test.skip(!rowVisible, `Không tìm thấy dòng nhân viên '${empName}' trong chi nhánh hiện tại`);

    // Cột 0 là tên nhân viên, cột 1..30 tương ứng ngày 1..30 => ngày 10 là td thứ 10 (nth(10))
    const day10Cell = empRow.locator('td').nth(10);
    const cellText = ((await day10Cell.textContent()) || '').trim();

    // Không bị đánh dấu Vắng mặt không lý do ('V' / ABSENT)
    expect(cellText).not.toBe('V');
    // Kỳ vọng TC09.2.3: Ô ngày 10/11 tự động hiển thị ký hiệu/badge Nghỉ có phép ('P' hoặc 'Nghỉ có phép')
    expect(cellText).toMatch(/^(P|Nghỉ có phép)$/i);
  });

  test('TC09.3.2 - AuthService tự động truy vấn và trả kèm thông tin Employee, roles và permissions khi đăng nhập', async ({
    authApi,
  }) => {
    const loginData = await authApi.login('employee');

    expect(loginData.accessToken).toBeTruthy();
    const user = loginData.user!;
    expect(user).toBeTruthy();
    expect(user.employee).toBeTruthy();
    expect(user.employee.id).toBeTruthy();
    expect(user.employee.fullName).toBeTruthy();
    expect(Array.isArray(user.roles)).toBe(true);
    expect(Array.isArray(user.permissions)).toBe(true);
  });

  test('TC09.3.3 - PayrollService tự động kích hoạt NotificationService gửi thông báo SALARY tới User khi có bảng lương', async ({
    request,
    authApi,
    leaveApi,
  }) => {
    const hrSession = await authApi.login('admin');
    const empSession = await authApi.login('employee');
    const empId = empSession.user?.employee?.id;
    test.skip(!empId, 'Tài khoản employee chưa liên kết hồ sơ Employee');

    // Tạo hoặc cập nhật bảng lương tháng 12/2026 cho nhân viên
    const createRes = await request.post(`${ENDPOINTS.payrolls.me.replace('/me', '')}`, {
      headers: authHeaders(hrSession.accessToken),
      data: {
        employeeId: empId,
        month: 12,
        year: 2026,
        baseSalary: 14000000,
        workingDays: 22,
        actualWorkingDays: 22,
      },
    });

    if (createRes.ok()) {
      const payrollId = (await createRes.json()).data?.id;
      if (payrollId) cleanupPayrolls.push(payrollId);
    } else {
      const monthRes = await request.get(ENDPOINTS.payrolls.byMonthYear(12, 2026), {
        headers: authHeaders(hrSession.accessToken),
      });
      const list = (await monthRes.json()).data ?? [];
      const existing = list.find((p: any) => p.employeeId === empId);
      test.skip(!existing?.id, 'Không thể tạo hoặc tìm bảng lương để kích hoạt thông báo');
      await request.put(ENDPOINTS.payrolls.byId(existing.id), {
        headers: authHeaders(hrSession.accessToken),
        data: { bonus: 500000 },
      });
    }

    const notifRes = await leaveApi.listNotifications(empSession.accessToken);
    expect(notifRes.status()).toBe(200);
    const notifBody = await notifRes.json();
    const items = notifBody.data?.content ?? [];
    const salaryNotif = items.find((n: any) => n.type === 'SALARY');
    expect(salaryNotif).toBeTruthy();
    expect(['New Salary Slip', 'Salary Slip Updated']).toContain(salaryNotif.title);
  });
});
