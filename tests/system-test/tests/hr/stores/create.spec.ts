import { test, expect } from '../../fixtures/hr.fixture';
import { mockStoresApi } from '../../helpers/stores/api';
import { MOCK_STORES } from '../../helpers/stores/data';
import { getModal, getModalInputByLabel } from '../../helpers/stores/page';

test.describe('TC08 - Trang Chi nhánh', () => {
  // ─── TC08.5: Thêm chi nhánh mới ──────────────────────────────────────────────
  test('TC08.5.1 - Mở popup Thêm chi nhánh', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    const modal = getModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Thêm chi nhánh');
    await expect(getModalInputByLabel(page, 'Tên chi nhánh')).toBeVisible();
    await expect(getModalInputByLabel(page, 'Mã chi nhánh')).toBeVisible();
    await expect(getModalInputByLabel(page, 'Địa chỉ')).toBeVisible();
    await expect(getModalInputByLabel(page, 'Số điện thoại')).toBeVisible();
    await expect(getModalInputByLabel(page, 'Email')).toBeVisible();
  });

  test('TC08.5.2 - Thêm chi nhánh mới thành công với thông tin hợp lệ', async ({ page }) => {
    const stores = [...MOCK_STORES];
    await page.route('**/stores', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
    if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: stores }),
        });
      } else if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        const created = { id: 's-new', ...body, isActive: true, createdAt: '2026-11-01T08:00:00Z' };
        stores.push(created);
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: created }),
        });
      } else {
        await route.continue();
      }
    });

    await page.goto('/hr/stores');
    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();

    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Cầu Giấy');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE_CG');
    await getModalInputByLabel(page, 'Địa chỉ').fill('123 Cầu Giấy, Hà Nội');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02431234567');
    await getModalInputByLabel(page, 'Email').fill('caugiay@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Thêm mới thành công')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('.stat-card', { hasText: 'Tổng chi nhánh' }).locator('.stat-value')).toHaveText('9');
    const newRow = page.locator('tbody tr', { hasText: 'Chi nhánh Cầu Giấy' });
    await expect(newRow).toBeVisible();
    await expect(newRow.locator('.badge-green')).toHaveText('Đang hoạt động');
  });

  test('TC08.5.3 - Thêm chi nhánh thất bại khi để trống Tên chi nhánh', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa hiển thị toast "Vui lòng điền tên chi nhánh"');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE_CG');
    await getModalInputByLabel(page, 'Địa chỉ').fill('123 Cầu Giấy, Hà Nội');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02431234567');
    await getModalInputByLabel(page, 'Email').fill('caugiay@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Vui lòng điền tên chi nhánh')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.4 - Thêm chi nhánh thất bại khi Email sai định dạng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: nút Lưu không dùng form submit nên HTML5 email validation không kích hoạt');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Cầu Giấy');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE_CG');
    await getModalInputByLabel(page, 'Địa chỉ').fill('123 Cầu Giấy, Hà Nội');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02431234567');
    await getModalInputByLabel(page, 'Email').fill('caugiay');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText(/Vui lòng bao gồm '@' trong địa chỉ email/i)).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.5 - Thêm chi nhánh thất bại khi để trống Mã chi nhánh', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa hiển thị toast "Vui lòng điền mã chi nhánh"');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Cầu Giấy');
    await getModalInputByLabel(page, 'Địa chỉ').fill('123 Cầu Giấy, Hà Nội');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02431234567');
    await getModalInputByLabel(page, 'Email').fill('caugiay@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText(/Vui lòng điền mã chi nhánh/i)).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.6 - Thêm chi nhánh thất bại khi nhập trùng Mã chi nhánh', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: frontend chỉ hiển thị "Thao tác thất bại" thay vì thông báo chi tiết');
    await page.route('**/stores', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
    if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_STORES }) });
      } else if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Mã chi nhánh đã tồn tại trong hệ thống' }),
        });
      }
    });

    await page.goto('/hr/stores');
    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Cầu Giấy');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE_CG');
    await getModalInputByLabel(page, 'Địa chỉ').fill('123 Cầu Giấy, Hà Nội');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02431234567');
    await getModalInputByLabel(page, 'Email').fill('caugiay@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Mã chi nhánh đã tồn tại trong hệ thống')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.7 - Thêm chi nhánh thất bại khi nhập trùng email', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: frontend chỉ hiển thị "Thao tác thất bại" thay vì thông báo chi tiết');
    await page.route('**/stores', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
    if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_STORES }) });
      } else if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Chi nhánh có email này đã tồn tại trong hệ thống' }),
        });
      }
    });

    await page.goto('/hr/stores');
    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Cầu Giấy');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE_CG');
    await getModalInputByLabel(page, 'Địa chỉ').fill('123 Cầu Giấy, Hà Nội');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02431234567');
    await getModalInputByLabel(page, 'Email').fill('caugiay@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Chi nhánh có email này đã tồn tại trong hệ thống')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.8 - Thêm chi nhánh thất bại khi Tên chi nhánh chỉ có khoảng trắng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa validate tên chỉ chứa khoảng trắng');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill(' ');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE_CG');
    await getModalInputByLabel(page, 'Địa chỉ').fill('123 Cầu Giấy');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02431234567');
    await getModalInputByLabel(page, 'Email').fill('caugiay@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Tên chi nhánh không được để trống hoặc chỉ chứa khoảng trắng')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.9 - Thêm chi nhánh thất bại khi Mã chi nhánh chỉ có khoảng trắng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa validate mã chỉ chứa khoảng trắng');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Cầu Giấy');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill(' ');
    await getModalInputByLabel(page, 'Địa chỉ').fill('123 Cầu Giấy');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02431234567');
    await getModalInputByLabel(page, 'Email').fill('caugiay@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Mã chi nhánh không được để trống hoặc chỉ chứa khoảng trắng')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.10 - Thêm chi nhánh thất bại khi Mã chi nhánh chứa khoảng trắng hoặc ký tự đặc biệt', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa validate ký tự đặc biệt trong mã chi nhánh');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Cầu Giấy');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE CG@#');
    await getModalInputByLabel(page, 'Địa chỉ').fill('123 Cầu Giấy');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02431234567');
    await getModalInputByLabel(page, 'Email').fill('caugiay@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(
      page.getByText('Mã chi nhánh chỉ được chứa chữ cái, số và dấu gạch dưới, không chứa khoảng trắng hay ký tự đặc biệt')
    ).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.11 - Thêm chi nhánh thất bại khi Số điện thoại sai định dạng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa validate định dạng số điện thoại');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Cầu Giấy');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE_CG');
    await getModalInputByLabel(page, 'Số điện thoại').fill('0243123');
    await getModalInputByLabel(page, 'Email').fill('caugiay@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Số điện thoại không đúng định dạng (phải từ 10 - 11 chữ số)')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.12 - Thêm chi nhánh thất bại khi nhập trùng Số điện thoại đã tồn tại', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: frontend chỉ hiển thị "Thao tác thất bại"');
    await page.route('**/stores', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
    if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: MOCK_STORES }) });
      } else if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Số điện thoại này đã được sử dụng cho chi nhánh khác' }),
        });
      }
    });

    await page.goto('/hr/stores');
    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Cầu Giấy Mới');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE_CG2');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02431234567');
    await getModalInputByLabel(page, 'Email').fill('cgnew@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Số điện thoại này đã được sử dụng cho chi nhánh khác')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.13 - Thêm chi nhánh thất bại khi Email chỉ có khoảng trắng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa validate email chỉ có khoảng trắng');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Cầu Giấy');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE_CG');
    await getModalInputByLabel(page, 'Email').fill(' ');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Email không hợp lệ')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.5.14 - Thêm chi nhánh thành công khi chỉ nhập các trường bắt buộc', async ({ page }) => {
    const stores = [...MOCK_STORES];
    await page.route('**/stores', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
    if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: stores }) });
      } else if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        const created = { id: 's-bd', ...body, isActive: true, createdAt: '2026-11-01T08:00:00Z' };
        stores.push(created);
        await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: created }) });
      }
    });

    await page.goto('/hr/stores');
    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Ba Đình');
    await getModalInputByLabel(page, 'Mã chi nhánh').fill('STORE_BD');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Thêm mới thành công')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    const row = page.locator('tbody tr', { hasText: 'Chi nhánh Ba Đình' });
    await expect(row).toBeVisible();
    await expect(row.locator('td').nth(2)).toHaveText('—');
    await expect(row.locator('td').nth(3)).toHaveText('—');
  });

  test('TC08.5.15 - Hủy thao tác thêm chi nhánh khi nhấn nút Hủy', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: /Thêm chi nhánh/i }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Dở Dang');
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();

    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Chi nhánh Dở Dang' })).toHaveCount(0);
    await expect(page.locator('.stat-card', { hasText: 'Tổng chi nhánh' }).locator('.stat-value')).toHaveText('8');
  });
});
