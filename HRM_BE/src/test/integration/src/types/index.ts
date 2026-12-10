export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user?: Record<string, any>;
}

export interface ApiEnvelope<T = any> {
  success?: boolean;
  message?: string;
  data?: T;
  pagination?: {
    page: number;
    size: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface CreateEmployeePayload {
  fullName: string;
  email: string;
  phone: string;
  employmentStatus?: 'ACTIVE' | 'INACTIVE' | 'TERMINATED';
}

export interface CreateWorkShiftPayload {
  name: string;
  code: string;
  startTime: string;
  endTime: string;
  breakDuration?: number;
  isActive?: boolean;
}

export interface AssignWorkShiftPayload {
  employeeId: string;
  workShiftId: string;
  date: string;
}

export interface CreateLeaveRequestPayload {
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface AutoGeneratePayrollPayload {
  month: number;
  year: number;
  latePenaltyPerShift?: number;
  latePenaltyPerHour?: number;
  allowance?: number;
  overwriteExisting?: boolean;
}
