import { test, expect } from '../../../src/fixtures/test.fixture';
import { Sidebar } from '../../../src/components/Sidebar';

test.describe('TC01.3 - Đăng xuất tài khoản', () => {
  test('TC01.3.1 - Đăng xuất tài khoản chủ động từ giao diện Web', async ({ page, loginPage }) => {
    await loginPage.loginAs('admin');
    const sidebar = new Sidebar(page);

    const logoutResPromise = page
      .waitForResponse(
        (r) => r.url().includes('/api/v1/auth/logout') && r.request().method() === 'POST',
        { timeout: 5_000 }
      )
      .catch(() => null);

    await sidebar.clickLogout();
    await expect(page).toHaveURL(/\/login/);

    const logoutRes = await logoutResPromise;
    if (logoutRes) {
      expect(logoutRes.status()).toBe(200);
    }

    const tokens = await loginPage.getTokens();
    expect(tokens.accessToken).toBeNull();
    expect(tokens.refreshToken).toBeNull();
  });

  test('TC01.3.2 - Sử dụng lại Token cũ sau khi đã đăng xuất để gọi API', async ({
    page,
    loginPage,
    employeeApi,
  }) => {
    await loginPage.loginAs('admin');
    const beforeLogout = await loginPage.getTokens();
    expect(beforeLogout.accessToken).toBeTruthy();

    const sidebar = new Sidebar(page);
    await sidebar.clickLogout();
    await expect(page).toHaveURL(/\/login/);

    const apiRes = await employeeApi.list(beforeLogout.accessToken!, 0, 10);
    expect(apiRes.status()).toBe(401);
  });
});
