import { APIRequestContext } from '@playwright/test';
import { ENDPOINTS } from '../constants/endpoints';
import { AutoGeneratePayrollPayload } from '../types';
import { authHeaders } from './AuthApi';
import { EmployeeApi } from './EmployeeApi';

export class PayrollApi {
  constructor(private readonly request: APIRequestContext) {}

  async create(token: string, payload: Record<string, unknown>) {
    return this.request.post(ENDPOINTS.payrolls.base, {
      headers: authHeaders(token),
      data: payload,
    });
  }

  /**
   * Đảm bảo có ít nhất 1 bảng lương DRAFT cho (month, year):
   * Nếu chưa có sẵn thì tự tạo 1 nhân viên tạm + 1 bảng lương DRAFT để test luôn chạy được.
   */
  async ensureDraft(
    token: string,
    employeeApi: EmployeeApi,
    month: number,
    year: number
  ): Promise<{ payroll: any; createdPayrollId?: string; createdEmployeeId?: string }> {
    const listRes = await this.getByMonthYear(token, month, year);
    const list = ((await listRes.json()).data ?? []) as any[];
    const existingDraft = list.find((p: any) => p.status === 'DRAFT');
    if (existingDraft) {
      return { payroll: existingDraft };
    }

    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const empRes = await employeeApi.create(token, {
      fullName: `Payroll Draft Test ${suffix}`,
      email: `payroll_draft_${suffix}@hrm.test`,
      phone: `09${Math.floor(10000000 + Math.random() * 89999999)}`,
      position: 'QA Tester',
    });
    const empBody = await empRes.json();
    const empId = empBody.data?.id as string | undefined;
    if (!empId) {
      return { payroll: undefined };
    }

    const createRes = await this.create(token, {
      employeeId: empId,
      month,
      year,
      baseSalary: 15000000,
      workingDays: 22,
      actualWorkingDays: 22,
      allowance: 0,
      bonus: 0,
      latePenalty: 0,
    });
    const createBody = await createRes.json();
    return {
      payroll: createBody.data,
      createdPayrollId: createBody.data?.id,
      createdEmployeeId: empId,
    };
  }

  async autoGenerate(token: string, payload: AutoGeneratePayrollPayload) {
    return this.request.post(ENDPOINTS.payrolls.autoGenerate, {
      headers: authHeaders(token),
      timeout: 30_000,
      data: {
        latePenaltyPerShift: 0,
        latePenaltyPerHour: 0,
        allowance: 0,
        overwriteExisting: true,
        ...payload,
      },
    });
  }

  async getByMonthYear(token: string, month: number, year: number) {
    return this.request.get(ENDPOINTS.payrolls.byMonthYear(month, year), {
      headers: authHeaders(token),
    });
  }

  async update(token: string, id: string, payload: Record<string, unknown>) {
    return this.request.put(ENDPOINTS.payrolls.byId(id), {
      headers: authHeaders(token),
      data: payload,
    });
  }

  async confirm(token: string, id: string) {
    return this.request.patch(ENDPOINTS.payrolls.confirm(id), {
      headers: authHeaders(token),
    });
  }

  async getMe(token: string) {
    return this.request.get(ENDPOINTS.payrolls.me, {
      headers: authHeaders(token),
    });
  }

  async delete(token: string, id: string) {
    return this.request.delete(ENDPOINTS.payrolls.byId(id), {
      headers: authHeaders(token),
    });
  }
}
