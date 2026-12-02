import { test, expect, Page } from '@playwright/test';
import * as path from 'path';

const HR_STATE_PATH = path.join(__dirname, '../.auth/hr.json');

const MOCK_STORES = [
  {
    id: 's1',
    name: 'Chi nhánh Hoàn Kiếm',
    code: 'STORE_HK',
    address: '10 Tràng Tiền, Hà Nội',
    phone: '02431112222',
    email: 'hoankiem@company.com',
    isActive: true,
    createdAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 's2',
    name: 'Chi nhánh Đống Đa',
    code: 'STORE_DD',
    address: '20 Xã Đàn, Hà Nội',
    phone: '02432223333',
    email: 'dongda@company.com',
    isActive: true,
    createdAt: '2026-10-02T08:00:00Z',
  },
  {
    id: 's3',
    name: 'Chi nhánh Hai Bà Trưng',
    code: 'STORE_HBT',
    address: '30 Phố Huế, Hà Nội',
    phone: '02433334444',
    email: 'hbt@company.com',
    isActive: true,
    createdAt: '2026-10-03T08:00:00Z',
  },
  {
    id: 's4',
    name: 'Chi nhánh Thanh Xuân',
    code: 'STORE_TX',
    address: '40 Nguyễn Trãi, Hà Nội',
    phone: '02434445555',
    email: 'thanhxuan@company.com',
    isActive: true,
    createdAt: '2026-10-04T08:00:00Z',
  },
  {
    id: 's5',
    name: 'Chi nhánh Tây Hồ',
    code: 'STORE_TH',
    address: '50 Lạc Long Quân, Hà Nội',
    phone: '02435556666',
    email: 'tayho@company.com',
    isActive: true,
    createdAt: '2026-10-05T08:00:00Z',
  },
  {
    id: 's6',
    name: 'Chi nhánh Long Biên',
    code: 'STORE_LB',
    address: '60 Nguyễn Văn Cừ, Hà Nội',
    phone: '02436667777',
    email: 'longbien@company.com',
    isActive: true,
    createdAt: '2026-10-06T08:00:00Z',
  },
  {
    id: 's7',
    name: 'Chi nhánh Quận 1',
    code: 'STORE_Q1',
    address: '70 Lê Lợi, TP.HCM',
    phone: '02837778888',
    email: 'q1@company.com',
    isActive: false,
    createdAt: '2026-10-07T08:00:00Z',
  },
  {
    id: 's8',
    name: 'Chi nhánh Quận 3',
    code: 'STORE_Q3',
    address: '80 Võ Văn Tần, TP.HCM',
    phone: '02838889999',
    email: 'q3@company.com',
    isActive: false,
    createdAt: '2026-10-08T08:00:00Z',
  },
];

async function mockStoresApi(page: Page, stores: any[] | null = MOCK_STORES) {
  await page.route('**/stores', async (route) => {
    if (route.request().resourceType() === 'document') return route.continue();
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: stores }),
      });
    } else {
      await route.continue();
    }
  });
}

function getModal(page: Page) {
  return page.locator('.modal');
}

function getModalInputByLabel(page: Page, labelText: string) {
  return page
    .locator('.modal .field-group', { has: page.locator('.field-label', { hasText: new RegExp(`^${labelText}$`) }) })
    .locator('input, select');
}

test.describe('TC08 - Trang Chi nhánh', () => {
  test.use({ storageState: HR_STATE_PATH });

  // ─── TC08.1: Giao diện ───────────────────────────────────────────────────────
  test('TC08.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Chi nhánh', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await expect(page.locator('.page-title')).toHaveText('Chi nhánh');
    await expect(page.locator('.page-subtitle')).toHaveText('Quản lý danh sách chi nhánh và thông tin liên hệ');
    await expect(page.getByRole('button', { name: /Thêm chi nhánh/i })).toBeVisible();

    await expect(page.locator('.stat-card')).toHaveCount(3);
    await expect(page.locator('.stat-card', { hasText: 'Tổng chi nhánh' })).toBeVisible();
    await expect(page.locator('.stat-card', { hasText: 'Đang hoạt động' })).toBeVisible();
    await expect(page.locator('.stat-card', { hasText: 'Ngưng hoạt động' })).toBeVisible();

    await expect(page.getByRole('button', { name: 'Tất cả' })).toBeVisible();
    await expect(page.getByPlaceholder('Tìm tên, mã, địa chỉ...')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  // ─── TC08.2: Thẻ Tổng chi nhánh ──────────────────────────────────────────────
  test('TC08.2.1 - Hiển thị tổng số lượng chi nhánh trong toàn hệ thống', async ({ page }) => {
    await mockStoresApi(page, MOCK_STORES);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Tổng chi nhánh' });
    await expect(card).toBeVisible();
    await expect(card.locator('.stat-value')).toHaveText('8');
  });

  test('TC08.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng chi nhánh)', async ({ page }) => {
    await mockStoresApi(page, null);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Tổng chi nhánh' });
    await expect(card.locator('.stat-value')).toHaveText(/^(0|—)$/);
  });

  // ─── TC08.3: Thẻ Đang hoạt động ──────────────────────────────────────────────
  test('TC08.3.1 - Hiển thị số lượng chi nhánh đang hoạt động', async ({ page }) => {
    await mockStoresApi(page, MOCK_STORES);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Đang hoạt động' });
    await expect(card).toBeVisible();
    await expect(card.locator('.stat-value')).toHaveText('6');
  });

  test('TC08.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang hoạt động)', async ({ page }) => {
    await mockStoresApi(page, null);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Đang hoạt động' });
    await expect(card.locator('.stat-value')).toHaveText(/^(0|—)$/);
  });

  // ─── TC08.4: Thẻ Ngưng hoạt động ─────────────────────────────────────────────
  test('TC08.4.1 - Hiển thị số lượng chi nhánh tạm dừng hoạt động', async ({ page }) => {
    await mockStoresApi(page, MOCK_STORES);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Ngưng hoạt động' });
    await expect(card).toBeVisible();
    await expect(card.locator('.stat-value')).toHaveText('2');
  });

  test('TC08.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Ngưng hoạt động)', async ({ page }) => {
    await mockStoresApi(page, null);
    await page.goto('/hr/stores');

    const card = page.locator('.stat-card', { hasText: 'Ngưng hoạt động' });
    await expect(card.locator('.stat-value')).toHaveText(/^(0|—)$/);
  });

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

  // ─── TC08.6: Danh sách chi nhánh ─────────────────────────────────────────────
  test('TC08.6.1 - Hiển thị đầy đủ thông tin các cột trong danh sách', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    const headers = page.locator('thead th');
    await expect(headers).toHaveText(['Tên chi nhánh', 'Mã', 'Địa chỉ', 'Liên hệ', 'Trạng thái', 'Ngày tạo', 'Hành động']);

    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow).toContainText('Chi nhánh Hoàn Kiếm');
    await expect(firstRow).toContainText('STORE_HK');
    await expect(firstRow).toContainText('02431112222 • hoankiem@company.com');
    await expect(firstRow.getByRole('button', { name: 'Sửa' })).toBeVisible();
    await expect(firstRow.getByRole('button', { name: 'Xóa' })).toBeVisible();
  });

  test('TC08.6.2 - Hiển thị trạng thái rỗng khi không có chi nhánh', async ({ page }) => {
    await mockStoresApi(page, []);
    await page.goto('/hr/stores');

    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy chi nhánh nào');
  });

  // ─── TC08.7: Tìm kiếm & Lọc chi nhánh ────────────────────────────────────────
  test('TC08.7.1 - Tìm kiếm chi nhánh theo tên, mã hoặc địa chỉ', async ({ page }) => {
    await mockStoresApi(page);
    await page.route('**/stores/search?*', async (route) => {
      const hanoiStores = MOCK_STORES.filter((s) => s.address.includes('Hà Nội'));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: hanoiStores }),
      });
    });

    await page.goto('/hr/stores');
    await page.getByPlaceholder('Tìm tên, mã, địa chỉ...').fill('Hà Nội');

    await expect(page.locator('tbody tr')).toHaveCount(6);
    await expect(page.locator('tbody')).not.toContainText('TP.HCM');
  });

  test('TC08.7.2 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockStoresApi(page);
    await page.route('**/stores/search?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    });

    await page.goto('/hr/stores');
    await page.getByPlaceholder('Tìm tên, mã, địa chỉ...').fill('STORE_UNKNOWN_99');

    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy chi nhánh nào');
  });

  test('TC08.7.3 - Lọc danh sách theo pill Đang hoạt động', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: 'Đang hoạt động' }).click();

    await expect(page.locator('tbody tr')).toHaveCount(6);
    await expect(page.locator('tbody .badge-amber')).toHaveCount(0);
    await expect(page.locator('tbody .badge-green')).toHaveCount(6);
  });

  test('TC08.7.4 - Lọc danh sách theo pill Ngưng hoạt động', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.getByRole('button', { name: 'Ngưng hoạt động' }).click();

    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('tbody .badge-green')).toHaveCount(0);
    await expect(page.locator('tbody .badge-amber')).toHaveCount(2);
  });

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

  // ─── TC08.9: Xoá chi nhánh ───────────────────────────────────────────────────
  test('TC08.9.1 - Hiển thị modal xác nhận khi nhấn nút Xóa chi nhánh', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' }).getByRole('button', { name: 'Xóa' }).click();

    const modal = getModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Xác nhận xóa');
    await expect(modal).toContainText('Bạn có chắc muốn xóa chi nhánh Chi nhánh Hoàn Kiếm?');
    await expect(modal.getByRole('button', { name: 'Hủy' })).toBeVisible();
    await expect(modal.getByRole('button', { name: 'Xóa' })).toBeVisible();
  });

  test('TC08.9.2 - Hủy thao tác xóa chi nhánh', async ({ page }) => {
    await mockStoresApi(page);
    await page.goto('/hr/stores');

    await page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' }).getByRole('button', { name: 'Xóa' }).click();
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();

    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' })).toBeVisible();
  });

  test('TC08.9.3 - Xác nhận xóa chi nhánh thành công', async ({ page }) => {
    let stores = MOCK_STORES.map((s) => ({ ...s }));
    await page.route('**/stores', async (route) => {
      if (route.request().resourceType() === 'document') return route.continue();
    if (route.request().resourceType() === 'document') return route.continue();
      if (route.request().method() === 'GET') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: stores }) });
      }
    });
    await page.route('**/stores/s1', async (route) => {
      if (route.request().method() === 'DELETE') {
        stores = stores.filter((s) => s.id !== 's1');
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
      }
    });

    await page.goto('/hr/stores');
    await page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' }).getByRole('button', { name: 'Xóa' }).click();
    await getModal(page).getByRole('button', { name: 'Xóa' }).click();

    await expect(page.getByText('Đã xóa chi nhánh')).toBeVisible();
    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Chi nhánh Hoàn Kiếm' })).toHaveCount(0);
    await expect(page.locator('.stat-card', { hasText: 'Tổng chi nhánh' }).locator('.stat-value')).toHaveText('7');
  });
});

