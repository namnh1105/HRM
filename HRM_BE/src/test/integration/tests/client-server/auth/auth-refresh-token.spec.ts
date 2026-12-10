import { test, expect } from '../../../src/fixtures/test.fixture';
import { ROUTES } from '../../../src/constants/roles';

test.describe('TC01.2 - Quản lý phiên làm việc & Tự động gia hạn Token (Refresh Token)', () => {
  test('TC01.2.1 - Tự động gia hạn Access Token khi đã hết hạn (Refresh Token)', async ({ page, loginPage }) => {
    await loginPage.loginAs('hr');
    await page.goto(ROUTES.hrEmployees);
    await page.waitForLoadState('networkidle');

    const oldTokens = await loginPage.getTokens();
    expect(oldTokens.refreshToken).toBeTruthy();

    await loginPage.setTokens('expired.access.token');

    const refreshPromise = page.waitForResponse(
      (r) => r.url().includes('/api/v1/auth/refresh-token') && r.request().method() === 'POST',
      { timeout: 15_000 }
    );

    await page.reload();
    const refreshRes = await refreshPromise;
    expect(refreshRes.status()).toBe(200);

    await expect(page).toHaveURL(/\/hr\/employees/);
    const newTokens = await loginPage.getTokens();
    expect(newTokens.accessToken).toBeTruthy();
    expect(newTokens.accessToken).not.toBe('expired.access.token');
  });

  test('TC01.2.2 - Phiên đăng nhập hết hạn hoàn toàn (Cả 2 Token đều hết hạn)', async ({ page, loginPage }) => {
    await loginPage.loginAs('hr');
    await page.goto(ROUTES.hrEmployees);
    await page.waitForLoadState('networkidle');

    await loginPage.setTokens('expired.access.token', 'expired.refresh.token');
    await page.reload();

    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
    const tokens = await loginPage.getTokens();
    expect(tokens.accessToken).toBeNull();
    expect(tokens.refreshToken).toBeNull();
  });
});
