import { APIRequestContext } from '@playwright/test';
import { ENDPOINTS } from '../constants/endpoints';
import { MultipartFilePayload } from '../utils/file-helper';
import { authHeaders } from './AuthApi';

export class ContractApi {
  constructor(private readonly request: APIRequestContext) {}

  async createMultipart(
    token: string,
    fields: Record<string, string | MultipartFilePayload>,
    timeout = 30_000
  ) {
    return this.request.post(ENDPOINTS.contracts.base, {
      headers: authHeaders(token),
      multipart: fields,
      timeout,
    });
  }

  async delete(token: string, id: string) {
    return this.request.delete(ENDPOINTS.contracts.byId(id), {
      headers: authHeaders(token),
    });
  }
}
