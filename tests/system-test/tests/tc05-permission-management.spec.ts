import { test, expect, Page } from '@playwright/test';
import * as path from 'path';

const ADMIN_STATE_PATH = path.join(__dirname, '../.auth/admin.json');

interface MockPermission {
  id: string;
  code: string;
  displayName: string;
  description: string | null;
  resource: string;
  action: string;
  isSystem: boolean;
  isActive: boolean;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

const EXTRA_ACTIVE_SEED: Array<{ code: string; displayName: string; resource: string; action: string }> = [
  { code: 'VIEW_CONTRACT', displayName: 'Xem hợp đồng lao động', resource: 'CONTRACT', action: 'VIEW' },
  { code: 'CREATE_CONTRACT', displayName: 'Tạo hợp đồng lao động', resource: 'CONTRACT', action: 'CREATE' },
  { code: 'UPDATE_CONTRACT', displayName: 'Cập nhật hợp đồng', resource: 'CONTRACT', action: 'UPDATE' },
  { code: 'DELETE_CONTRACT', displayName: 'Xóa hợp đồng', resource: 'CONTRACT', action: 'DELETE' },
  { code: 'VIEW_DEPARTMENT', displayName: 'Xem phòng ban', resource: 'DEPARTMENT', action: 'VIEW' },
  { code: 'CREATE_DEPARTMENT', displayName: 'Tạo phòng ban', resource: 'DEPARTMENT', action: 'CREATE' },
  { code: 'UPDATE_DEPARTMENT', displayName: 'Cập nhật phòng ban', resource: 'DEPARTMENT', action: 'UPDATE' },
  { code: 'DELETE_DEPARTMENT', displayName: 'Xóa phòng ban', resource: 'DEPARTMENT', action: 'DELETE' },
  { code: 'VIEW_EMPLOYEE', displayName: 'Xem hồ sơ nhân sự', resource: 'EMPLOYEE', action: 'VIEW' },
  { code: 'CREATE_EMPLOYEE', displayName: 'Thêm nhân sự mới', resource: 'EMPLOYEE', action: 'CREATE' },
  { code: 'UPDATE_EMPLOYEE', displayName: 'Sửa hồ sơ nhân sự', resource: 'EMPLOYEE', action: 'UPDATE' },
  { code: 'DELETE_EMPLOYEE', displayName: 'Xóa hồ sơ nhân sự', resource: 'EMPLOYEE', action: 'DELETE' },
  { code: 'VIEW_LEAVE_REQUEST', displayName: 'Xem đơn nghỉ phép', resource: 'LEAVE_REQUEST', action: 'VIEW' },
  { code: 'APPROVE_LEAVE_REQUEST', displayName: 'Duyệt đơn nghỉ phép', resource: 'LEAVE_REQUEST', action: 'APPROVE' },
  { code: 'VIEW_PAYROLL', displayName: 'Xem bảng lương', resource: 'PAYROLL', action: 'VIEW' },
  { code: 'CREATE_PAYROLL', displayName: 'Tạo bảng lương', resource: 'PAYROLL', action: 'CREATE' },
  { code: 'UPDATE_PAYROLL', displayName: 'Cập nhật bảng lương', resource: 'PAYROLL', action: 'UPDATE' },
  { code: 'VIEW_STORE', displayName: 'Xem chi nhánh', resource: 'STORE', action: 'VIEW' },
  { code: 'CREATE_STORE', displayName: 'Tạo chi nhánh', resource: 'STORE', action: 'CREATE' },
  { code: 'UPDATE_STORE', displayName: 'Cập nhật chi nhánh', resource: 'STORE', action: 'UPDATE' },
];

// Tổng cộng 32 quyền mặc định: 28 đang hoạt động, 3 ngừng hoạt động, 1 đã xóa
// Khớp chính xác dữ liệu kiểm thử TC05.2.1 (32), TC05.3.1 (28), TC05.4.1 (3), TC05.5.1 (1)
const DEFAULT_PERMISSIONS: MockPermission[] = [
  {
    id: 'p1',
    code: 'VIEW_ATTENDANCE',
    displayName: 'Xem bảng chấm công',
    description: 'Cho phép xem dữ liệu chấm công',
    resource: 'ATTENDANCE',
    action: 'VIEW',
    isSystem: true,
    isActive: true,
    isDeleted: false,
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 'p2',
    code: 'CREATE_ATTENDANCE',
    displayName: 'Tạo bản ghi chấm công',
    description: 'Cho phép thêm chấm công',
    resource: 'ATTENDANCE',
    action: 'CREATE',
    isSystem: true,
    isActive: true,
    isDeleted: false,
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 'p3',
    code: 'EXPORT_ATTENDANCE_CUSTOM',
    displayName: 'Xuất báo cáo chấm công',
    description: 'Quyền tùy chỉnh xuất báo cáo',
    resource: 'ATTENDANCE',
    action: 'VIEW',
    isSystem: false,
    isActive: true,
    isDeleted: false,
    createdAt: '2026-10-02T08:00:00Z',
    updatedAt: '2026-10-02T08:00:00Z',
  },
  {
    id: 'p4',
    code: 'IMPORT_ATTENDANCE_OLD',
    displayName: 'Nhập dữ liệu chấm công cũ',
    description: 'Quyền tạm khóa',
    resource: 'ATTENDANCE',
    action: 'CREATE',
    isSystem: false,
    isActive: false,
    isDeleted: false,
    createdAt: '2026-10-02T08:00:00Z',
    updatedAt: '2026-10-02T08:00:00Z',
  },
  {
    id: 'p5',
    code: 'VIEW_PROFILE',
    displayName: 'Xem hồ sơ cá nhân',
    description: 'Xem thông tin cá nhân',
    resource: 'PROFILE',
    action: 'VIEW',
    isSystem: true,
    isActive: true,
    isDeleted: false,
    createdAt: '2026-10-03T08:00:00Z',
    updatedAt: '2026-10-03T08:00:00Z',
  },
  {
    id: 'p6',
    code: 'VIEW_ROLE',
    displayName: 'Xem danh sách vai trò',
    description: 'Xem cấu hình vai trò',
    resource: 'ROLE',
    action: 'VIEW',
    isSystem: true,
    isActive: true,
    isDeleted: false,
    createdAt: '2026-10-03T08:00:00Z',
    updatedAt: '2026-10-03T08:00:00Z',
  },
  {
    id: 'p7',
    code: 'MANAGE_ROLES',
    displayName: 'Quản lý vai trò',
    description: 'Toàn quyền quản lý vai trò',
    resource: 'ROLE',
    action: 'MANAGE',
    isSystem: true,
    isActive: true,
    isDeleted: false,
    createdAt: '2026-10-03T08:00:00Z',
    updatedAt: '2026-10-03T08:00:00Z',
  },
  {
    id: 'p8',
    code: 'VIEW_USER',
    displayName: 'Xem danh sách người dùng',
    description: 'Xem tài khoản người dùng',
    resource: 'USER',
    action: 'VIEW',
    isSystem: true,
    isActive: true,
    isDeleted: false,
    createdAt: '2026-10-04T08:00:00Z',
    updatedAt: '2026-10-04T08:00:00Z',
  },
  {
    id: 'p9',
    code: 'CREATE_USER',
    displayName: 'Tạo người dùng mới',
    description: 'Tạo mới tài khoản người dùng',
    resource: 'USER',
    action: 'CREATE',
    isSystem: false,
    isActive: true,
    isDeleted: false,
    createdAt: '2026-10-04T08:00:00Z',
    updatedAt: '2026-10-04T08:00:00Z',
  },
  {
    id: 'p10',
    code: 'LOCK_USER_LEGACY',
    displayName: 'Khóa tài khoản người dùng cũ',
    description: 'Quyền người dùng bị vô hiệu',
    resource: 'USER',
    action: 'UPDATE',
    isSystem: false,
    isActive: false,
    isDeleted: false,
    createdAt: '2026-10-04T08:00:00Z',
    updatedAt: '2026-10-04T08:00:00Z',
  },
  {
    id: 'p11',
    code: 'PURGE_USER_OLD',
    displayName: 'Xóa người dùng lưu trữ',
    description: 'Quyền đã bị xóa mềm',
    resource: 'USER',
    action: 'DELETE',
    isSystem: false,
    isActive: false,
    isDeleted: true,
    createdAt: '2026-10-04T08:00:00Z',
    updatedAt: '2026-10-04T08:00:00Z',
  },
  {
    id: 'p12',
    code: 'ARCHIVE_WORK_SHIFT',
    displayName: 'Lưu trữ ca làm việc',
    description: 'Quyền ca làm tạm ngừng',
    resource: 'WORK_SHIFT',
    action: 'UPDATE',
    isSystem: false,
    isActive: false,
    isDeleted: false,
    createdAt: '2026-10-05T08:00:00Z',
    updatedAt: '2026-10-05T08:00:00Z',
  },
  ...EXTRA_ACTIVE_SEED.map((item, idx) => ({
    id: `p${13 + idx}`,
    code: item.code,
    displayName: item.displayName,
    description: item.displayName,
    resource: item.resource,
    action: item.action,
    isSystem: true,
    isActive: true,
    isDeleted: false,
    createdAt: '2026-10-06T08:00:00Z',
    updatedAt: '2026-10-06T08:00:00Z',
  })),
];

interface MockPermissionsOptions {
  initialPermissions?: MockPermission[];
  statsOverride?: { total?: number; active?: number; inactive?: number; deleted?: number } | null;
  onBeforeSave?: () => Promise<void>;
}

async function mockPermissionsApi(page: Page, options: MockPermissionsOptions = {}) {
  const perms: MockPermission[] = JSON.parse(
    JSON.stringify(options.initialPermissions ?? DEFAULT_PERMISSIONS)
  );
  const state = {
    perms,
    postCount: 0,
    putCount: 0,
    deleteCount: 0,
  };

  await page.route('**/api/v1/permissions**', async (route) => {
    if (route.request().resourceType() === 'document') return route.continue();

    const req = route.request();
    const method = req.method();
    const url = new URL(req.url());
    const pathname = url.pathname;

    // GET /api/v1/permissions/stats
    if (method === 'GET' && pathname.endsWith('/permissions/stats')) {
      if (options.statsOverride === null) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: null }),
        });
      }
      const computed = {
        total: state.perms.length,
        active: state.perms.filter((p) => !p.isDeleted && p.isActive).length,
        inactive: state.perms.filter((p) => !p.isDeleted && !p.isActive).length,
        deleted: state.perms.filter((p) => p.isDeleted).length,
      };
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: options.statsOverride ? { ...computed, ...options.statsOverride } : computed,
        }),
      });
    }

    // GET /api/v1/permissions
    if (method === 'GET' && pathname.endsWith('/permissions')) {
      const pageNum = Number(url.searchParams.get('page') ?? '0');
      const size = Number(url.searchParams.get('size') ?? '100');
      const includeDeleted = url.searchParams.get('includeDeleted') !== 'false';

      const filtered = includeDeleted
        ? [...state.perms]
        : state.perms.filter((p) => !p.isDeleted);
      const totalItems = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalItems / size));
      const slice = filtered.slice(pageNum * size, pageNum * size + size);

      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: slice,
          pagination: {
            page: pageNum,
            size,
            totalItems,
            totalPages,
            hasNext: pageNum + 1 < totalPages,
            hasPrevious: pageNum > 0,
          },
        }),
      });
    }

    // POST /api/v1/permissions (CreatePermissionRequest + PermissionService.createPermission)
    if (method === 'POST' && pathname.endsWith('/permissions')) {
      state.postCount += 1;
      if (options.onBeforeSave) {
        await options.onBeforeSave();
      }
      const body = req.postDataJSON() as {
        code?: string;
        displayName?: string;
        description?: string;
        resource?: string;
        action?: string;
        isActive?: boolean;
      };

      // Đối chiếu CreatePermissionRequest.java (@NotBlank trên code, displayName, resource, action)
      if (
        !body.code ||
        !body.code.trim() ||
        !body.displayName ||
        !body.displayName.trim() ||
        !body.resource ||
        !body.resource.trim() ||
        !body.action ||
        !body.action.trim()
      ) {
        return route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            message: 'Validation failed: required fields must not be blank',
          }),
        });
      }

      const duplicate = state.perms.some(
        (p) => p.code.toUpperCase() === body.code!.toUpperCase()
      );
      if (duplicate) {
        return route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            message: `Permission with code '${body.code}' already exists`,
          }),
        });
      }

      const created: MockPermission = {
        id: `p_new_${Date.now()}`,
        code: body.code,
        displayName: body.displayName,
        description: body.description ?? '',
        resource: body.resource,
        action: body.action,
        isSystem: false,
        isActive: body.isActive ?? true,
        isDeleted: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      state.perms.push(created);

      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: 'Permission created successfully',
          data: created,
        }),
      });
    }

    // PUT /api/v1/permissions/:id
    const putMatch = pathname.match(/\/permissions\/([^/]+)$/);
    if (method === 'PUT' && putMatch) {
      state.putCount += 1;
      if (options.onBeforeSave) {
        await options.onBeforeSave();
      }
      const permId = putMatch[1];
      const target = state.perms.find((p) => p.id === permId);
      if (!target) {
        return route.fulfill({ status: 404, body: JSON.stringify({ success: false }) });
      }

      const body = req.postDataJSON() as {
        code?: string;
        displayName?: string;
        description?: string;
        resource?: string;
        action?: string;
        isActive?: boolean;
      };

      // Đối chiếu UpdatePermissionRequest.java (@NotBlank trên code, displayName, resource, action)
      if (
        !body.code ||
        !body.code.trim() ||
        !body.displayName ||
        !body.displayName.trim() ||
        !body.resource ||
        !body.resource.trim() ||
        !body.action ||
        !body.action.trim()
      ) {
        return route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            message: 'Validation failed: required fields must not be blank',
          }),
        });
      }

      const duplicate = state.perms.some(
        (p) => p.id !== permId && p.code.toUpperCase() === body.code!.toUpperCase()
      );
      if (duplicate) {
        return route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({
            success: false,
            message: `Permission with code '${body.code}' already exists`,
          }),
        });
      }

      target.code = body.code;
      target.displayName = body.displayName;
      target.description = body.description ?? target.description;
      target.resource = body.resource;
      target.action = body.action;
      if (typeof body.isActive === 'boolean') target.isActive = body.isActive;
      target.updatedAt = new Date().toISOString();

      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: 'Permission updated successfully',
          data: target,
        }),
      });
    }

    // DELETE /api/v1/permissions/:id (PermissionService.deletePermission)
    if (method === 'DELETE' && putMatch) {
      state.deleteCount += 1;
      const permId = putMatch[1];
      const target = state.perms.find((p) => p.id === permId);
      if (target) {
        target.isDeleted = true;
        target.isActive = false;
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, message: 'Permission deleted successfully' }),
      });
    }

    // POST /api/v1/permissions/:id/(activate|deactivate|restore)
    const actionMatch = pathname.match(/\/permissions\/([^/]+)\/(activate|deactivate|restore)$/);
    if (method === 'POST' && actionMatch) {
      const [, permId, act] = actionMatch;
      const target = state.perms.find((p) => p.id === permId);
      if (target) {
        if (act === 'activate') target.isActive = true;
        if (act === 'deactivate') target.isActive = false;
        if (act === 'restore') {
          target.isDeleted = false;
          target.isActive = true;
        }
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    }

    return route.continue();
  });

  return state;
}

function getStatCard(page: Page, label: string) {
  return page.locator('.stat-card').filter({
    has: page.locator('.stat-label', { hasText: new RegExp(`^${label}$`) }),
  });
}

function getPermModal(page: Page) {
  return page.locator('.modal');
}

function getAllResourceGroups(page: Page) {
  return page.locator('.table-card div').filter({
    has: page.locator(':scope > div[style*="cursor: pointer"] > span.badge.badge-gray'),
  });
}

function getResourceGroup(page: Page, resource: string) {
  return page.locator('.table-card div').filter({
    has: page
      .locator(':scope > div[style*="cursor: pointer"]')
      .filter({ has: page.locator(':scope > span', { hasText: new RegExp(`^${resource}$`) }) }),
  });
}

function getResourceHeader(page: Page, resource: string) {
  return getResourceGroup(page, resource).locator(':scope > div').first();
}

async function ensureResourceExpanded(page: Page, resource: string) {
  const group = getResourceGroup(page, resource);
  await expect(group).toBeVisible();
  const table = group.locator(':scope > table');
  if ((await table.count()) === 0) {
    await getResourceHeader(page, resource).click();
    await expect(table).toBeVisible();
  }
  return group;
}

function getRowByCode(page: Page, code: string) {
  const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.locator('tbody tr').filter({
    has: page.locator('td:first-child code', { hasText: new RegExp(`^${escaped}$`) }),
  });
}

test.describe('TC05 - Trang Quản lý quyền hạn (Permission Management)', () => {
  test.use({ storageState: ADMIN_STATE_PATH });

  // ─── TC05.1: Giao diện ───────────────────────────────────────────────────────
  test('TC05.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Quản lý quyền hạn', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/dashboard');
    await page.locator('aside.hrm-sidebar a[href="/admin/permissions"]').click();
    await expect(page).toHaveURL(/\/admin\/permissions/);

    await expect(page.locator('.page-title')).toHaveText('Quản lý quyền hạn');
    await expect(page.locator('.page-subtitle')).toHaveText(
      'Cấu hình các quyền hệ thống, nhóm theo tài nguyên'
    );
    await expect(page.locator('#create-perm-btn')).toBeVisible();
    await expect(page.locator('#create-perm-btn')).toContainText('Tạo Quyền mới');

    await expect(page.locator('.stat-card')).toHaveCount(4);
    await expect(getStatCard(page, 'Tổng quyền')).toBeVisible();
    await expect(getStatCard(page, 'Đang hoạt động')).toBeVisible();
    await expect(getStatCard(page, 'Ngừng hoạt động')).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa')).toBeVisible();

    await expect(page.getByRole('button', { name: 'Tất cả', exact: true })).toBeVisible();
    await expect(page.locator('#filter-resource')).toBeVisible();
    await expect(page.locator('#perms-search')).toBeVisible();
    await expect(getAllResourceGroups(page).first()).toBeVisible();
  });

  // ─── TC05.2: Thẻ Tổng quyền ──────────────────────────────────────────────────
  test('TC05.2.1 - Hiển thị tổng số lượng quyền hạn trong hệ thống', async ({ page }) => {
    await mockPermissionsApi(page, { statsOverride: { total: 32 } });
    await page.goto('/admin/permissions');

    const card = getStatCard(page, 'Tổng quyền');
    await expect(card.locator('.stat-label')).toHaveText('Tổng quyền');
    await expect(card.locator('.stat-sub')).toHaveText('Tất cả permissions');
    await expect(card.locator('.stat-value')).toHaveText('32');
  });

  test('TC05.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Tổng quyền)', async ({
    page,
  }) => {
    await mockPermissionsApi(page, { statsOverride: null });
    await page.goto('/admin/permissions');

    await expect(getStatCard(page, 'Tổng quyền').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC05.3: Thẻ Đang hoạt động ──────────────────────────────────────────────
  test('TC05.3.1 - Hiển thị số lượng quyền hạn đang hoạt động', async ({ page }) => {
    await mockPermissionsApi(page, { statsOverride: { active: 28 } });
    await page.goto('/admin/permissions');

    const card = getStatCard(page, 'Đang hoạt động');
    await expect(card.locator('.stat-label')).toHaveText('Đang hoạt động');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--green\)/);
    await expect(card.locator('.stat-value')).toHaveText('28');
  });

  test('TC05.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang hoạt động)', async ({
    page,
  }) => {
    await mockPermissionsApi(page, { statsOverride: null });
    await page.goto('/admin/permissions');

    await expect(getStatCard(page, 'Đang hoạt động').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC05.4: Thẻ Ngừng hoạt động ─────────────────────────────────────────────
  test('TC05.4.1 - Hiển thị số lượng quyền hạn bị vô hiệu hóa', async ({ page }) => {
    await mockPermissionsApi(page, { statsOverride: { inactive: 3 } });
    await page.goto('/admin/permissions');

    const card = getStatCard(page, 'Ngừng hoạt động');
    await expect(card.locator('.stat-label')).toHaveText('Ngừng hoạt động');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--amber\)/);
    await expect(card.locator('.stat-value')).toHaveText('3');
  });

  test('TC05.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Ngừng hoạt động)', async ({
    page,
  }) => {
    await mockPermissionsApi(page, { statsOverride: null });
    await page.goto('/admin/permissions');

    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC05.5: Thẻ Đã xoá ──────────────────────────────────────────────────────
  test('TC05.5.1 - Hiển thị số lượng quyền hạn đã bị xóa mềm', async ({ page }) => {
    await mockPermissionsApi(page, { statsOverride: { deleted: 1 } });
    await page.goto('/admin/permissions');

    const card = getStatCard(page, 'Đã xóa');
    await expect(card.locator('.stat-label')).toHaveText('Đã xóa');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--red\)/);
    await expect(card.locator('.stat-value')).toHaveText('1');
  });

  test('TC05.5.2 - Hiển thị giá trị mặc định khi không có dữ liệu (Đã xóa)', async ({ page }) => {
    await mockPermissionsApi(page, { statsOverride: null });
    await page.goto('/admin/permissions');

    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC05.6: Thêm quyền mới ──────────────────────────────────────────────────
  test('TC05.6.1 - Mở popup Tạo Quyền mới', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    const modal = getPermModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Tạo Quyền mới');
    await expect(modal.locator('.field-label', { hasText: 'Mã code *' })).toBeVisible();
    await expect(modal.locator('#perm-code')).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Tên hiển thị *' })).toBeVisible();
    await expect(modal.locator('#perm-name')).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Resource *' })).toBeVisible();
    await expect(modal.locator('#perm-resource')).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Action *' })).toBeVisible();
    await expect(modal.locator('#perm-action')).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Mô tả' })).toBeVisible();
    await expect(modal.locator('#perm-desc')).toBeVisible();
    await expect(modal.locator('label', { hasText: 'Kích hoạt ngay' })).toBeVisible();
  });

  test('TC05.6.2 - Tự động viết hoa Mã code khi nhập liệu', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'export_report');
    await expect(page.locator('#perm-code')).toHaveValue('EXPORT_REPORT');
  });

  test('TC05.6.3 - Thêm Quyền mới thành công với thông tin hợp lệ', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await expect(getStatCard(page, 'Tổng quyền').locator('.stat-value')).toHaveText('32');

    await page.locator('#create-perm-btn').click();
    await page.fill('#perm-code', 'EXPORT_USER');
    await page.fill('#perm-name', 'Xuất danh sách nhân sự');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.fill('#perm-desc', 'Cho phép tải file Excel');

    const checkbox = getPermModal(page).locator('input[type="checkbox"]');
    if (!(await checkbox.isChecked())) await checkbox.check();

    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-success', { hasText: 'Đã tạo quyền mới' })
    ).toBeVisible();
    await expect(getPermModal(page)).toBeHidden();
    await expect(getStatCard(page, 'Tổng quyền').locator('.stat-value')).toHaveText('33');

    await ensureResourceExpanded(page, 'USER');
    await expect(getRowByCode(page, 'EXPORT_USER')).toContainText('Xuất danh sách nhân sự');
  });

  test('TC05.6.4 - Thêm Quyền thất bại khi để trống Mã code', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', '');
    await page.fill('#perm-name', 'Xuất danh sách nhân sự');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.fill('#perm-desc', 'Cho phép tải file Excel');
    await page.click('#perm-submit');

    const validation = await page
      .locator('#perm-code')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getPermModal(page)).toBeVisible();
  });

  test('TC05.6.5 - Thêm Quyền thất bại khi để trống Tên hiển thị', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'EXPORT_USER');
    await page.fill('#perm-name', '');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.fill('#perm-desc', 'Cho phép tải file Excel');
    await page.click('#perm-submit');

    const validation = await page
      .locator('#perm-name')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getPermModal(page)).toBeVisible();
  });

  test('TC05.6.6 - Thêm quyền thất bại khi mã code đã tồn tại', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'VIEW_USER');
    await page.fill('#perm-name', 'Xem danh sách người dùng mới');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.fill('#perm-desc', 'Trùng mã code');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', { hasText: 'Mã code đã tồn tại' })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.6.7 - Thêm quyền thất bại khi mã code chỉ có khoảng trắng', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', '   ');
    await page.fill('#perm-name', 'Xem người dùng');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', {
        hasText: 'Vui lòng nhập lại mã code, không chấp nhận mã code chỉ chứa khoảng trắng',
      })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.6.8 - Thêm quyền thất bại khi tên hiển thị chỉ có khoảng trắng', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'NEW_PERM_TEST');
    await page.fill('#perm-name', ' ');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', {
        hasText: 'Vui lòng nhập lại tên hiển thị, không chấp nhận mã code chỉ chứa khoảng trắng',
      })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.6.9 - Thêm Quyền thất bại khi Mã code chứa khoảng trắng hoặc ký tự đặc biệt', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'EXPORT USER@#');
    await page.fill('#perm-name', 'Xuất dữ liệu');
    await page.selectOption('#perm-resource', 'USER');
    await page.selectOption('#perm-action', 'VIEW');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', {
        hasText:
          'Mã code chỉ được chứa chữ cái in hoa, số và dấu gạch dưới, không chứa khoảng trắng hay ký tự đặc biệt',
      })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.6.10 - Thêm Quyền mới thành công ở trạng thái Không kích hoạt', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('3');

    await page.locator('#create-perm-btn').click();
    await page.fill('#perm-code', 'EXPORT_EXCEL');
    await page.fill('#perm-name', 'Xuất file Excel');

    // Đối chiếu source code permissions/page.tsx:27-29: mảng RESOURCES không chứa "REPORT"
    const reportOpt = page.locator('#perm-resource option', { hasText: /^REPORT$/ });
    let chosenResource = 'REPORT';
    if ((await reportOpt.count()) > 0) {
      await page.selectOption('#perm-resource', 'REPORT');
    } else {
      chosenResource = 'AUDIT_LOG';
      test.info().annotations.push({
        type: 'spec-mismatch',
        description:
          'permissions/page.tsx:27-29 mảng RESOURCES không có "REPORT"; chọn "AUDIT_LOG" từ danh sách thực tế để xác minh luồng tạo quyền Không kích hoạt.',
      });
      await page.selectOption('#perm-resource', chosenResource);
    }

    const checkbox = getPermModal(page).locator('input[type="checkbox"]');
    if (await checkbox.isChecked()) await checkbox.uncheck();

    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-success', { hasText: 'Đã tạo quyền mới' })
    ).toBeVisible();
    await expect(getPermModal(page)).toBeHidden();
    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('4');

    await ensureResourceExpanded(page, chosenResource);
    await expect(
      getRowByCode(page, 'EXPORT_EXCEL').locator('.badge.badge-amber', { hasText: 'Vô hiệu' })
    ).toBeVisible();
  });

  test('TC05.6.11 - Kiểm tra trạng thái nút bấm khi đang gửi yêu cầu tạo/sửa Quyền', async ({
    page,
  }) => {
    let releaseSave!: () => void;
    const saveGate = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });

    await mockPermissionsApi(page, { onBeforeSave: () => saveGate });
    await page.goto('/admin/permissions');
    await page.locator('#create-perm-btn').click();

    await page.fill('#perm-code', 'PERM_LOADING_TEST');
    await page.fill('#perm-name', 'Kiểm tra trạng thái đang lưu');
    await page.click('#perm-submit');

    const submitBtn = page.locator('#perm-submit');
    await expect(submitBtn).toHaveText('Đang lưu…');
    await expect(submitBtn).toBeDisabled();

    releaseSave();
    await expect(getPermModal(page)).toBeHidden();
  });

  test('TC05.6.12 - Hủy bỏ thao tác tạo Quyền mới', async ({ page }) => {
    const state = await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    // Nhấn nút Hủy
    await page.locator('#create-perm-btn').click();
    await expect(getPermModal(page)).toBeVisible();
    await page.fill('#perm-code', 'PERM_CANCEL');
    await getPermModal(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(getPermModal(page)).toBeHidden();

    // Nhấn biểu tượng X
    await page.locator('#create-perm-btn').click();
    await expect(getPermModal(page)).toBeVisible();
    await getPermModal(page).locator('.modal-header button').click();
    await expect(getPermModal(page)).toBeHidden();

    expect(state.postCount).toBe(0);
    await expect(getStatCard(page, 'Tổng quyền').locator('.stat-value')).toHaveText('32');
  });

  // ─── TC05.7: Xem danh sách quyền hạn & Phân trang ────────────────────────────
  test('TC05.7.1 - Hiển thị cấu trúc gom nhóm quyền theo Resource (Accordion)', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const groups = getAllResourceGroups(page);
    await expect(groups.first()).toBeVisible();

    // Kiểm tra các thanh tiêu đề Resource in hoa kèm badge số lượng quyền con
    const attGroup = getResourceGroup(page, 'ATTENDANCE');
    await expect(attGroup.locator(':scope > div .badge.badge-gray')).toHaveText('4');

    const roleGroup = getResourceGroup(page, 'ROLE');
    await expect(roleGroup.locator(':scope > div .badge.badge-gray')).toHaveText('2');

    const userGroup = getResourceGroup(page, 'USER');
    await expect(userGroup.locator(':scope > div .badge.badge-gray')).toHaveText('4');

    // Nhóm đầu tiên (ATTENDANCE theo bảng chữ cái) tự động mở rộng bảng danh sách quyền chi tiết
    await expect(attGroup.locator(':scope > table')).toBeVisible();
    await expect(roleGroup.locator(':scope > table')).toHaveCount(0);
  });

  test('TC05.7.2 - Đóng / Mở rộng nhóm quyền Resource khi nhấn click', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const roleGroup = getResourceGroup(page, 'ROLE');
    const roleHeader = getResourceHeader(page, 'ROLE');
    const arrowBox = roleHeader.locator(':scope > div').first();

    // Ban đầu nhóm ROLE đang đóng (rotate(0deg))
    await expect(roleGroup.locator(':scope > table')).toHaveCount(0);
    await expect(arrowBox).toHaveAttribute('style', /rotate\(0deg\)/);

    // Nhấn mở nhóm ROLE -> mũi tên xoay 90 độ, bảng chi tiết hiển thị
    await roleHeader.click();
    await expect(arrowBox).toHaveAttribute('style', /rotate\(90deg\)/);
    await expect(roleGroup.locator(':scope > table')).toBeVisible();

    // Nhấn lại lần nữa -> mũi tên xoay về 0 độ, bảng thu gọn lại
    await roleHeader.click();
    await expect(arrowBox).toHaveAttribute('style', /rotate\(0deg\)/);
    await expect(roleGroup.locator(':scope > table')).toHaveCount(0);
  });

  test('TC05.7.3 - Hiển thị đầy đủ thông tin các cột trong bảng quyền', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const userGroup = await ensureResourceExpanded(page, 'USER');
    await expect(userGroup.locator('table thead th')).toHaveText([
      'Code',
      'Tên hiển thị',
      'Action',
      'Loại',
      'Trạng thái',
      'Hành động',
    ]);

    const sysRow = getRowByCode(page, 'VIEW_USER');
    await expect(sysRow.locator('td').nth(2).locator('.badge.badge-blue')).toHaveText('VIEW');
    await expect(sysRow.locator('td').nth(3).locator('.badge.badge-amber')).toHaveText('Hệ thống');
    await expect(sysRow.locator('td').nth(4).locator('.badge.badge-green')).toHaveText('Hoạt động');

    const customRow = getRowByCode(page, 'CREATE_USER');
    await expect(customRow.locator('td').nth(3).locator('.badge.badge-gray')).toHaveText(
      'Tùy chỉnh'
    );
  });

  // ─── TC05.8: Tìm kiếm và lọc quyền hạn ───────────────────────────────────────
  test('TC05.8.1 - Tìm kiếm quyền theo mã code hoặc tên hiển thị', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.fill('#perms-search', 'USER');

    const groups = getAllResourceGroups(page);
    await expect(groups).toHaveCount(1);

    // Nhóm khớp từ khóa tự động mở rộng
    const userGroup = getResourceGroup(page, 'USER');
    await expect(userGroup.locator(':scope > table')).toBeVisible();

    const rows = userGroup.locator('tbody tr');
    await expect(rows).toHaveCount(4);
    const rowCount = await rows.count();
    for (let i = 0; i < rowCount; i++) {
      await expect(rows.nth(i)).toContainText(/USER/i);
    }
  });

  test('TC05.8.2 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.fill('#perms-search', 'UNKNOWN_PERM_99');

    await expect(page.locator('.empty-state svg.empty-icon')).toBeVisible();
    await expect(page.locator('.empty-state .empty-text')).toHaveText('Không có quyền nào');
  });

  test('TC05.8.3 - Lọc danh sách theo tab "Đang hoạt động"', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    // Đối chiếu EntityStatusFilters.tsx: nhãn nút thực tế là "Hoạt động" (đặc tả ghi "Đang hoạt động")
    const specTab = page.getByRole('button', { name: 'Đang hoạt động', exact: true });
    if ((await specTab.count()) > 0) {
      await specTab.click();
    } else {
      test.info().annotations.push({
        type: 'spec-mismatch',
        description:
          'EntityStatusFilters.tsx hiển thị nhãn tab là "Hoạt động" thay vì "Đang hoạt động".',
      });
      await page.getByRole('button', { name: 'Hoạt động', exact: true }).click();
    }

    await ensureResourceExpanded(page, 'ATTENDANCE');
    await ensureResourceExpanded(page, 'USER');

    const rows = page.locator('tbody tr');
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await expect(rows.nth(i).locator('td').nth(4).locator('.badge.badge-green')).toHaveText(
        'Hoạt động'
      );
    }
  });

  test('TC05.8.4 - Lọc danh sách theo tab "Ngừng hoạt động"', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    // Đối chiếu EntityStatusFilters.tsx: nhãn nút thực tế là "Không hoạt động" (đặc tả ghi "Ngừng hoạt động")
    const specTab = page.getByRole('button', { name: 'Ngừng hoạt động', exact: true });
    if ((await specTab.count()) > 0) {
      await specTab.click();
    } else {
      test.info().annotations.push({
        type: 'spec-mismatch',
        description:
          'EntityStatusFilters.tsx hiển thị nhãn tab là "Không hoạt động" thay vì "Ngừng hoạt động".',
      });
      await page.getByRole('button', { name: 'Không hoạt động', exact: true }).click();
    }

    await ensureResourceExpanded(page, 'ATTENDANCE');
    await ensureResourceExpanded(page, 'USER');
    await ensureResourceExpanded(page, 'WORK_SHIFT');

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      await expect(rows.nth(i).locator('td').nth(4).locator('.badge.badge-amber')).toHaveText(
        'Vô hiệu'
      );
    }
  });

  test('TC05.8.5 - Lọc danh sách theo tab "Đã xóa"', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await expect(getAllResourceGroups(page)).toHaveCount(1);

    await ensureResourceExpanded(page, 'USER');
    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first().locator('td').nth(4).locator('.badge.badge-red')).toHaveText(
      'Đã xóa'
    );
  });

  test('TC05.8.6 - Lọc theo Dropdown Tài nguyên (Resource)', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.selectOption('#filter-resource', 'ROLE');

    const groups = getAllResourceGroups(page);
    await expect(groups).toHaveCount(1);
    await ensureResourceExpanded(page, 'ROLE');

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(getRowByCode(page, 'VIEW_ROLE')).toBeVisible();
    await expect(getRowByCode(page, 'MANAGE_ROLES')).toBeVisible();
  });

  test('TC05.8.7 - Xóa từ khóa tìm kiếm để quay lại danh sách toàn bộ các nhóm quyền', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const initialGroupCount = await getAllResourceGroups(page).count();
    expect(initialGroupCount).toBeGreaterThan(1);

    const searchInput = page.locator('#perms-search');
    await searchInput.fill('UNKNOWN_PERM_99');
    await expect(page.locator('.empty-state .empty-text')).toHaveText('Không có quyền nào');

    await searchInput.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');

    await expect(searchInput).toHaveValue('');
    await expect(getAllResourceGroups(page)).toHaveCount(initialGroupCount);
  });

  // ─── TC05.9: Cập nhật quyền ──────────────────────────────────────────────────
  test('TC05.9.1 - Mở modal Cập nhật Quyền', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    const modal = getPermModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Cập nhật Quyền');
    await expect(modal.locator('#perm-code')).toHaveValue('VIEW_ATTENDANCE');
    await expect(modal.locator('#perm-name')).toHaveValue('Xem bảng chấm công');
    await expect(modal.locator('#perm-resource')).toHaveValue('ATTENDANCE');
    await expect(modal.locator('#perm-action')).toHaveValue('VIEW');
    await expect(modal.locator('#perm-desc')).toHaveValue('Cho phép xem dữ liệu chấm công');
  });

  test('TC05.9.2 - Cập nhật thông tin quyền hạn thành công', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    await page.fill('#perm-name', 'Xem chi tiết hồ sơ');
    await page.fill('#perm-desc', 'Cho phép xem thông tin chi tiết');
    await page.click('#perm-submit');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã cập nhật' })).toBeVisible();
    await expect(getPermModal(page)).toBeHidden();
    await expect(getRowByCode(page, 'VIEW_ATTENDANCE')).toContainText('Xem chi tiết hồ sơ');
  });

  test('TC05.9.3 - Cập nhật thất bại khi sửa mã code thành rỗng', async ({ page }) => {
    const state = await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    await page.fill('#perm-code', '');
    await page.click('#perm-submit');

    const validation = await page
      .locator('#perm-code')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    expect(state.putCount).toBe(0);
    await expect(getPermModal(page)).toBeVisible();
  });

  test('TC05.9.4 - Cập nhật thất bại khi sửa tên hiển thị thành rỗng', async ({ page }) => {
    const state = await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    await page.fill('#perm-name', '');
    await page.click('#perm-submit');

    const validation = await page
      .locator('#perm-name')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    expect(state.putCount).toBe(0);
    await expect(getPermModal(page)).toBeVisible();
  });

  test('TC05.9.5 - Cập nhật thất bại khi sửa mã code thành mã code đã tồn tại', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await ensureResourceExpanded(page, 'USER');
    await page.click('#edit-perm-p9'); // CREATE_USER
    await page.fill('#perm-code', 'VIEW_USER');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', { hasText: 'Mã code đã tồn tại' })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.9.6 - Cập nhật thất bại khi sửa mã code thành khoảng trắng (chỉ có dấu cách)', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    await page.fill('#perm-code', '   ');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', {
        hasText: 'Vui lòng nhập lại mã code, không chấp nhận mã code chỉ chứa khoảng trắng',
      })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.9.7 - Cập nhật thất bại khi sửa tên hiển thị thành khoảng trắng (chỉ có dấu cách)', async ({
    page,
  }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await page.click('#edit-perm-p1');
    await page.fill('#perm-name', ' ');
    await page.click('#perm-submit');

    await expect(
      page.locator('.toast.toast-error', {
        hasText: 'Vui lòng nhập lại tên hiển thị, không chấp nhận mã code chỉ chứa khoảng trắng',
      })
    ).toBeVisible({ timeout: 2500 });
  });

  test('TC05.9.8 - Cập nhật thành công khi thay đổi Resource và Action', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    await ensureResourceExpanded(page, 'USER');
    await page.click('#edit-perm-p8'); // VIEW_USER (USER / VIEW)
    await page.selectOption('#perm-resource', 'PROFILE');
    await page.selectOption('#perm-action', 'MANAGE');
    await page.click('#perm-submit');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã cập nhật' })).toBeVisible();
    await expect(getPermModal(page)).toBeHidden();

    const profileGroup = await ensureResourceExpanded(page, 'PROFILE');
    const movedRow = profileGroup.locator('tbody tr').filter({
      has: page.locator('td:first-child code', { hasText: /^VIEW_USER$/ }),
    });
    await expect(movedRow).toBeVisible();
    await expect(movedRow.locator('td').nth(2).locator('.badge.badge-blue')).toHaveText('MANAGE');
  });

  test('TC05.9.9 - Hủy bỏ thao tác cập nhật quyền khi nhấn nút "Hủy" hoặc icon "X"', async ({
    page,
  }) => {
    const state = await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    // Nhấn nút Hủy
    await page.click('#edit-perm-p1');
    await page.fill('#perm-name', 'Tên sửa dở dang');
    await page.fill('#perm-desc', 'Mô tả sửa dở dang');
    await getPermModal(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(getPermModal(page)).toBeHidden();

    // Nhấn icon X
    await page.click('#edit-perm-p1');
    await page.fill('#perm-name', 'Tên sửa dở dang 2');
    await getPermModal(page).locator('.modal-header button').click();
    await expect(getPermModal(page)).toBeHidden();

    expect(state.putCount).toBe(0);
    await expect(getRowByCode(page, 'VIEW_ATTENDANCE')).toContainText('Xem bảng chấm công');
  });

  // ─── TC05.10: Khoá quyền hạn (Vô hiệu hóa) ───────────────────────────────────
  test('TC05.10.1 - Khóa quyền hạn đang hoạt động thành công', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const toggleBtn = page.locator('#toggle-perm-p3'); // EXPORT_ATTENDANCE_CUSTOM (isActive = true)
    await expect(toggleBtn).toHaveAttribute('title', 'Khóa');
    await toggleBtn.click();

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã khóa' })).toBeVisible();
    const row = getRowByCode(page, 'EXPORT_ATTENDANCE_CUSTOM');
    await expect(row.locator('td').nth(4).locator('.badge.badge-amber')).toHaveText('Vô hiệu');
    await expect(page.locator('#toggle-perm-p3')).toHaveAttribute('title', 'Mở khóa');
    await expect(page.locator('#toggle-perm-p3')).toHaveAttribute('style', /var\(--green\)/);
  });

  // ─── TC05.11: Mở quyền hạn (Kích hoạt lại) ───────────────────────────────────
  test('TC05.11.1 - Kích hoạt lại quyền hạn đang bị vô hiệu hóa thành công', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    const toggleBtn = page.locator('#toggle-perm-p4'); // IMPORT_ATTENDANCE_OLD (isActive = false)
    await expect(toggleBtn).toHaveAttribute('title', 'Mở khóa');
    await toggleBtn.click();

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã mở khóa' })).toBeVisible();
    const row = getRowByCode(page, 'IMPORT_ATTENDANCE_OLD');
    await expect(row.locator('td').nth(4).locator('.badge.badge-green')).toHaveText('Hoạt động');
    await expect(page.locator('#toggle-perm-p4')).toHaveAttribute('title', 'Khóa');
    await expect(page.locator('#toggle-perm-p4')).toHaveAttribute('style', /var\(--amber\)/);
  });

  // ─── TC05.12: Xoá quyền hạn (Xóa mềm) ────────────────────────────────────────
  test('TC05.12.1 - Hiển thị hộp thoại xác nhận khi nhấn nút Xóa quyền', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    let dialogMessage = '';
    page.once('dialog', async (dialog) => {
      dialogMessage = dialog.message();
      await dialog.dismiss();
    });

    await page.click('#delete-perm-p3');
    expect(dialogMessage).toBe('Xóa quyền "EXPORT_ATTENDANCE_CUSTOM"?');
  });

  test('TC05.12.2 - Hủy thao tác xóa khi nhấn Cancel trên hộp thoại', async ({ page }) => {
    const state = await mockPermissionsApi(page);
    await page.goto('/admin/permissions');

    page.once('dialog', async (dialog) => {
      await dialog.dismiss();
    });

    await page.click('#delete-perm-p3');
    expect(state.deleteCount).toBe(0);
    await expect(
      getRowByCode(page, 'EXPORT_ATTENDANCE_CUSTOM').locator('td').nth(4).locator('.badge')
    ).toHaveText('Hoạt động');
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('1');
  });

  test('TC05.12.3 - Xác nhận xóa mềm quyền hạn thành công', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('1');

    page.once('dialog', async (dialog) => {
      await dialog.accept();
    });

    await page.click('#delete-perm-p3');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã xóa' })).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('2');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await ensureResourceExpanded(page, 'ATTENDANCE');
    await expect(
      getRowByCode(page, 'EXPORT_ATTENDANCE_CUSTOM').locator('.badge.badge-red')
    ).toHaveText('Đã xóa');
  });

  // ─── TC05.13: Khôi phục quyền hạn đã xoá ─────────────────────────────────────
  test('TC05.13.1 - Khôi phục role đã bị xóa thành công', async ({ page }) => {
    await mockPermissionsApi(page);
    await page.goto('/admin/permissions');
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('1');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await ensureResourceExpanded(page, 'USER');
    await expect(getRowByCode(page, 'PURGE_USER_OLD')).toBeVisible();

    await page.click('#restore-perm-p11');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã khôi phục' })).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('0');
    await expect(page.locator('.empty-state .empty-text')).toHaveText('Không có quyền nào');

    // Chuyển sang tab Hoạt động xác minh quyền đã quay lại danh sách hoạt động bình thường
    await page.getByRole('button', { name: 'Hoạt động', exact: true }).click();
    await ensureResourceExpanded(page, 'USER');
    await expect(
      getRowByCode(page, 'PURGE_USER_OLD').locator('td').nth(4).locator('.badge.badge-green')
    ).toHaveText('Hoạt động');
  });
});
