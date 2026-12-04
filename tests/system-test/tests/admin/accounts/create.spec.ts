import { test, expect } from '../../fixtures/admin.fixture';
import { mockDefaultUsersApi } from '../../helpers/accounts/api';
import { MOCK_USERS } from '../../helpers/accounts/data';

test.describe('TC03 - Trang Tài khoản', () => {
  // ─── TC03.6: Thêm tài khoản ──────────────────────────────────────────────────
  test('TC03.6.1 - Thêm tài khoản thành công với thông tin hợp lệ', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/auth/register', (route) =>
      route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: { id: 'u-new' } }) })
    );

    await page.goto('/admin/accounts');
    await page.click('#add-user-btn');

    await page.fill('#create-user-email', 'tester10@worksphere.com');
    await page.fill('#create-user-family', 'Nguyễn');
    await page.fill('#create-user-given', 'Văn B');
    await page.fill('#create-user-password', 'Password123@');
    await page.click('#create-user-submit');

    await expect(page.getByText('Đã tạo người dùng')).toBeVisible();
    await expect(page.locator('#create-user-email')).toHaveCount(0);
  });

  test('TC03.6.2 - Thêm tài khoản thất bại khi để trống Email', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.goto('/admin/accounts');
    await page.click('#add-user-btn');

    await page.fill('#create-user-family', 'Nguyễn');
    await page.fill('#create-user-given', 'Văn C');
    await page.fill('#create-user-password', 'Password123@');
    await page.click('#create-user-submit');

    const isValid = await page.locator('#create-user-email').evaluate((el: HTMLInputElement) => el.checkValidity());
    expect(isValid).toBe(false);
  });

  test('TC03.6.3 - Thêm tài khoản thất bại khi Email sai định dạng', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.goto('/admin/accounts');
    await page.click('#add-user-btn');

    await page.fill('#create-user-email', 'testabc');
    await page.fill('#create-user-password', 'Password123@');
    await page.click('#create-user-submit');

    const isValid = await page.locator('#create-user-email').evaluate((el: HTMLInputElement) => el.checkValidity());
    expect(isValid).toBe(false);
  });

  test('TC03.6.4 - Thêm tài khoản thất bại khi để trống Mật khẩu', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.goto('/admin/accounts');
    await page.click('#add-user-btn');

    await page.fill('#create-user-email', 'tester11@worksphere.com');
    await page.click('#create-user-submit');

    const isValid = await page.locator('#create-user-password').evaluate((el: HTMLInputElement) => el.checkValidity());
    expect(isValid).toBe(false);
  });

  test('TC03.6.5 - Đóng modal khi nhấn nút "Hủy" hoặc biểu tượng "X"', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.goto('/admin/accounts');
    await page.click('#add-user-btn');
    await expect(page.locator('#create-user-email')).toBeVisible();

    await page.getByRole('button', { name: 'Hủy' }).click();
    await expect(page.locator('#create-user-email')).toHaveCount(0);
  });

  test('TC03.6.6 - Thêm tài khoản thất bại khi Email đã tồn tại trong hệ thống', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/auth/register', (route) =>
      route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Email đã tồn tại' }) })
    );

    await page.goto('/admin/accounts');
    await page.click('#add-user-btn');
    await page.fill('#create-user-email', 'admin@worksphere.com');
    await page.fill('#create-user-password', 'Password123@');
    await page.click('#create-user-submit');

    await expect(page.getByText('Tạo thất bại')).toBeVisible();
  });

  test('TC03.6.7 - Thêm tài khoản thành công khi bỏ trống cả Họ và Tên', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/auth/register', (route) =>
      route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: { id: 'u-noname' } }) })
    );

    await page.goto('/admin/accounts');
    await page.click('#add-user-btn');
    await page.fill('#create-user-email', 'user_notname@company.com');
    await page.fill('#create-user-password', 'Password123@');
    await page.click('#create-user-submit');

    await expect(page.getByText('Đã tạo người dùng')).toBeVisible();
  });

  test('TC03.6.8 - Thêm tài khoản thất bại khi Email chỉ chứa khoảng trắng', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.goto('/admin/accounts');
    await page.click('#add-user-btn');
    await page.fill('#create-user-email', '   ');
    await page.fill('#create-user-password', 'Password123@');
    await page.click('#create-user-submit');

    const isValid = await page.locator('#create-user-email').evaluate((el: HTMLInputElement) => el.checkValidity());
    expect(isValid).toBe(false);
  });

  test('TC03.6.9 - Kiểm tra trạng thái nút bấm khi đang gửi yêu cầu tạo tài khoản', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/auth/register', async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
    });

    await page.goto('/admin/accounts');
    await page.click('#add-user-btn');
    await page.fill('#create-user-email', 'loading_test@company.com');
    await page.fill('#create-user-password', 'Password123@');

    const submitBtn = page.locator('#create-user-submit');
    await submitBtn.click();

    await expect(submitBtn).toBeDisabled();
    await expect(submitBtn).toHaveText('Đang tạo…');
    await expect(page.getByText('Đã tạo người dùng')).toBeVisible();
  });

  // ─── TC03.7: Xem danh sách & Phân trang ──────────────────────────────────────
  test('TC03.7.1 - Hiển thị đầy đủ 6 cột trong danh sách', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.goto('/admin/accounts');

    for (const col of ['Email', 'Nhân viên', 'Vai trò', 'Trạng thái', 'Ngày tạo', 'Hành động']) {
      await expect(page.locator('th', { hasText: col })).toBeVisible();
    }
  });

  test('TC03.7.2 & TC03.7.3 - Chuyển trang Next và thay đổi kích thước trang 20/trang', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.goto('/admin/accounts');

    await page.locator('button[aria-label="Trang sau"]').click();
    await expect(page.locator('button[aria-label="Trang 2"]')).toHaveAttribute('aria-current', 'page');

    await page.locator('select[aria-label="Số bản ghi mỗi trang"]').selectOption('20');
    await expect(page.locator('select[aria-label="Số bản ghi mỗi trang"]')).toHaveValue('20');
  });

  // ─── TC03.8: Tìm kiếm & Lọc tài khoản ────────────────────────────────────────
  test('TC03.8.1 & TC03.8.6 - Tìm kiếm tài khoản theo từ khóa và xóa từ khóa quay lại danh sách', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/users/search*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [MOCK_USERS[0]],
          pagination: { page: 0, size: 10, totalItems: 1, totalPages: 1 },
        }),
      })
    );

    await page.goto('/admin/accounts');
    const searchInput = page.getByPlaceholder('Tìm email, tên, role…');
    await searchInput.fill('admin');

    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody')).toContainText('admin@worksphere.com');

    // Xóa từ khóa tìm kiếm (TC03.8.6)
    await searchInput.fill('');
    await expect(page.locator('tbody tr')).toHaveCount(MOCK_USERS.length);
  });

  test('TC03.8.2 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.route('**/users/search*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [], pagination: { page: 0, size: 10, totalItems: 0, totalPages: 1 } }),
      })
    );

    await page.goto('/admin/accounts');
    await page.getByPlaceholder('Tìm email, tên, role…').fill('xyz999@test');
    await expect(page.getByText('Không tìm thấy tài khoản nào')).toBeVisible();
  });

  test('TC03.8.3 & TC03.8.4 & TC03.8.5 - Lọc danh sách theo tab Hoạt động, Không hoạt động, Đã xóa', async ({ page }) => {
    await mockDefaultUsersApi(page);
    await page.goto('/admin/accounts');

    await page.getByRole('button', { name: 'Hoạt động', exact: true }).click();
    await expect(page.locator('tbody tr')).toHaveCount(2);

    await page.getByRole('button', { name: 'Không hoạt động', exact: true }).click();
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody')).toContainText('locked@worksphere.com');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody')).toContainText('deleted@worksphere.com');
  });
});
