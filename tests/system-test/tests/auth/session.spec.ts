import { test, expect } from '@playwright/test';
import { loginAs, logout, TEST_ACCOUNTS } from '../../helpers/auth.helper';

test.describe('TC01 - Đăng nhập, đăng xuất tài khoản', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  // ─── TC01.4: Đăng xuất tài khoản ─────────────────────────────────────────────
  test('TC01.4.1 - Đăng xuất thành công', async ({ page }) => {
    await loginAs(page, 'admin');
    await logout(page);

    await expect(page).toHaveURL(/.*\/login/);
    const token = await page.evaluate(() => localStorage.getItem('ws_access_token'));
    expect(token).toBeNull();
  });

  test('TC01.4.2 - Ngăn chặn quay lại phiên làm việc sau khi đã đăng xuất', async ({ page }) => {
    await loginAs(page, 'admin');
    await page.goto('/admin/accounts');
    await expect(page).toHaveURL(/.*\/admin\/accounts/);
    await logout(page);

    await page.goBack();
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('TC01.4.3 - Ngăn chặn truy cập trực tiếp URL trang quản trị khi chưa đăng nhập', async ({ page }) => {
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL(/.*\/login/);

    await page.goto('/hr/dashboard');
    await expect(page).toHaveURL(/.*\/login/);
  });
});
