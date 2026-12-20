import { test, expect } from '../../../src/fixtures/test.fixture';
import { ROUTES } from '../../../src/constants/roles';

test.describe('TC01.4 - Phân quyền truy cập theo vai trò (RBAC & Route Guard)', () => {
  test('TC01.4.1 - Chặn truy cập trực tiếp URL trang nội bộ khi chưa đăng nhập', async ({ browser }) => {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();

    await page.goto(ROUTES.hrEmployees);
    await expect(page).toHaveURL(/\/login/);

    await context.close();
  });

  test('TC01.4.2 - Tài khoản quyền HR cố tình truy cập vào trang quản trị của Admin', async ({
    page,
    loginPage,
  }) => {
    await loginPage.loginAs('hr');

    let adminRolesApiCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/roles') || req.url().includes('/api/v1/permissions')) {
        adminRolesApiCalled = true;
      }
    });

    await page.goto(ROUTES.adminRoles);
    await expect(page).toHaveURL(/\/403/);
    expect(adminRolesApiCalled).toBe(false);
  });
});
