import { APIRequestContext } from '@playwright/test';
import { ENDPOINTS } from '../constants/endpoints';
import { CreateLeaveRequestPayload } from '../types';
import { authHeaders } from './AuthApi';

export class LeaveApi {
  constructor(private readonly request: APIRequestContext) {}

  async create(token: string, payload: CreateLeaveRequestPayload) {
    return this.request.post(ENDPOINTS.leaveRequests.base, {
      headers: authHeaders(token),
      data: payload,
    });
  }

  async cancel(token: string, id: string) {
    return this.request.put(ENDPOINTS.leaveRequests.cancel(id), {
      headers: authHeaders(token),
    });
  }

  async approve(token: string, id: string, approved: boolean) {
    return this.request.put(ENDPOINTS.leaveRequests.approve(id), {
      headers: authHeaders(token),
      data: { approved },
    });
  }

  async list(token: string, status?: string) {
    const query = status ? `status=${status}&page=0&size=10` : 'page=0&size=10';
    return this.request.get(`${ENDPOINTS.leaveRequests.base}?${query}`, {
      headers: authHeaders(token),
    });
  }

  async listNotifications(token: string) {
    return this.request.get(`${ENDPOINTS.notifications.base}?page=0&size=10`, {
      headers: authHeaders(token),
    });
  }
}
