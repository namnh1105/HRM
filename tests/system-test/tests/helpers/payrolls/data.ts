export type PayrollStatus = 'DRAFT' | 'CONFIRMED' | 'PAID' | 'CANCELLED';

import type { Route } from '@playwright/test';

export type Payroll = {
  id: string;
  employeeId: string;
  employeeName: string;
  month: number;
  year: number;
  baseSalary: number;
  salaryCoefficient: number;
  workingDays: number;
  actualWorkingDays: number;
  workingHours: number;
  lateCount: number;
  latePenalty: number;
  allowance: number;
  netSalary: number;
  status: PayrollStatus;
};

export type GenerateRequest = {
  month: number;
  year: number;
  latePenaltyPerShift?: number;
  latePenaltyPerHour?: number;
  allowance?: number;
  overwriteExisting?: boolean;
};

export function makePayroll(i: number, month: number, year: number, over: Partial<Payroll> = {}): Payroll {
  return {
    id: `pr-${year}-${month}-${i}`,
    employeeId: `emp-${i}`,
    employeeName: `Nhân viên ${i}`,
    month,
    year,
    baseSalary: 10000000,
    salaryCoefficient: 1.2,
    workingDays: 26,
    actualWorkingDays: 24,
    workingHours: 192,
    lateCount: 2,
    latePenalty: 100000,
    allowance: 1000000,
    netSalary: 12000000,
    status: 'DRAFT',
    ...over,
  };
}

/**
 * 15 nhân viên: tổng phụ cấp 15.000.000, tổng phạt muộn 1.200.000, tổng thực lãnh 185.500.000.
 * (12 người bị phạt 100.000; 14 người thực lãnh 12.000.000 + 1 người 17.500.000)
 */
export function makeNovemberPayrolls(): Payroll[] {
  return Array.from({ length: 15 }, (_, k) => {
    const i = k + 1;
    return makePayroll(i, 11, 2026, {
      latePenalty: i <= 12 ? 100000 : 0,
      lateCount: i <= 12 ? 2 : 0,
      netSalary: i === 15 ? 17500000 : 12000000,
    });
  });
}

export const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

export const MONTH_RE = /\/payrolls\/month\/(\d+)\/year\/(\d+)$/;
export const GENERATE_RE = /\/payrolls\/auto-generate$/;
export const isApi = (url: URL, re: RegExp) => !url.pathname.startsWith('/hr/') && re.test(url.pathname);

export type PayrollState = {
  /** Dữ liệu "server" theo khoá `yyyy-m` (VD "2026-11"). Tháng không có khoá → danh sách rỗng. */
  byMonth: Record<string, Payroll[]>;
  /** Xử lý POST auto-generate; mặc định trả thành công, không đổi dữ liệu. */
  onGenerate?: (body: GenerateRequest, state: PayrollState) => { status: number; body: unknown } | Promise<{ status: number; body: unknown }>;
  /** Mọi body POST auto-generate đã nhận. */
  generateRequests: GenerateRequest[];
  /** Số lần GET danh sách lương đã gọi. */
  listCalls: number;
};

export const monthKey = (year: number, month: number) => `${year}-${month}`;

