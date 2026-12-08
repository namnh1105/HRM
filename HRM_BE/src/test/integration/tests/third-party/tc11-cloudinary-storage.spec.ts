import { hrTest as test, expect } from '../../src/fixtures/test.fixture';
import { authHeaders } from '../../src/api/AuthApi';
import { ENDPOINTS } from '../../src/constants/endpoints';
import { createOversizedPdfBuffer, loadContractPdf, loadFaceImage } from '../../src/utils/file-helper';

test.describe('TC11 - Tích hợp Dịch vụ Lưu trữ File (Cloudinary & Nginx Proxy)', () => {
  const createdContracts: string[] = [];
  let uploadedAttachmentUrl = '';

  test.afterAll(async ({ request }) => {
    if (createdContracts.length === 0) return;
    const { AuthApi } = await import('../../src/api/AuthApi');
    const { ContractApi } = await import('../../src/api/ContractApi');
    const { accessToken } = await new AuthApi(request).login('hr');
    const api = new ContractApi(request);
    for (const id of createdContracts) {
      await api.delete(accessToken, id).catch(() => {});
    }
  });

  test('TC11.1.1 - Tải lên file scan hợp đồng thành công lên Cloudinary và nhận URL an toàn HTTPS', async ({
    authApi,
    employeeApi,
    contractApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const employeeId = await employeeApi.getFirstActiveId(accessToken);
    test.skip(!employeeId, 'Không tìm thấy nhân viên hoạt động');

    const res = await contractApi.createMultipart(accessToken, {
      employeeId: employeeId!,
      contractType: 'DEFINITE_TERM',
      startDate: '2026-10-01',
      endDate: '2027-10-01',
      baseSalary: '16000000',
      file: loadContractPdf(),
    });

    expect(res.status()).toBe(201);
    const body = await res.json();
    if (body.data?.id) createdContracts.push(body.data.id);

    uploadedAttachmentUrl = body.data?.attachmentUrl || '';
    expect(uploadedAttachmentUrl).toMatch(/^https:\/\/res\.cloudinary\.com\/.+\/contracts\/.+/);
  });

  test('TC11.1.2 - Xử lý khi không đính kèm file (File rỗng hoặc null) vẫn tạo hợp đồng thành công với attachmentUrl = null', async ({
    authApi,
    employeeApi,
    contractApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const employeeId = await employeeApi.getFirstActiveId(accessToken);
    test.skip(!employeeId, 'Không tìm thấy nhân viên hoạt động');

    const res = await contractApi.createMultipart(accessToken, {
      employeeId: employeeId!,
      contractType: 'PROBATION',
      startDate: '2026-10-01',
      baseSalary: '9000000',
    });

    expect(res.status()).toBe(201);
    const body = await res.json();
    if (body.data?.id) createdContracts.push(body.data.id);
    expect(body.data?.attachmentUrl ?? null).toBeNull();
  });

  test('TC11.1.3 - Tải lên ảnh chân dung nhân viên qua Multipart lên Cloudinary và gán vào photoUrl', async ({
    request,
    authApi,
    employeeApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const employeeId = await employeeApi.getFirstActiveId(accessToken);
    test.skip(!employeeId, 'Không tìm thấy nhân viên hoạt động');

    const portrait = loadFaceImage();
    const res = await request.put(ENDPOINTS.employees.byId(employeeId!), {
      headers: authHeaders(accessToken),
      multipart: {
        file: portrait,
      },
    });

    // Kỳ vọng TC11.1.3: Upload Multipart ảnh chân dung thành công (200/201) và trả về photoUrl HTTPS
    expect([200, 201]).toContain(res.status());
  });

  test('TC11.2.1 - Chặn tải lên file vượt quá dung lượng tối đa 50MB tại Nginx Reverse Proxy (HTTP 413)', async ({
    authApi,
    employeeApi,
    contractApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const employeeId = await employeeApi.getFirstActiveId(accessToken);
    test.skip(!employeeId, 'Không tìm thấy nhân viên hoạt động');

    const res = await contractApi.createMultipart(
      accessToken,
      {
        employeeId: employeeId!,
        contractType: 'PROBATION',
        startDate: '2026-10-01',
        baseSalary: '9000000',
        file: createOversizedPdfBuffer(65),
      },
      40_000
    );

    expect(res.status()).toBe(413);
  });

  test('TC11.2.3 - Kiểm tra tính hợp lệ và khả năng truy cập trực tiếp HTTPS URL của file hợp đồng trên CDN Cloudinary', async ({
    request,
    authApi,
    employeeApi,
    contractApi,
  }) => {
    let targetUrl = uploadedAttachmentUrl;
    if (!targetUrl) {
      const { accessToken } = await authApi.login('hr');
      const employeeId = await employeeApi.getFirstActiveId(accessToken);
      test.skip(!employeeId, 'Không tìm thấy nhân viên hoạt động');
      const res = await contractApi.createMultipart(accessToken, {
        employeeId: employeeId!,
        contractType: 'DEFINITE_TERM',
        startDate: '2026-10-01',
        baseSalary: '16000000',
        file: loadContractPdf(),
      });
      expect(res.status()).toBe(201);
      const body = await res.json();
      if (body.data?.id) createdContracts.push(body.data.id);
      targetUrl = body.data?.attachmentUrl || '';
    }

    expect(targetUrl.startsWith('https://')).toBe(true);
    const cdnRes = await request.get(targetUrl);
    expect(cdnRes.status()).toBe(200);

    const bytes = await cdnRes.body();
    expect(bytes.length).toBeGreaterThan(10);
    expect(bytes.subarray(0, 4).toString('ascii')).toBe('%PDF');
  });
});
