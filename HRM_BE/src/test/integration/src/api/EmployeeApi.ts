import { APIRequestContext } from '@playwright/test';
import { ENDPOINTS } from '../constants/endpoints';
import { CreateEmployeePayload } from '../types';
import { authHeaders } from './AuthApi';

export class EmployeeApi {
  constructor(private readonly request: APIRequestContext) {}

  async list(token: string, page = 0, size = 10) {
    return this.request.get(`${ENDPOINTS.employees.base}?page=${page}&size=${size}`, {
      headers: authHeaders(token),
    });
  }

  async getFirstActiveId(token: string): Promise<string | null> {
    const res = await this.list(token, 0, 10);
    if (!res.ok()) return null;
    const body = await res.json();
    const list = body.data ?? [];
    const active = list.find((e: any) => !e.deleted && e.id) || list[0];
    return active?.id ?? null;
  }

  async create(token: string, payload: CreateEmployeePayload) {
    return this.request.post(ENDPOINTS.employees.hrCreate, {
      headers: authHeaders(token),
      data: { employmentStatus: 'ACTIVE', ...payload },
    });
  }

  async delete(token: string, id: string) {
    return this.request.delete(ENDPOINTS.employees.byId(id), {
      headers: authHeaders(token),
    });
  }
}
