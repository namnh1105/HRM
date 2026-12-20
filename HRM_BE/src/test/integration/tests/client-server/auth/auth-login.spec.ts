import { test, expect } from '../../../src/fixtures/test.fixture';
import { TEST_ACCOUNTS } from '../../../src/data/auth.data';

test.describe('TC01.1 - Đăng nhập tài khoản', () => {
  test('TC01.1.1 - Đăng nhập thành công với tài khoản Admin hợp lệ', async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.fillCredentials(TEST_ACCOUNTS.admin.email, TEST_ACCOUNTS.admin.password);

    const res = await loginPage.submitAndWaitLoginResponse();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data?.accessToken).toBeTruthy();
    expect(body.data?.refreshToken).toBeTruthy();

    await expect(page).toHaveURL(/\/admin\/dashboard/);
    const tokens = await loginPage.getTokens();
    expect(tokens.accessToken).toBeTruthy();
    expect(tokens.refreshToken).toBeTruthy();
  });

  test('TC01.1.2 - Đăng nhập thành công với tài khoản HR hợp lệ', async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.fillCredentials(TEST_ACCOUNTS.hr.email, TEST_ACCOUNTS.hr.password);

    const res = await loginPage.submitAndWaitLoginResponse();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data?.accessToken).toBeTruthy();
    expect(body.data?.refreshToken).toBeTruthy();

    await expect(page).toHaveURL(/\/hr\/dashboard/);
    const tokens = await loginPage.getTokens();
    expect(tokens.accessToken).toBeTruthy();
  });

  test('TC01.1.3 - Đăng nhập thất bại do nhập sai mật khẩu', async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.fillCredentials(TEST_ACCOUNTS.admin.email, TEST_ACCOUNTS.invalid.wrongPassword);

    const res = await loginPage.submitAndWaitLoginResponse();
    expect(res.status()).toBe(401);
    await expect(page).toHaveURL(/\/login/);
    await expect(loginPage.errorBanner()).toBeVisible();
    expect((await loginPage.getTokens()).accessToken).toBeNull();
  });

  test('TC01.1.4 - Đăng nhập thất bại do Email không tồn tại', async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.fillCredentials(TEST_ACCOUNTS.invalid.notFoundEmail, '12345678');

    const res = await loginPage.submitAndWaitLoginResponse();
    expect([401, 404]).toContain(res.status());
    await expect(loginPage.errorBanner()).toContainText(/Tài khoản không tồn tại/i);
    await expect(page).toHaveURL(/\/login/);
    expect((await loginPage.getTokens()).accessToken).toBeNull();
  });

  test('TC01.1.5 - Đăng nhập thất bại do tài khoản đang bị Khóa', async ({ loginPage }) => {
    await loginPage.goto();
    await loginPage.fillCredentials(TEST_ACCOUNTS.locked.email, TEST_ACCOUNTS.locked.password);

    const res = await loginPage.submitAndWaitLoginResponse();
    expect(res.status()).toBe(403);
    await expect(loginPage.errorBanner()).toContainText(/vô hiệu hóa|bị khóa/i);
    expect((await loginPage.getTokens()).accessToken).toBeNull();
  });

  test('TC01.1.6 - Bỏ trống các trường bắt buộc khi đăng nhập', async ({ page, loginPage }) => {
    await loginPage.goto();

    let apiCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/auth/login')) apiCalled = true;
    });

    await loginPage.submit();
    await page.waitForTimeout(500);

    expect(apiCalled).toBe(false);
    expect(await loginPage.isEmailInvalid()).toBe(true);
  });

  test('TC01.1.7 - Nhập Email sai định dạng tiêu chuẩn', async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.fillCredentials(TEST_ACCOUNTS.invalid.malformedEmail, 'Admin@123');

    let apiCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/auth/login')) apiCalled = true;
    });

    await loginPage.submit();
    await page.waitForTimeout(500);

    expect(apiCalled).toBe(false);
    expect(await loginPage.isEmailInvalid()).toBe(true);
  });
});
