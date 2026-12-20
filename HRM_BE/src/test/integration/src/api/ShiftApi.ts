import { APIRequestContext } from '@playwright/test';
import { ENDPOINTS } from '../constants/endpoints';
import { AssignWorkShiftPayload, CreateWorkShiftPayload } from '../types';
import { authHeaders } from './AuthApi';

export class ShiftApi {
  constructor(private readonly request: APIRequestContext) {}

  async create(token: string, payload: CreateWorkShiftPayload) {
    return this.request.post(ENDPOINTS.workShifts.base, {
      headers: authHeaders(token),
      data: { breakDuration: 1.0, isActive: true, ...payload },
    });
  }

  async delete(token: string, id: string) {
    return this.request.delete(ENDPOINTS.workShifts.byId(id), {
      headers: authHeaders(token),
    });
  }

  async assign(token: string, payload: AssignWorkShiftPayload) {
    return this.request.post(ENDPOINTS.workShifts.assign, {
      headers: authHeaders(token),
      data: payload,
    });
  }

  async deleteAssignment(token: string, id: string) {
    return this.request.delete(ENDPOINTS.workShifts.assignById(id), {
      headers: authHeaders(token),
    });
  }

  async getByEmployeeDate(token: string, employeeId: string, date: string) {
    return this.request.get(ENDPOINTS.workShifts.byEmployeeDate(employeeId, date), {
      headers: authHeaders(token),
    });
  }
}
