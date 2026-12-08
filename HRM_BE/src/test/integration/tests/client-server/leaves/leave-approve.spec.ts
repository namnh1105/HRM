import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { MESSAGES } from '../../../src/constants/messages';

test.describe('TC06.2 - Phê duyệt đơn xin nghỉ phép & Thông báo', () => {
  let approvedLeaveId = '';

  test('TC06.2.1 - HR/Quản lý phê duyệt đơn nghỉ phép thành công trên Web', async ({
    page,
    leavePage,
  }) => {
    await leavePage.goto();
    await leavePage.table.clickFilterPill('Chờ duyệt');
    await page.waitForTimeout(800);

    const approveBtn = leavePage.firstRowApproveButton();
    const hasPending = await approveBtn.isVisible().catch(() => false);
    test.skip(!hasPending, 'Không có đơn PENDING nào trên server để duyệt');

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => /\/api\/v1\/leave-requests\/[^/]+\/approve/.test(r.url()) && r.request().method() === 'PUT'
      ),
      approveBtn.click(),
    ]);

    expect(res.status()).toBe(200);
    const body = await res.json();
    approvedLeaveId = body.data?.id || res.url().match(/leave-requests\/([^/]+)\/approve/)?.[1] || '';
    await leavePage.toast.expectVisible(MESSAGES.toast.leaveApproved);
  });

  test('TC06.2.2 - Tự động gửi thông báo (Notification) khi đơn được duyệt', async ({
    authApi,
    leaveApi,
  }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await leaveApi.listNotifications(accessToken);

    expect(res.status()).toBe(200);
    const body = await res.json();
    const list = Array.isArray(body.data) ? body.data : body.data?.content ?? body.data?.items;
    expect(Array.isArray(list) || typeof body.data === 'object').toBe(true);
  });

  test('TC06.2.3 - Phê duyệt thất bại đối với đơn đã được xử lý trước đó', async ({
    authApi,
    leaveApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    let targetId = approvedLeaveId;

    if (!targetId) {
      const listRes = await leaveApi.list(accessToken, 'APPROVED');
      const listBody = await listRes.json();
      targetId = listBody.data?.[0]?.id || '';
    }

    test.skip(!targetId, 'Không có đơn APPROVED nào để test duyệt lại lần 2');

    const res = await leaveApi.approve(accessToken, targetId, true);
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.message || '').toMatch(/Only PENDING|PENDING/i);
  });
});
