export type UserRole = 'admin' | 'hr' | 'employee' | 'employeeNoShift' | 'employeeLate';

export const STORAGE_KEYS = {
  accessToken: 'ws_access_token',
  refreshToken: 'ws_refresh_token',
  user: 'ws_user_info',
} as const;

export const ROUTES = {
  login: '/login',
  forbidden: '/403',
  adminDashboard: '/admin/dashboard',
  adminRoles: '/admin/roles',
  hrDashboard: '/hr/dashboard',
  hrAttendances: '/hr/attendances',
  hrEmployees: '/hr/employees',
  hrContracts: '/hr/contracts',
  hrWorkShifts: '/hr/work-shifts',
  hrLeaveRequests: '/hr/leave-requests',
  hrPayrolls: '/hr/payrolls',
} as const;
