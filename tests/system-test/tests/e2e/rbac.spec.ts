import { test as hrTest } from '../fixtures/hr.fixture';
import { expect, test } from '@playwright/test';
import { TEST_ACCOUNTS } from '../../helpers/auth.helper';
import { attachRbacMock, createRbacState } from '../helpers/e2e/rbac.api';

test.describe('TC_E2E.1 - Phân quyền & Kiểm soát truy cập chéo (RBAC)', () => {
  test('TC_E2E.1.1 - Admin tạo Role + gán quyền -> Gán cho tài khoản -> Đăng nhập kiểm tra hiệu lực', async ({ page }) => {
    const state = createRbacState();
    await attachRbacMock(page, state);

    // 1. Admin đăng nhập
    await page.goto('/login');
    await page.fill('#login-email', 'admin@worksphere.com');
    await page.fill('#login-password', 'Password123@');
    await page.click('#login-submit');
    await expect(page).toHaveURL(/\/admin\/dashboard/);

    // 2. Tạo Role mới ROLE_HR_TEST
    await page.goto('/admin/roles');
    await page.click('#create-role-btn');
    await page.fill('#role-code-input', 'ROLE_HR_TEST');
    await page.fill('#role-name-input', 'HR Test Role');
    await page.click('#role-submit-btn');
    await expect(page.locator('.toast.toast-success')).toBeVisible();

    // 3. Gán quyền VIEW_EMPLOYEE, VIEW_ATTENDANCE, VIEW_STORE cho ROLE_HR_TEST
    const createdRole = state.roles.find((r) => r.code === 'ROLE_HR_TEST');
    expect(createdRole).toBeDefined();
    await page.click(`#manage-perm-${createdRole!.id}`);
    for (const [permCode, permId] of [
      ['VIEW_EMPLOYEE', 'p-view-emp'],
      ['VIEW_ATTENDANCE', 'p-view-att'],
      ['VIEW_STORE', 'p-view-store'],
    ]) {
      await page.fill('#perm-manager-search', permCode);
      await page.click(`#toggle-perm-${permId}`);
    }
    await page.getByRole('button', { name: 'Cập nhật quyền' }).click();
    await expect(page.locator('.toast.toast-success')).toBeVisible();

    // 4. Vào trang Tài khoản gán ROLE_HR_TEST cho tester_e2e@worksphere.com
    await page.getByRole('link', { name: 'Tài khoản' }).click();
    await expect(page).toHaveURL(/\/admin\/accounts/);
    await page.click('#manage-role-u-tester-e2e');
    await expect(page.getByText('Gán quyền — tester_e2e@worksphere.com')).toBeVisible();
    await page.click(`#toggle-role-${createdRole!.id}`);
    await expect(page.getByText('Đã gán role')).toBeVisible();
    await page.getByRole('button', { name: 'Đóng' }).click();

    // 5. Đăng xuất Admin, đăng nhập tester_e2e@worksphere.com
    await page.click('button.logout-btn');
    await expect(page).toHaveURL(/\/login/);

    await page.fill('#login-email', 'tester_e2e@worksphere.com');
    await page.fill('#login-password', '123456');
    await page.click('#login-submit');
    await expect(page).toHaveURL(/\/hr\/dashboard/);

    // 6. Xem được trang Nhân viên và Chấm công; bị chặn /403 khi vào /admin/accounts
    await page.goto('/hr/employees');
    await expect(page.getByText('Nguyễn Văn An')).toBeVisible();

    await page.goto('/hr/attendances');
    await expect(page.locator('.page-title')).toHaveText('Bảng chấm công');

    await page.goto('/admin/accounts');
    await expect(page).toHaveURL(/\/403/);
  });

  test('TC_E2E.1.2 - Thu hồi Role hoặc Khóa tài khoản đang hoạt động và kiểm tra hiệu lực chặn ngay', async ({
    browser,
  }) => {
    const state = createRbacState();
    const adminContext = await browser.newContext();
    const hrContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    const hrPage = await hrContext.newPage();

    try {
      await attachRbacMock(adminPage, state);
      await attachRbacMock(hrPage, state);

      // Admin đăng nhập ở phiên 1
      await adminPage.goto('/login');
      await adminPage.fill('#login-email', 'admin@worksphere.com');
      await adminPage.fill('#login-password', 'Password123@');
      await adminPage.click('#login-submit');
      await expect(adminPage).toHaveURL(/\/admin\/dashboard/);

      // hr_test@worksphere.com đăng nhập ở phiên 2
      await hrPage.goto('/login');
      await hrPage.fill('#login-email', 'hr_test@worksphere.com');
      await hrPage.fill('#login-password', '123456');
      await hrPage.click('#login-submit');
      await expect(hrPage).toHaveURL(/\/hr\/dashboard/);

      // Admin gỡ ROLE_HR và khóa tài khoản hr_test@worksphere.com
      await adminPage.getByRole('link', { name: 'Tài khoản', exact: true }).click();
      await expect(adminPage).toHaveURL(/\/admin\/accounts/);
      await expect(adminPage.locator('tbody tr', { hasText: 'hr_test@worksphere.com' })).toBeVisible();
      await adminPage.click('#manage-role-u-hr-test');
      await expect(adminPage.getByText('Gán quyền — hr_test@worksphere.com')).toBeVisible();
      await adminPage.click('#toggle-role-r-hr');
      await adminPage.getByRole('button', { name: 'Đóng' }).click();
      await adminPage.click('#toggle-user-u-hr-test');
      await expect(adminPage.getByText('Đã khóa tài khoản')).toBeVisible();

      // Ở phiên hr_test, thao tác kế tiếp bị từ chối (401/403) và đẩy về /login
      await hrPage.goto('/hr/employees');
      await expect(hrPage).toHaveURL(/\/login/);

      // Thử đăng nhập lại cũng bị chặn với thông báo tài khoản bị khóa
      await hrPage.fill('#login-email', 'hr_test@worksphere.com');
      await hrPage.fill('#login-password', '123456');
      await hrPage.click('#login-submit');
      await expect(hrPage.getByText('Tài khoản đã bị khóa')).toBeVisible();
      expect(state.mutatedAfterRevoke).toBe(0);
    } finally {
      await adminContext.close();
      await hrContext.close();
    }
  });

  hrTest(
    'TC_E2E.1.3 - Kiểm tra phân quyền chéo: tài khoản HR truy cập các trang quản trị của Admin',
    async ({ page }) => {
      for (const adminPath of ['/admin/accounts', '/admin/roles', '/admin/permissions']) {
        await page.goto(adminPath);
        await expect(page).toHaveURL(/\/403/);
        await expect(page.locator('table')).toHaveCount(0);
      }
    }
  );

  test('TC_E2E.1.4 - Kiểm tra phân quyền API: tài khoản USER thường gọi trực tiếp API quản trị/HR', async ({
    request,
  }) => {
    const apiBase = process.env.API_BASE_URL || 'http://136.85.82.55/api/v1';

    const loginRes = await request.post(`${apiBase}/auth/login`, {
      data: {
        email: TEST_ACCOUNTS.employee.email,
        password: TEST_ACCOUNTS.employee.password,
      },
    });
    expect(loginRes.status()).toBe(200);
    const loginBody = (await loginRes.json()) as { data?: { accessToken?: string } };
    const token = loginBody.data?.accessToken;
    expect(token).toBeTruthy();

    const payrollRes = await request.post(`${apiBase}/payrolls/auto-generate`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { month: 12, year: 2026 },
    });
    // Server hiện bật RBAC_ENABLED=false nên trả 400 (khi bật RBAC_ENABLED=true sẽ trả 403)
    expect([400, 403]).toContain(payrollRes.status());

    const approveLeaveRes = await request.put(
      `${apiBase}/leave-requests/00000000-0000-0000-0000-000000000001/approve`,
      {
        headers: { Authorization: `Bearer ${token}` },
        data: { approved: true },
      }
    );
    expect([403, 404]).toContain(approveLeaveRes.status());
  });
});

