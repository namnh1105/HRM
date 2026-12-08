import { test as base, expect } from '@playwright/test';
import path from 'path';
import { AuthApi } from '../api/AuthApi';
import { AttendanceApi } from '../api/AttendanceApi';
import { EmployeeApi } from '../api/EmployeeApi';
import { ContractApi } from '../api/ContractApi';
import { ShiftApi } from '../api/ShiftApi';
import { LeaveApi } from '../api/LeaveApi';
import { PayrollApi } from '../api/PayrollApi';
import { LoginPage } from '../pages/LoginPage';
import { AttendancePage } from '../pages/AttendancePage';
import { EmployeePage } from '../pages/EmployeePage';
import { ContractPage } from '../pages/ContractPage';
import { ShiftPage } from '../pages/ShiftPage';
import { LeavePage } from '../pages/LeavePage';
import { PayrollPage } from '../pages/PayrollPage';

type IntegrationFixtures = {
  authApi: AuthApi;
  attendanceApi: AttendanceApi;
  employeeApi: EmployeeApi;
  contractApi: ContractApi;
  shiftApi: ShiftApi;
  leaveApi: LeaveApi;
  payrollApi: PayrollApi;
  loginPage: LoginPage;
  attendancePage: AttendancePage;
  employeePage: EmployeePage;
  contractPage: ContractPage;
  shiftPage: ShiftPage;
  leavePage: LeavePage;
  payrollPage: PayrollPage;
};

/**
 * Fixture sạch (không nạp sẵn session) — dùng cho nhóm Auth/RBAC (TC01) hoặc test API thuần.
 */
export const test = base.extend<IntegrationFixtures>({
  authApi: async ({ request }, use) => use(new AuthApi(request)),
  attendanceApi: async ({ request }, use) => use(new AttendanceApi(request)),
  employeeApi: async ({ request }, use) => use(new EmployeeApi(request)),
  contractApi: async ({ request }, use) => use(new ContractApi(request)),
  shiftApi: async ({ request }, use) => use(new ShiftApi(request)),
  leaveApi: async ({ request }, use) => use(new LeaveApi(request)),
  payrollApi: async ({ request }, use) => use(new PayrollApi(request)),
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  attendancePage: async ({ page }, use) => use(new AttendancePage(page)),
  employeePage: async ({ page }, use) => use(new EmployeePage(page)),
  contractPage: async ({ page }, use) => use(new ContractPage(page)),
  shiftPage: async ({ page }, use) => use(new ShiftPage(page)),
  leavePage: async ({ page }, use) => use(new LeavePage(page)),
  payrollPage: async ({ page }, use) => use(new PayrollPage(page)),
});

/**
 * Fixture đã nạp sẵn phiên HR (.auth/hr.json) + toàn bộ API Clients & Page Objects.
 */
export const hrTest = test.extend({});
hrTest.use({ storageState: path.join(__dirname, '../../.auth/hr.json') });

export { expect };
