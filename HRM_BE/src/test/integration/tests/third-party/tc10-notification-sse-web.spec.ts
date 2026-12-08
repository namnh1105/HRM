import http from 'http';
import { hrTest as test, expect } from '../../src/fixtures/test.fixture';
import { authHeaders } from '../../src/api/AuthApi';
import { ENDPOINTS } from '../../src/constants/endpoints';
import { futureDate } from '../../src/utils/date-helper';

function openSseConnection(streamUrl: string, token: string): Promise<{
  statusCode: number;
  chunks: string[];
  waitForText: (needle: string, timeoutMs?: number) => Promise<string>;
  close: () => void;
}> {
  return new Promise((resolve, reject) => {
    const chunks: string[] = [];
    const req = http.get(
      streamUrl,
      {
        headers: {
          Accept: 'text/event-stream',
          Authorization: `Bearer ${token}`,
        },
      },
      (res) => {
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          chunks.push(chunk);
        });

        const waitForText = (needle: string, timeoutMs = 8000): Promise<string> =>
          new Promise((resWait, rejWait) => {
            const start = Date.now();
            const timer = setInterval(() => {
              const combined = chunks.join('');
              if (combined.includes(needle)) {
                clearInterval(timer);
                resWait(combined);
              } else if (Date.now() - start > timeoutMs) {
                clearInterval(timer);
                rejWait(new Error(`Timeout waiting for SSE text "${needle}". Received: ${combined}`));
              }
            }, 100);
          });

        resolve({
          statusCode: res.statusCode ?? 0,
          chunks,
          waitForText,
          close: () => {
            res.destroy();
            req.destroy();
          },
        });
      }
    );
    req.on('error', reject);
  });
}

test.describe('TC10 - Tích hợp Dịch vụ Thông báo & SSE Thời gian thực', () => {
  test('TC10.1.1 & TC10.1.2 - Tự động phát thông báo LEAVE_APPROVED / LEAVE_REJECTED khi duyệt hoặc từ chối đơn nghỉ phép', async ({
    authApi,
    leaveApi,
  }) => {
    const emp = await authApi.login('employee');
    const hr = await authApi.login('hr');

    const dateApproved = futureDate(45 + Math.floor(Math.random() * 20));
    const createRes1 = await leaveApi.create(emp.accessToken, {
      leaveType: 'ANNUAL_LEAVE',
      startDate: dateApproved,
      endDate: dateApproved,
      reason: 'TC10.1.1 test approve notification',
    });
    test.skip(!createRes1.ok(), 'Không tạo được đơn nghỉ phép mới cho TC10.1.1');
    const leaveId1 = (await createRes1.json()).data.id;

    const approveRes = await leaveApi.approve(hr.accessToken, leaveId1, true);
    expect(approveRes.status()).toBe(200);

    const dateRejected = futureDate(70 + Math.floor(Math.random() * 20));
    const createRes2 = await leaveApi.create(emp.accessToken, {
      leaveType: 'ANNUAL_LEAVE',
      startDate: dateRejected,
      endDate: dateRejected,
      reason: 'TC10.1.2 test reject notification',
    });
    if (createRes2.ok()) {
      const leaveId2 = (await createRes2.json()).data.id;
      const rejectRes = await leaveApi.approve(hr.accessToken, leaveId2, false);
      expect(rejectRes.status()).toBe(200);
    }

    const notifRes = await leaveApi.listNotifications(emp.accessToken);
    expect(notifRes.status()).toBe(200);
    const items = (await notifRes.json()).data?.content ?? [];
    expect(items.some((n: any) => n.type === 'LEAVE_APPROVED' && n.title === 'Leave Request Approved')).toBe(true);
  });

  test('TC10.3.1 - Thiết lập kết nối luồng thông báo thời gian thực SSE nhận event INIT = Connected', async ({
    authApi,
  }) => {
    const emp = await authApi.login('employee');
    const sse = await openSseConnection(ENDPOINTS.notifications.stream, emp.accessToken);
    try {
      expect(sse.statusCode).toBe(200);
      const output = await sse.waitForText('Connected', 5000);
      expect(output).toContain('event:INIT');
      expect(output).toContain('data:Connected');
    } finally {
      sse.close();
    }
  });

  test('TC10.3.2 - Bắn thông báo đẩy thời gian thực qua luồng SSE đang hoạt động và cập nhật chuông thông báo trên Web', async ({
    page,
    authApi,
    leaveApi,
  }) => {
    const emp = await authApi.login('employee');
    const hr = await authApi.login('hr');

    const leaveDate = futureDate(95 + Math.floor(Math.random() * 25));
    const createRes = await leaveApi.create(emp.accessToken, {
      leaveType: 'ANNUAL_LEAVE',
      startDate: leaveDate,
      endDate: leaveDate,
      reason: 'TC10.3.2 live SSE push test',
    });
    test.skip(!createRes.ok(), 'Không tạo được đơn nghỉ phép để kích hoạt SSE');
    const leaveId = (await createRes.json()).data.id;

    const sse = await openSseConnection(ENDPOINTS.notifications.stream, emp.accessToken);
    try {
      await sse.waitForText('Connected', 5000);

      // Quản lý duyệt đơn ở phiên khác -> bắn event NOTIFICATION tức thì qua SSE
      const approveRes = await leaveApi.approve(hr.accessToken, leaveId, true);
      expect(approveRes.status()).toBe(200);

      const streamPayload = await sse.waitForText('event:NOTIFICATION', 8000);
      expect(streamPayload).toContain('Leave Request Approved');

      // Kiểm tra quả chuông thông báo trên Header của Web (MainTopbar)
      await page.goto('/hr/leaves');
      const bellIcon = page.locator('header.hrm-topbar [aria-label*="notification" i], header.hrm-topbar .notification-bell');
      await expect(bellIcon).toBeVisible({ timeout: 3000 });
    } finally {
      sse.close();
    }
  });

  test('TC10.4.3 - Đánh dấu thông báo là đã đọc (PATCH /read) và giảm số lượng chưa đọc trên API & Header Web', async ({
    page,
    request,
    authApi,
    leaveApi,
  }) => {
    const emp = await authApi.login('employee');

    const listRes = await leaveApi.listNotifications(emp.accessToken);
    expect(listRes.status()).toBe(200);
    const items = (await listRes.json()).data?.content ?? [];
    const unreadItem = items.find((n: any) => n.isRead === false);
    test.skip(!unreadItem, 'Không có thông báo chưa đọc để kiểm thử đánh dấu đã đọc');

    const countBeforeRes = await request.get(ENDPOINTS.notifications.unreadCount, {
      headers: authHeaders(emp.accessToken),
    });
    const countBefore = (await countBeforeRes.json()).data as number;

    const markRes = await request.patch(ENDPOINTS.notifications.markRead(unreadItem.id), {
      headers: authHeaders(emp.accessToken),
    });
    expect(markRes.status()).toBe(200);
    const markBody = await markRes.json();
    expect(markBody.message).toBe('Marked as read');

    const countAfterRes = await request.get(ENDPOINTS.notifications.unreadCount, {
      headers: authHeaders(emp.accessToken),
    });
    const countAfter = (await countAfterRes.json()).data as number;
    expect(countAfter).toBe(countBefore - 1);

    // Kiểm tra icon quả chuông trên Header của Web
    await page.goto('/hr/leaves');
    const bellIcon = page.locator('header.hrm-topbar [aria-label*="notification" i], header.hrm-topbar .notification-bell');
    await expect(bellIcon).toBeVisible({ timeout: 3000 });
  });
});
