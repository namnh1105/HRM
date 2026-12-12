import { test, expect } from '../../src/fixtures/test.fixture';
import { authHeaders } from '../../src/api/AuthApi';
import { ENDPOINTS } from '../../src/constants/endpoints';
import { loadFaceImage } from '../../src/utils/file-helper';

test.describe('TC13 - Tích hợp Dịch vụ AI Nhận diện khuôn mặt (Spring Boot ↔ FastAPI)', () => {
  test('TC13.1.4 - Tra cứu trạng thái đăng ký khuôn mặt của nhân viên hiện tại (GET /api/v1/face/status)', async ({
    request,
    authApi,
  }) => {
    const emp = await authApi.login('employee');
    const res = await request.get(ENDPOINTS.face.status, {
      headers: authHeaders(emp.accessToken),
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(typeof body.data?.registered).toBe('boolean');
    expect(body.data?.employeeId).toBeTruthy();
  });

  test('TC13.1.2 - Đối soát khuôn mặt thất bại khi ảnh không khớp nhân viên đã đăng ký (HTTP 400)', async ({
    authApi,
    attendanceApi,
  }) => {
    const emp = await authApi.login('employee');
    const res = await attendanceApi.checkIn(emp.accessToken, process.env.INVALID_FACE_IMAGE);

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.message).toContain('Khuôn mặt không khớp với nhân viên đã đăng ký');
  });

  test('TC13.1.3 - Đăng ký vector khuôn mặt bằng Video qua API (PUT /api/v1/face/register)', async ({
    request,
    authApi,
  }) => {
    const emp = await authApi.login('employee');
    // Minimal synthetic MP4 header buffer so we verify Multipart forwarding to AI service queue
    const fakeMp4 = Buffer.from('00000018667479706d703432000000006d70343269736f6d', 'hex');

    const res = await request.put(ENDPOINTS.face.register, {
      headers: authHeaders(emp.accessToken),
      multipart: {
        video: {
          name: 'face_record.mp4',
          mimeType: 'video/mp4',
          buffer: fakeMp4,
        },
      },
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.message).toBe('Đăng ký khuôn mặt đang được xử lý');
    expect(body.data?.jobId).toBeTruthy();
  });

  test('TC13.2.2 - Xử lý khi ảnh chấm công không phát hiện được khuôn mặt người (1x1 blank JPEG)', async ({
    authApi,
    attendanceApi,
  }) => {
    const emp = await authApi.login('employee');
    // loadFaceImage() without env path generates a 1x1 blank JPEG with zero human faces
    const blankImg = loadFaceImage();
    expect(blankImg.buffer.length).toBeGreaterThan(0);

    const res = await attendanceApi.checkIn(emp.accessToken);
    expect(res.status()).toBe(400);
    const body = await res.json();
    // Kỳ vọng TC13.2.2: Thông báo riêng cho ảnh mờ / không phát hiện được khuôn mặt hợp lệ
    expect(body.message).toBe('Không nhận diện được khuôn mặt hợp lệ, vui lòng chụp lại rõ nét');
  });
});
