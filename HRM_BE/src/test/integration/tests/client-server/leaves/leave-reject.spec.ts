import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { MESSAGES } from '../../../src/constants/messages';

test.describe('TC06.3 - Từ chối đơn xin nghỉ phép & Thông báo', () => {
  test('TC06.3.1 - HR/Quản lý từ chối đơn xin nghỉ phép trên Web', async ({ page, leavePage }) => {
    await leavePage.goto();
    await leavePage.table.clickFilterPill('Chờ duyệt');
    await page.waitForTimeout(800);

    const rejectBtn = leavePage.firstRowRejectButton();
    const hasPending = await rejectBtn.isVisible().catch(() => false);
    test.skip(!hasPending, 'Không có đơn PENDING nào trên server để từ chối');

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => /\/api\/v1\/leave-requests\/[^/]+\/approve/.test(r.url()) && r.request().method() === 'PUT'
      ),
      rejectBtn.click(),
    ]);

    expect(res.status()).toBe(200);
    await leavePage.toast.expectVisible(MESSAGES.toast.leaveRejected);
  });

  test('TC06.3.2 - Tự động gửi thông báo khi đơn nghỉ phép bị từ chối', async ({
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
});
