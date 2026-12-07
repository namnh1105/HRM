import { test, expect } from '../../fixtures/hr.fixture';
import { mockStoresApi } from '../../helpers/stores/api';
import { MOCK_STORES } from '../../helpers/stores/data';
import { getModal, getModalInputByLabel } from '../../helpers/stores/page';

test.describe('TC08 - Trang Chi nhánh', () => {
  // ─── TC08.8: Sửa chi nhánh ───────────────────────────────────────────────────
  test('TC08.8.1 - Mở modal Sửa và kiểm tra ô Mã chi nhánh bị khóa', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    const row = page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' });
    await row.getByRole('button', { name: 'Sửa' }).click();

    const modal = getModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Sửa chi nhánh');
    await expect(getModalInputByLabel(page, 'Tên chi nhánh')).toHaveValue('Chi nhánh Hoàn Kiếm');
    await expect(getModalInputByLabel(page, 'Mã chi nhánh')).toBeDisabled();
  });

  test('TC08.8.2 - Cập nhật thông tin chi nhánh thành công', async ({ page }) => {
    const stores = MOCK_STORES.map((s) => ({ ...s }));
    await mockStoresApi(page, stores);
    await page.route('**/stores/s1', async (route) => {
      if (route.request().method() === 'PUT') {
        const body = route.request().postDataJSON();
        Object.assign(stores[0], body);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: stores[0] }),
        });
      }
    });

    await page.goto('/hr/stores');
    await page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' }).getByRole('button', { name: 'Sửa' }).click();

    await getModalInputByLabel(page, 'Địa chỉ').fill('Số 456 Hoàng Quốc Việt, Cầu Giấy');
    await getModalInputByLabel(page, 'Số điện thoại').fill('02439998888');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    const updatedRow = page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' });
    await expect(updatedRow).toContainText('Số 456 Hoàng Quốc Việt, Cầu Giấy');
    await expect(updatedRow).toContainText('02439998888');
  });

  test('TC08.8.3 - Chuyển đổi trạng thái hoạt động của chi nhánh', async ({ page }) => {
    const stores = MOCK_STORES.map((s) => ({ ...s }));
    await mockStoresApi(page, stores);
    await page.route('**/stores/s1', async (route) => {
      if (route.request().method() === 'PUT') {
        const body = route.request().postDataJSON();
        Object.assign(stores[0], body);
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: stores[0] }),
        });
      }
    });

    await page.goto('/hr/stores');
    await page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' }).getByRole('button', { name: 'Sửa' }).click();

    await getModalInputByLabel(page, 'Trạng thái').selectOption('false');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    const row = page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' });
    await expect(row.locator('.badge-amber')).toHaveText('Ngưng hoạt động');
    await expect(page.locator('.stat-card', { hasText: 'Ngưng hoạt động' }).locator('.stat-value')).toHaveText('3');
    await expect(page.locator('.stat-card', { hasText: 'Đang hoạt động' }).locator('.stat-value')).toHaveText('5');
  });

  test('TC08.8.4 - Cập nhật thất bại khi xóa trống Tên chi nhánh', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa hiển thị thông báo "Vui lòng điền tên chi nhánh"');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.locator('tbody tr').first().getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Vui lòng điền tên chi nhánh')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.8.5 - Cập nhật thất bại khi sửa Tên chi nhánh chỉ có khoảng trắng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa validate tên chỉ chứa khoảng trắng');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.locator('tbody tr').first().getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill(' ');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Tên chi nhánh không được để trống hoặc chỉ chứa khoảng trắng')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.8.6 - Cập nhật thất bại khi sửa Email sai định dạng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa validate email sai định dạng');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.locator('tbody tr').first().getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Email').fill('caugiay_update');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Vui lòng nhập địa chỉ email đúng định dạng')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.8.7 - Cập nhật thất bại khi sửa Email trùng với chi nhánh khác', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: frontend chỉ hiển thị "Thao tác thất bại"');
    await mockStoresApi(page);
    await page.route('**/stores/s1', async (route) => {
      if (route.request().method() === 'PUT') {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Chi nhánh có email này đã tồn tại trong hệ thống' }),
        });
      }
    });

    await page.goto('/hr/stores');
    await page.locator('tbody tr').first().getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Email').fill('badinh@company.com');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Chi nhánh có email này đã tồn tại trong hệ thống')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.8.8 - Cập nhật thất bại khi sửa Số điện thoại sai định dạng', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: chưa validate số điện thoại sai định dạng');
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.locator('tbody tr').first().getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Số điện thoại').fill('024abc123');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Số điện thoại không đúng định dạng (phải từ 10 - 11 chữ số)')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.8.9 - Cập nhật thất bại khi sửa SĐT trùng với chi nhánh khác', async ({ page }) => {
    test.fail(true, 'Bug đã ghi nhận trong TC08.csv: frontend chỉ hiển thị "Thao tác thất bại"');
    await mockStoresApi(page);
    await page.route('**/stores/s1', async (route) => {
      if (route.request().method() === 'PUT') {
        await route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Số điện thoại này đã được sử dụng cho chi nhánh khác' }),
        });
      }
    });

    await page.goto('/hr/stores');
    await page.locator('tbody tr').first().getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Số điện thoại').fill('02438887777');
    await getModal(page).getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Số điện thoại này đã được sử dụng cho chi nhánh khác')).toBeVisible({ timeout: 2000 });
  });

  test('TC08.8.10 - Hủy thao tác sửa chi nhánh khi nhấn nút Hủy', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' }).getByRole('button', { name: 'Sửa' }).click();
    await getModalInputByLabel(page, 'Tên chi nhánh').fill('Chi nhánh Thay Đổi Dở Dang');
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();

    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' })).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: 'Chi nhánh Thay Đổi Dở Dang' })).toHaveCount(0);
  });
});
