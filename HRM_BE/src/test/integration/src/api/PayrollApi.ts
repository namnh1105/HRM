import { APIRequestContext } from '@playwright/test';
import { ENDPOINTS } from '../constants/endpoints';
import { AutoGeneratePayrollPayload } from '../types';
import { authHeaders } from './AuthApi';

export class PayrollApi {
  constructor(private readonly request: APIRequestContext) {}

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
