import type { Route } from '@playwright/test';

/**
 * Trang hiển thị ngày bằng `toLocaleDateString('vi-VN')` (VD "1/12/2026" hoặc "01/12/2026"
 * tuỳ phiên bản ICU) nên so khớp bằng regex thay vì chuỗi cố định.
 * @param iso dạng yyyy-mm-dd
 */
export function viDate(iso: string): RegExp {
  const [y, m, d] = iso.split('-').map(Number);
  return new RegExp(`(^|\\D)0?${d}/0?${m}/${y}($|\\D)`);
}

export type Contract = {
  id: string;
  contractCode: string;
  employeeId: string;
  employeeName: string;
  contractType: string;
  startDate: string;
  endDate: string | null;
  signingDate?: string | null;
  baseSalary: number;
  salaryCoefficient: number;
  allowance: number;
  status: 'ACTIVE' | 'EXPIRED' | 'TERMINATED' | 'RENEWED';
  note?: string;
  attachmentUrl?: string | null;
};

export type ContractStats = { total: number; active: number; inactive: number; deleted: number };

export const EMPLOYEE_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0123456789ab';
export const UNKNOWN_EMPLOYEE_ID = '00000000-0000-0000-0000-000000000000';
export const MIN_SALARY = 2340000;

export const MOCK_CONTRACTS: Contract[] = [
  {
    id: 'ct-1',
    contractCode: 'CTR-001',
    employeeId: EMPLOYEE_ID,
    employeeName: 'Nguyễn Văn An',
    contractType: 'DEFINITE_TERM',
    startDate: '2024-01-01',
    endDate: '2024-12-31',
    signingDate: '2023-12-20',
    baseSalary: 15000000,
    salaryCoefficient: 1.5,
    allowance: 500000,
    status: 'ACTIVE',
  },
  {
    id: 'ct-2',
    contractCode: 'CTR-002',
    employeeId: 'b2c3d4e5-f6a7-4b8c-9d0e-123456789abc',
    employeeName: 'Trần Thị Bích',
    contractType: 'INDEFINITE_TERM',
    startDate: '2022-05-01',
    endDate: null,
    signingDate: '2022-04-25',
    baseSalary: 20000000,
    salaryCoefficient: 1.0,
    allowance: 0,
    status: 'ACTIVE',
  },
  {
    id: 'ct-3',
    contractCode: 'CTR-003',
    employeeId: 'c3d4e5f6-a7b8-4c9d-8e0f-23456789abcd',
    employeeName: 'Lê Minh Châu',
    contractType: 'PROBATION',
    startDate: '2023-03-01',
    endDate: '2023-05-01',
    baseSalary: 8000000,
    salaryCoefficient: 1.0,
    allowance: 0,
    status: 'EXPIRED',
  },
  {
    id: 'ct-4',
    contractCode: 'CTR-004',
    employeeId: 'd4e5f6a7-b8c9-4d0e-9f12-3456789abcde',
    employeeName: 'Phạm Quốc Dũng',
    contractType: 'SEASONAL',
    startDate: '2023-06-01',
    endDate: '2023-09-01',
    baseSalary: 9000000,
    salaryCoefficient: 1.0,
    allowance: 0,
    status: 'TERMINATED',
  },
];

export const DEFAULT_STATS: ContractStats = { total: 35, active: 28, inactive: 4, deleted: 3 };

export const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

export const isApi = (url: URL, suffix: RegExp) => !url.pathname.startsWith('/hr/') && suffix.test(url.pathname);

/** Trạng thái giả lập của "server" cho 1 test. */
export type ContractState = {
  rows: Contract[];
  stats: ContractStats | null;
  totalItems?: number;
  /** Nếu có: mọi POST/PUT trả lỗi này (mô phỏng backend từ chối dữ liệu). */
  writeError?: { status: number; message: string };
  /** Body (multipart) của các request POST/PUT đã nhận — để test kiểm tra FE gửi gì lên. */
  requests: { method: string; url: string; fields: Record<string, string>; files: { name: string; filename: string }[] }[];
};

