import { APIRequestContext, expect } from '@playwright/test';
import { ENDPOINTS } from '../constants/endpoints';
import { UserRole } from '../constants/roles';
import { TEST_ACCOUNTS } from '../data/auth.data';
import { AuthTokens } from '../types';

export function authHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

export class AuthApi {
  constructor(private readonly request: APIRequestContext) {}

  async login(role: UserRole): Promise<AuthTokens> {
    const { email, password } = TEST_ACCOUNTS[role];
    const res = await this.request.post(ENDPOINTS.auth.login, {
      data: { email, password },
    });

    expect(
      res.status(),
      `Đăng nhập API thất bại (${role} - ${email}): ${await res.text()}`
    ).toBe(200);

    const body = await res.json();
    expect(body.data?.accessToken).toBeTruthy();

    return {
      accessToken: body.data.accessToken,
      refreshToken: body.data.refreshToken,
      user: body.data.user,
    };
  }

  async logout(refreshToken: string) {
    return this.request.post(ENDPOINTS.auth.logout, {
      data: { refreshToken },
    });
  }
}
