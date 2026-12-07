import { test, expect } from '../fixtures/hr.fixture';
import type { Page } from '@playwright/test';

interface MockHrDashboardOptions {
  empStats?: { total?: number; active?: number; inactive?: number; deleted?: number } | null;
  attStats?: { total?: number; active?: number; inactive?: number; deleted?: number } | null;
  leaveStats?: { total?: number; active?: number; inactive?: number; deleted?: number } | null;
}

const DEFAULT_EMP_STATS = { total: 50, active: 45, inactive: 5, deleted: 0 };
const DEFAULT_ATT_STATS = { total: 43, active: 40, inactive: 3, deleted: 0 };
const DEFAULT_LEAVE_STATS = { total: 12, active: 5, inactive: 7, deleted: 0 };

async function mockHrDashboardApi(page: Page, options: MockHrDashboardOptions = {}) {
  const empData = options.empStats === undefined ? DEFAULT_EMP_STATS : options.empStats;
  const attData = options.attStats === undefined ? DEFAULT_ATT_STATS : options.attStats;
  const leaveData = options.leaveStats === undefined ? DEFAULT_LEAVE_STATS : options.leaveStats;

  await page.route('**/api/v1/employees/stats**', async (route) => {
    if (route.request().resourceType() === 'document') return route.continue();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: empData }),
    });
  });

  await page.route('**/api/v1/attendances/stats**', async (route) => {
    if (route.request().resourceType() === 'document') return route.continue();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: attData }),
    });
  });

  await page.route('**/api/v1/leave-requests/stats**', async (route) => {
    if (route.request().resourceType() === 'document') return route.continue();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: leaveData }),
    });
  });
}

function getStatCard(page: Page, label: string) {
  return page.locator('.stat-card').filter({
    has: page.locator('.stat-label', { hasText: new RegExp(`^${label}$`) }),
  });
}

function getQuickLinkCard(page: Page, label: string) {
  return page.locator('.table-card a').filter({
    has: page.locator('p', { hasText: new RegExp(`^${label}$`) }),
  });
}

test.describe('TC06 - Trang HR Dashboard', () => {
  // ─── TC06.1: Giao diện ───────────────────────────────────────────────────────
  test('TC06.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang HR Dashboard', async ({
    page,
  }) => {
    await mockHrDashboardApi(page);
    await page.goto('/hr/dashboard');

    await expect(page.locator('h1.page-title')).toBeVisible();
    await expect(page.locator('p.page-subtitle')).toBeVisible();

    // 4 thẻ thống kê nhân sự
    const statCards = page.locator('.stat-grid .stat-card');
    await expect(statCards).toHaveCount(4);
    await expect(getStatCard(page, 'Nhân viên đang làm')).toBeVisible();
    await expect(getStatCard(page, 'Chấm công hôm nay')).toBeVisible();
    await expect(getStatCard(page, 'Đơn nghỉ phép chờ')).toBeVisible();
    await expect(getStatCard(page, 'Đi muộn hôm nay')).toBeVisible();

    // Khối Gợi ý nhanh
    await expect(page.locator('.table-card .table-title')).toHaveText('Gợi ý nhanh');
    await expect(page.locator('.table-card a')).toHaveCount(5);

    // Kiểm tra bố cục không bị tràn ngang hay vỡ giao diện
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('TC06.1.2 - Kiểm tra hiển thị tiêu đề và lời chào cá nhân hóa cho HR', async ({ page }) => {
    await mockHrDashboardApi(page);
    await page.goto('/hr/dashboard');

    await expect(page.locator('h1.page-title')).toHaveText('Dashboard HR');
    await expect(page.locator('p.page-subtitle')).toHaveText(
      'Xin chào, hr1 — tổng quan công việc hôm nay.'
    );
  });

  // ─── TC06.2: Thẻ Nhân viên đang làm ──────────────────────────────────────────
  test('TC06.2.1 - Hiển thị số lượng nhân viên đang làm việc khi có dữ liệu', async ({ page }) => {
    await mockHrDashboardApi(page, { empStats: { active: 45 } });
    await page.goto('/hr/dashboard');

    const card = getStatCard(page, 'Nhân viên đang làm');
    const iconBox = card.locator(':scope > div').first().locator(':scope > div').first();
    const changeBadge = card.locator(':scope > div').first().locator('span');

    await expect(iconBox).toHaveAttribute('style', /var\(--accent-light\)/);
    await expect(iconBox.locator('svg')).toBeVisible();
    await expect(card.locator('.stat-label')).toHaveText('Nhân viên đang làm');
    await expect(card.locator('.stat-value')).toHaveText('45');
    await expect(changeBadge).toContainText('+0%');
    await expect(changeBadge).toHaveAttribute('style', /var\(--green\)/);
    await expect(changeBadge.locator('svg')).toBeVisible();
  });

  test('TC06.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Nhân viên đang làm)', async ({
    page,
  }) => {
    await mockHrDashboardApi(page, { empStats: null });
    await page.goto('/hr/dashboard');

    await expect(getStatCard(page, 'Nhân viên đang làm').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC06.3: Thẻ Chấm công hôm nay ───────────────────────────────────────────
  test('TC06.3.1 - Hiển thị số lượng nhân viên có mặt hôm nay', async ({ page }) => {
    await mockHrDashboardApi(page, { attStats: { active: 40, inactive: 3 } });
    await page.goto('/hr/dashboard');

    const card = getStatCard(page, 'Chấm công hôm nay');
    const iconBox = card.locator(':scope > div').first().locator(':scope > div').first();
    const changeBadge = card.locator(':scope > div').first().locator('span');

    await expect(iconBox).toHaveAttribute('style', /var\(--green\)/);
    await expect(iconBox.locator('svg')).toBeVisible();
    await expect(card.locator('.stat-label')).toHaveText('Chấm công hôm nay');
    await expect(card.locator('.stat-value')).toHaveText('40');
    await expect(changeBadge).toContainText('+0%');
    await expect(changeBadge).toHaveAttribute('style', /var\(--green\)/);
  });

  test('TC06.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Chấm công hôm nay)', async ({
    page,
  }) => {
    await mockHrDashboardApi(page, { attStats: null });
    await page.goto('/hr/dashboard');

    await expect(getStatCard(page, 'Chấm công hôm nay').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC06.4: Thẻ Đơn phép đang chờ ───────────────────────────────────────────
  test('TC06.4.1 - Hiển thị số lượng đơn xin nghỉ phép đang chờ duyệt', async ({ page }) => {
    await mockHrDashboardApi(page, { leaveStats: { active: 5 } });
    await page.goto('/hr/dashboard');

    const card = getStatCard(page, 'Đơn nghỉ phép chờ');
    const iconBox = card.locator(':scope > div').first().locator(':scope > div').first();
    const changeBadge = card.locator(':scope > div').first().locator('span');

    await expect(iconBox).toHaveAttribute('style', /var\(--amber\)/);
    await expect(iconBox.locator('svg')).toBeVisible();
    await expect(card.locator('.stat-label')).toHaveText('Đơn nghỉ phép chờ');
    await expect(card.locator('.stat-value')).toHaveText('5');
    await expect(changeBadge).toContainText('+0%');
  });

  test('TC06.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đơn nghỉ phép chờ)', async ({
    page,
  }) => {
    await mockHrDashboardApi(page, { leaveStats: null });
    await page.goto('/hr/dashboard');

    await expect(getStatCard(page, 'Đơn nghỉ phép chờ').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC06.5: Thẻ Đi muộn hôm nay ─────────────────────────────────────────────
  test('TC06.5.1 - Hiển thị số lượng nhân viên đi muộn trong ngày', async ({ page }) => {
    await mockHrDashboardApi(page, { attStats: { active: 40, inactive: 3 } });
    await page.goto('/hr/dashboard');

    const card = getStatCard(page, 'Đi muộn hôm nay');
    const iconBox = card.locator(':scope > div').first().locator(':scope > div').first();
    const changeBadge = card.locator(':scope > div').first().locator('span');

    await expect(iconBox).toHaveAttribute('style', /var\(--red\)/);
    await expect(iconBox.locator('svg')).toBeVisible();
    await expect(card.locator('.stat-label')).toHaveText('Đi muộn hôm nay');
    await expect(card.locator('.stat-value')).toHaveText('3');
    await expect(changeBadge).toContainText('+0%');
  });

  test('TC06.5.2 - Hiển thị giá trị mặc định khi không có dữ liệu (Đi muộn hôm nay)', async ({
    page,
  }) => {
    await mockHrDashboardApi(page, { attStats: null });
    await page.goto('/hr/dashboard');

    await expect(getStatCard(page, 'Đi muộn hôm nay').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC06.6: Khối Gợi ý nhanh (Điều hướng lối tắt) ───────────────────────────
  test('TC06.6.1 - Hiển thị đầy đủ 5 thẻ gợi ý nhanh trên giao diện', async ({ page }) => {
    await mockHrDashboardApi(page);
    await page.goto('/hr/dashboard');

    const expectedQuickLinks = [
      { label: 'Nhân viên', sub: 'Danh sách & hồ sơ', href: '/hr/employees' },
      { label: 'Chấm công', sub: 'Theo dõi hôm nay', href: '/hr/attendances' },
      { label: 'Nghỉ phép', sub: 'Duyệt yêu cầu', href: '/hr/leave-requests' },
      { label: 'Ca làm', sub: 'Quản lý lịch', href: '/hr/work-shifts' },
      { label: 'Bảng lương', sub: 'Tính lương theo tháng', href: '/hr/payrolls' },
    ];

    await expect(page.locator('.table-card a')).toHaveCount(5);

    for (const item of expectedQuickLinks) {
      const card = getQuickLinkCard(page, item.label);
      await expect(card).toBeVisible();
      await expect(card).toHaveAttribute('href', item.href);
      await expect(card.locator('p').nth(0)).toHaveText(item.label);
      await expect(card.locator('p').nth(1)).toHaveText(item.sub);
    }
  });

  test('TC06.6.2 - Điều hướng tới phân hệ Quản lý Nhân viên', async ({ page }) => {
    await mockHrDashboardApi(page);
    await page.goto('/hr/dashboard');

    await getQuickLinkCard(page, 'Nhân viên').click();
    await expect(page).toHaveURL(/\/hr\/employees/);
    await expect(page.locator('.page-title')).toHaveText('Nhân viên');
    await expect(page.locator('.page-subtitle')).toHaveText('Quản lý danh sách nhân viên và hồ sơ');
  });

  test('TC06.6.3 - Điều hướng tới phân hệ Quản lý Chấm công', async ({ page }) => {
    await mockHrDashboardApi(page);
    await page.goto('/hr/dashboard');

    await getQuickLinkCard(page, 'Chấm công').click();
    await expect(page).toHaveURL(/\/hr\/attendances/);
    await expect(page.locator('.page-title')).toHaveText('Bảng chấm công');
    await expect(page.locator('.page-subtitle')).toHaveText(
      'Theo dõi chi tiết giờ vào/ra theo từng cơ sở.'
    );
  });

  test('TC06.6.4 - Điều hướng tới phân hệ Quản lý Nghỉ phép', async ({ page }) => {
    await mockHrDashboardApi(page);
    await page.goto('/hr/dashboard');

    await getQuickLinkCard(page, 'Nghỉ phép').click();
    await expect(page).toHaveURL(/\/hr\/leave-requests/);
    await expect(page.locator('.page-title')).toHaveText('Đơn nghỉ phép');
    await expect(page.locator('.page-subtitle')).toHaveText(
      'Duyệt đơn chờ xử lý và theo dõi lịch sử nghỉ phép'
    );
  });

  test('TC06.6.5 - Điều hướng tới phân hệ Quản lý Ca làm', async ({ page }) => {
    await mockHrDashboardApi(page);
    await page.goto('/hr/dashboard');

    await getQuickLinkCard(page, 'Ca làm').click();
    await expect(page).toHaveURL(/\/hr\/work-shifts/);
    await expect(page.locator('.page-title')).toHaveText('Ca làm việc');
    await expect(page.locator('.page-subtitle')).toHaveText(
      'Cấu hình danh sách ca làm và giờ hành chính'
    );
  });

  test('TC06.6.6 - Điều hướng tới phân hệ Quản lý Bảng lương', async ({ page }) => {
    await mockHrDashboardApi(page);
    await page.goto('/hr/dashboard');

    await getQuickLinkCard(page, 'Bảng lương').click();
    await expect(page).toHaveURL(/\/hr\/payrolls/);
    await expect(page.locator('.page-title')).toHaveText('Bảng lương');
    await expect(page.locator('.page-subtitle')).toHaveText('Tính lương theo chấm công và hợp đồng');
  });

  test('TC06.6.7 - Hiệu ứng rê chuột (Hover) trên các thẻ gợi ý nhanh', async ({ page }) => {
    await mockHrDashboardApi(page);
    await page.goto('/hr/dashboard');

    const labels = ['Nhân viên', 'Chấm công', 'Nghỉ phép', 'Ca làm', 'Bảng lương'];

    for (const label of labels) {
      const card = getQuickLinkCard(page, label);
      await card.hover();

      const hoverState = (await card.evaluate((el: HTMLElement) => ({
        inlineBorderColor: el.style.borderColor,
        inlineBackground: el.style.background,
        cursor: window.getComputedStyle(el).cursor,
      }))) as {
        inlineBorderColor: string;
        inlineBackground: string;
        cursor: string;
      };

      expect(hoverState.inlineBorderColor).toContain('var(--border-accent)');
      expect(hoverState.inlineBackground).toContain('var(--bg-card-hover)');
      expect(hoverState.cursor).toBe('pointer');
    }
  });
});

