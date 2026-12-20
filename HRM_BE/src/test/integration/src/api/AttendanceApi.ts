import { APIRequestContext } from '@playwright/test';
import { ENDPOINTS } from '../constants/endpoints';
import { loadFaceImage } from '../utils/file-helper';
import { DEFAULT_GPS } from '../utils/location-helper';
import { authHeaders } from './AuthApi';

export class AttendanceApi {
  constructor(private readonly request: APIRequestContext) {}

  async checkIn(token: string, photoPath?: string) {
    return this.request.post(ENDPOINTS.attendances.checkIn, {
      headers: authHeaders(token),
      multipart: {
        photo: loadFaceImage(photoPath),
        latitude: DEFAULT_GPS.latitude,
        longitude: DEFAULT_GPS.longitude,
      },
    });
  }

  async checkOut(token: string, photoPath?: string) {
    return this.request.post(ENDPOINTS.attendances.checkOut, {
      headers: authHeaders(token),
      multipart: {
        photo: loadFaceImage(photoPath),
        latitude: DEFAULT_GPS.latitude,
        longitude: DEFAULT_GPS.longitude,
      },
    });
  }

  async getStats(token: string) {
    return this.request.get(ENDPOINTS.attendances.stats, {
      headers: authHeaders(token),
    });
  }

  async getMyHistory(token: string, startDate: string, endDate: string) {
    return this.request.get(
      `${ENDPOINTS.attendances.myHistory}?startDate=${startDate}&endDate=${endDate}`,
      { headers: authHeaders(token) }
    );
  }
}
