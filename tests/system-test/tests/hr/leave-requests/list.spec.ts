import { test, expect } from '../../fixtures/hr.fixture';
import { createLeaveState, mockLeaveRequestsApi } from '../../helpers/leave-requests/api';
import { MOCK_LEAVES, viDate } from '../../helpers/leave-requests/data';

const URL_PATH = '/hr/leave-requests';

test.describe('TC11 - Trang Nghỉ phép', () => {
  // ─── TC11.1: Giao diện ───────────────────────────────────────────────────────
  test('TC11.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Đơn nghỉ phép', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    await expect(page.locator('.page-title')).toHaveText('Đơn nghỉ phép');
    await expect(page.locator('.page-subtitle')).toHaveText('Duyệt đơn chờ xử lý và theo dõi lịch sử nghỉ phép');

    await expect(page.locator('.stat-card')).toHaveCount(4);

    const toolbar = page.locator('.toolbar-right');
    for (const pill of ['Tất cả', 'Chờ duyệt', 'Đã duyệt', 'Từ chối']) {
      await expect(toolbar.getByRole('button', { name: pill, exact: true })).toBeVisible();
    }
    await expect(page.getByPlaceholder('Tìm tên, lý do...')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  // ─── TC11.2: Thẻ Tổng đơn nghỉ ───────────────────────────────────────────────
  test('TC11.2.1 - Hiển thị tổng số lượng đơn nghỉ phép trong hệ thống', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ stats: { total: 20, active: 5, inactive: 14, deleted: 1 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Tổng đơn nghỉ' });
    await expect(card.locator('.stat-label')).toHaveText('Tổng đơn nghỉ');
    await expect(card.locator('.stat-value')).toHaveText('20');
  });

  test('TC11.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng đơn nghỉ)', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Tổng đơn nghỉ' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC11.3: Thẻ Đang chờ duyệt ──────────────────────────────────────────────
  test('TC11.3.1 - Hiển thị số lượng đơn nghỉ phép đang chờ xử lý', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ stats: { total: 20, active: 5, inactive: 14, deleted: 1 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Đang chờ duyệt' });
    await expect(card.locator('.stat-label')).toHaveText('Đang chờ duyệt');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--amber\)/);
    await expect(card.locator('.stat-value')).toHaveText('5');
  });

  test('TC11.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang chờ duyệt)', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Đang chờ duyệt' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC11.4: Thẻ Đã xử lý ────────────────────────────────────────────────────
  test('TC11.4.1 - Hiển thị số lượng đơn đã được phê duyệt hoặc từ chối', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ stats: { total: 20, active: 5, inactive: 14, deleted: 1 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Đã xử lý' });
    await expect(card.locator('.stat-label')).toHaveText('Đã xử lý');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--green\)/);
    await expect(card.locator('.stat-value')).toHaveText('14');
  });

  test('TC11.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đã xử lý)', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Đã xử lý' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC11.5: Thẻ Đã xóa ──────────────────────────────────────────────────────
  test('TC11.5.1 - Hiển thị số lượng đơn nghỉ phép đã bị hủy / xóa', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ stats: { total: 20, active: 5, inactive: 14, deleted: 1 } }));
    await page.goto(URL_PATH);

    const card = page.locator('.stat-card', { hasText: 'Đã xóa' });
    await expect(card.locator('.stat-label')).toHaveText('Đã xóa');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--red\)/);
    await expect(card.locator('.stat-value')).toHaveText('1');
  });

  test('TC11.5.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đã xóa)', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ rows: [], stats: null }));
    await page.goto(URL_PATH);

    await expect(page.locator('.stat-card', { hasText: 'Đã xóa' }).locator('.stat-value')).toHaveText('—');
  });

  // ─── TC11.6: Danh sách nghỉ phép ─────────────────────────────────────────────
  test('TC11.6.1 - Hiển thị đầy đủ thông tin các cột trong danh sách', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    await expect(page.locator('thead th')).toHaveText([
      'Nhân viên',
      'Loại nghỉ',
      'Từ ngày',
      'Đến ngày',
      'Lý do',
      'Trạng thái',
      'Hành động',
    ]);

    const row = page.locator('tbody tr', { hasText: 'Nguyễn Thị Mai' });
    await expect(row.locator('td').nth(1).locator('.badge-blue')).toHaveText('Nghỉ phép năm');
    await expect(row.locator('td').nth(2)).toHaveText(viDate('2026-12-10'));
    await expect(row.locator('td').nth(3)).toHaveText(viDate('2026-12-12'));
    await expect(row.locator('td').nth(4)).toHaveText('Việc gia đình');
    await expect(row.locator('td').nth(5)).toHaveText('Chờ duyệt');
  });

  test('TC11.6.2 - Chuyển trang và thay đổi kích thước trang', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ totalItems: 25 }));
    await page.goto(URL_PATH);

    await expect(page.locator('.table-pagination-info')).toHaveText('25 đơn');
    await expect(page.getByRole('button', { name: 'Trang 3' })).toBeVisible(); // 25 đơn / 10 = 3 trang

    const nextRequest = page.waitForRequest((r) => /leave-requests\?/.test(r.url()) && r.url().includes('page=1'));
    await page.getByRole('button', { name: 'Trang sau' }).click();
    await nextRequest;
    await expect(page.getByRole('button', { name: 'Trang 2' })).toHaveAttribute('aria-current', 'page');

    const sizeRequest = page.waitForRequest((r) => /leave-requests\?/.test(r.url()) && r.url().includes('size=20'));
    await page.getByLabel('Số bản ghi mỗi trang').selectOption('20');
    await sizeRequest;
    await expect(page.getByLabel('Số bản ghi mỗi trang')).toHaveValue('20');
    await expect(page.getByRole('button', { name: 'Trang 3' })).toHaveCount(0); // 25 / 20 = 2 trang
    await expect(page.getByRole('button', { name: 'Trang 1' })).toHaveAttribute('aria-current', 'page');
  });

  test('TC11.6.3 - Hiển thị trạng thái rỗng khi không có đơn nghỉ phép', async ({ page }) => {
    await mockLeaveRequestsApi(page, createLeaveState({ rows: [] }));
    await page.goto(URL_PATH);

    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-state svg')).toBeVisible();
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy đơn nào');
  });

  // ─── TC11.7: Tìm kiếm & Lọc đơn nghỉ phép ────────────────────────────────────
  test('TC11.7.1 - Tìm kiếm đơn theo tên nhân viên', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    await page.getByPlaceholder('Tìm tên, lý do...').fill('Mai');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('Nguyễn Thị Mai');
  });

  test('TC11.7.2 - Tìm kiếm đơn theo Lý do nghỉ phép', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    await page.getByPlaceholder('Tìm tên, lý do...').fill('việc gia đình');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('Việc gia đình');
  });

  test('TC11.7.3 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    await page.getByPlaceholder('Tìm tên, lý do...').fill('LY_DO_KHONG_CO');
    await expect(page.locator('.empty-text')).toHaveText('Không tìm thấy đơn nào');
  });

  test('TC11.7.4 - Lọc danh sách theo pill "Chờ duyệt"', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    const req = page.waitForRequest((r) => /leave-requests\?/.test(r.url()) && r.url().includes('status=PENDING'));
    await page.locator('.toolbar-right').getByRole('button', { name: 'Chờ duyệt', exact: true }).click();
    await req;

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(page.locator('tbody .badge-amber')).toHaveCount(2);
    await expect(page.locator('tbody .badge-amber').first()).toHaveText('Chờ duyệt');
    for (const row of await rows.all()) {
      await expect(row.getByRole('button', { name: 'Duyệt' })).toBeVisible();
      await expect(row.getByRole('button', { name: 'Từ chối' })).toBeVisible();
    }
  });

  test('TC11.7.5 - Lọc danh sách theo pill "Đã duyệt"', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    const req = page.waitForRequest((r) => /leave-requests\?/.test(r.url()) && r.url().includes('status=APPROVED'));
    await page.locator('.toolbar-right').getByRole('button', { name: 'Đã duyệt', exact: true }).click();
    await req;

    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody .badge-green')).toHaveText('Đã duyệt');
    await expect(page.locator('tbody button')).toHaveCount(0); // cột Hành động không có nút
  });

  test('TC11.7.6 - Lọc danh sách theo pill "Từ chối"', async ({ page }) => {
    await mockLeaveRequestsApi(page);
    await page.goto(URL_PATH);

    const req = page.waitForRequest((r) => /leave-requests\?/.test(r.url()) && r.url().includes('status=REJECTED'));
    await page.locator('.toolbar-right').getByRole('button', { name: 'Từ chối', exact: true }).click();
    await req;

    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody .badge-red')).toHaveText('Từ chối / Hủy');
  });
});
