import { test, expect } from '../../fixtures/hr.fixture';
import { createContractState, mockContractsApi } from '../../helpers/contracts/api';
import { MOCK_CONTRACTS, viDate } from '../../helpers/contracts/data';
import {
  BUG,
  EMPLOYEE_FIELD,
  EXPECT_ERR,
  ROW,
  URL_PATH,
  field,
  filePayload,
  fillForm,
  getModal,
  openCreateModal,
  openEditModal,
  save,
  setupCreate,
  setupEdit,
} from '../../helpers/contracts/page';

test.describe('TC12 - Trang Hợp đồng', () => {
  // ─── TC12.1: Giao diện ───────────────────────────────────────────────────────
  test('TC12.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Hợp đồng', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await expect(page.locator('.page-title')).toHaveText('Hợp đồng lao động');
    await expect(page.locator('.page-subtitle')).toHaveText('Quản lý danh sách hợp đồng và trạng thái hiệu lực');
    await expect(page.getByRole('button', { name: /Thêm hợp đồng/i })).toBeVisible();

    await expect(page.locator('.stat-card')).toHaveCount(4);
    for (const label of ['Tổng hợp đồng', 'Đang hiệu lực', 'Sắp hết hạn', 'Đã thanh lý']) {
      await expect(page.locator('.stat-card', { hasText: label })).toBeVisible();
    }

    const toolbar = page.locator('.toolbar-right');
    for (const pill of ['Tất cả', 'Hiệu lực', 'Hết hạn/Khác']) {
      await expect(toolbar.getByRole('button', { name: pill, exact: true })).toBeVisible();
    }
    await expect(page.getByPlaceholder('Tìm mã HĐ, tên...')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  // ─── TC12.2: Thẻ Tổng hợp đồng ───────────────────────────────────────────────
  test('TC12.2.1 - Hiển thị tổng số lượng hợp đồng trong hệ thống', async ({ page }) => {
    await mockContractsApi(page, createContractState({ stats: { total: 35, active: 28, inactive: 4, deleted: 3 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Tổng hợp đồng' });
    await expect(card.locator('.stat-label')).toHaveText('Tổng hợp đồng');
    await expect(card.locator('.stat-value')).toHaveText('35');
  });

  test('TC12.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng hợp đồng)', async ({ page }) => {
    await mockContractsApi(page, createContractState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Tổng hợp đồng' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC12.3: Thẻ Đang hiệu lực ───────────────────────────────────────────────
  test('TC12.3.1 - Hiển thị số lượng hợp đồng đang có hiệu lực', async ({ page }) => {
    await mockContractsApi(page, createContractState({ stats: { total: 35, active: 28, inactive: 4, deleted: 3 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Đang hiệu lực' });
    await expect(card.locator('.stat-label')).toHaveText('Đang hiệu lực');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--green\)/);
    await expect(card.locator('.stat-value')).toHaveText('28');
  });

  test('TC12.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang hiệu lực)', async ({ page }) => {
    await mockContractsApi(page, createContractState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Đang hiệu lực' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC12.4: Thẻ Sắp hết hạn ─────────────────────────────────────────────────
  test('TC12.4.1 - Hiển thị số lượng hợp đồng sắp hết hạn', async ({ page }) => {
    await mockContractsApi(page, createContractState({ stats: { total: 35, active: 28, inactive: 4, deleted: 3 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Sắp hết hạn' });
    await expect(card.locator('.stat-label')).toHaveText('Sắp hết hạn');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--amber\)/);
    await expect(card.locator('.stat-value')).toHaveText('4');
  });

  test('TC12.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Sắp hết hạn)', async ({ page }) => {
    await mockContractsApi(page, createContractState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Sắp hết hạn' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC12.5: Thẻ Đã thanh lý ─────────────────────────────────────────────────
  test('TC12.5.1 - Hiển thị số lượng hợp đồng đã hết hạn hoặc chấm dứt', async ({ page }) => {
    await mockContractsApi(page, createContractState({ stats: { total: 35, active: 28, inactive: 4, deleted: 3 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Đã thanh lý' });
    await expect(card.locator('.stat-label')).toHaveText('Đã thanh lý');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--red\)/);
    await expect(card.locator('.stat-value')).toHaveText('3');
  });

  test('TC12.5.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đã thanh lý)', async ({ page }) => {
    await mockContractsApi(page, createContractState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Đã thanh lý' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC12.7: Danh sách hợp đồng ──────────────────────────────────────────────
  test('TC12.7.1 - Hiển thị đầy đủ thông tin các cột trong danh sách', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await expect(page.locator('thead th')).toHaveText(['Nhân viên', 'Loại', 'Từ ngày', 'Đến ngày', 'Trạng thái', 'Hành động']);

    const row = page.locator('tbody tr', { hasText: 'Nguyễn Văn An' });
    await expect(row.locator('td').nth(1)).toHaveText('Xác định thời hạn');
    await expect(row.locator('td').nth(2)).toHaveText(viDate('2024-01-01'));
    await expect(row.locator('td').nth(3)).toHaveText(viDate('2024-12-31'));
    await expect(row.locator('td').nth(4)).toHaveText('Hiệu lực');
    await expect(row.getByRole('button', { name: 'Sửa' })).toBeVisible();

    // Hợp đồng không thời hạn: cột "Đến ngày" hiển thị "—"
    await expect(page.locator('tbody tr', { hasText: 'Trần Thị Bích' }).locator('td').nth(3)).toHaveText('—');
  });

  test('TC12.7.2 - Chuyển trang và thay đổi kích thước trang', async ({ page }) => {
    await mockContractsApi(page, createContractState({ totalItems: 35 }));
    await page.goto(URL_PATH);

    await expect(page.locator('.table-pagination-info')).toHaveText('35 hợp đồng');
    await expect(page.getByRole('button', { name: 'Trang 4' })).toBeVisible(); // 35 / 10 = 4 trang

    const nextRequest = page.waitForRequest((r) => /\/contracts\?/.test(r.url()) && r.url().includes('page=1'));
    await page.getByRole('button', { name: 'Trang sau' }).click();
    await nextRequest;
    await expect(page.getByRole('button', { name: 'Trang 2' })).toHaveAttribute('aria-current', 'page');

    const sizeRequest = page.waitForRequest((r) => /\/contracts\?/.test(r.url()) && r.url().includes('size=20'));
    await page.getByLabel('Số bản ghi mỗi trang').selectOption('20');
    await sizeRequest;
    await expect(page.getByLabel('Số bản ghi mỗi trang')).toHaveValue('20');
    await expect(page.getByRole('button', { name: 'Trang 3' })).toHaveCount(0); // 35 / 20 = 2 trang
    await expect(page.getByRole('button', { name: 'Trang 1' })).toHaveAttribute('aria-current', 'page');
  });

  test('TC12.7.3 - Hiển thị trạng thái rỗng khi không có hợp đồng', async ({ page }) => {
    await mockContractsApi(page, createContractState({ rows: [] }));
    await page.goto(URL_PATH);

    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-state svg')).toBeVisible();
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy hợp đồng nào');
  });

  // ─── TC12.8: Tìm kiếm & Lọc hợp đồng ─────────────────────────────────────────
  test('TC12.8.1 - Tìm kiếm hợp đồng theo Tên nhân viên', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await page.getByPlaceholder('Tìm mã HĐ, tên...').fill('Nguyễn Văn');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('Nguyễn Văn An');
  });

  test('TC12.8.2 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await page.getByPlaceholder('Tìm mã HĐ, tên...').fill('HOP_DONG_999');
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy hợp đồng nào');
  });

  test('TC12.8.3 - Lọc danh sách theo pill "Hiệu lực"', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await page.locator('.toolbar-right').getByRole('button', { name: 'Hiệu lực', exact: true }).click();
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('tbody .badge-green')).toHaveCount(2);
    await expect(page.locator('tbody .badge-green').first()).toHaveText('Hiệu lực');
    await expect(page.locator('tbody .badge-red, tbody .badge-amber')).toHaveCount(0);
  });

  test('TC12.8.4 - Lọc danh sách theo pill "Hết hạn/Khác"', async ({ page }) => {
    await mockContractsApi(page);
    await page.goto(URL_PATH);

    await page.locator('.toolbar-right').getByRole('button', { name: 'Hết hạn/Khác', exact: true }).click();
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('tbody .badge-red')).toHaveText('Hết hạn');
    await expect(page.locator('tbody .badge-amber')).toHaveText('Đã chấm dứt');
    await expect(page.locator('tbody .badge-green')).toHaveCount(0);
  });
});
