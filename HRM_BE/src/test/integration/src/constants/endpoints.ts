export const API_BASE_URL = (process.env.API_BASE_URL || 'http://136.85.82.55/api/v1').replace(/\/$/, '');

export const ENDPOINTS = {
  auth: {
    register: `${API_BASE_URL}/auth/register`,
    login: `${API_BASE_URL}/auth/login`,
    refreshToken: `${API_BASE_URL}/auth/refresh-token`,
    logout: `${API_BASE_URL}/auth/logout`,
  },
  attendances: {
    checkIn: `${API_BASE_URL}/attendances/check-in`,
    checkOut: `${API_BASE_URL}/attendances/check-out`,
    stats: `${API_BASE_URL}/attendances/stats`,
    myHistory: `${API_BASE_URL}/attendances/me/history`,
    storeHistory: (storeId: string) => `${API_BASE_URL}/attendances/store/${storeId}/history`,
  },
  stores: {
    base: `${API_BASE_URL}/stores`,
  },
  departments: {
    base: `${API_BASE_URL}/departments`,
    byId: (id: string) => `${API_BASE_URL}/departments/${id}`,
  },
  employees: {
    base: `${API_BASE_URL}/employees`,
    hrCreate: `${API_BASE_URL}/hr/employees`,
    search: `${API_BASE_URL}/employees/search`,
    byId: (id: string) => `${API_BASE_URL}/employees/${id}`,
  },
  contracts: {
    base: `${API_BASE_URL}/contracts`,
    byId: (id: string) => `${API_BASE_URL}/contracts/${id}`,
    byEmployee: (employeeId: string) => `${API_BASE_URL}/contracts/employee/${employeeId}`,
  },
  degrees: {
    byEmployee: (employeeId: string) => `${API_BASE_URL}/degrees/employee/${employeeId}`,
  },
  workShifts: {
    base: `${API_BASE_URL}/work-shifts`,
    byId: (id: string) => `${API_BASE_URL}/work-shifts/${id}`,
    assign: `${API_BASE_URL}/employee-work-shifts`,
    assignById: (id: string) => `${API_BASE_URL}/employee-work-shifts/${id}`,
    byEmployeeDate: (employeeId: string, date: string) =>
      `${API_BASE_URL}/employee-work-shifts/employee/${employeeId}/date?date=${date}`,
  },
  leaveRequests: {
    base: `${API_BASE_URL}/leave-requests`,
    cancel: (id: string) => `${API_BASE_URL}/leave-requests/${id}/cancel`,
    approve: (id: string) => `${API_BASE_URL}/leave-requests/${id}/approve`,
  },
  notifications: {
    base: `${API_BASE_URL}/notifications`,
    stream: `${API_BASE_URL}/notifications/stream`,
    unreadCount: `${API_BASE_URL}/notifications/unread-count`,
    markRead: (id: string) => `${API_BASE_URL}/notifications/${id}/read`,
    readAll: `${API_BASE_URL}/notifications/read-all`,
  },
  face: {
    status: `${API_BASE_URL}/face/status`,
    register: `${API_BASE_URL}/face/register`,
    jobStatus: (jobId: string) => `${API_BASE_URL}/face/register/status/${jobId}`,
  },
  payrolls: {
    base: `${API_BASE_URL}/payrolls`,
    autoGenerate: `${API_BASE_URL}/payrolls/auto-generate`,
    byMonthYear: (month: number, year: number) => `${API_BASE_URL}/payrolls/month/${month}/year/${year}`,
    byId: (id: string) => `${API_BASE_URL}/payrolls/${id}`,
    confirm: (id: string) => `${API_BASE_URL}/payrolls/${id}/confirm`,
    me: `${API_BASE_URL}/payrolls/me`,
  },
} as const;
