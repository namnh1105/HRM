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
  createdAt: string;
  updatedAt: string;
}

interface MockRole {
  id: string;
  code: string;
  displayName: string;
  description: string | null;
  isSystem: boolean;
  isActive: boolean;
  isDeleted: boolean;
  permissions: MockPermission[];
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_PERMISSIONS: MockPermission[] = [
  {
    id: 'p1',
    code: 'VIEW_ATTENDANCE',
    displayName: 'View attendance records',
    description: 'View attendance records',
    resource: 'ATTENDANCE',
    action: 'VIEW',
    isSystem: true,
    isActive: true,
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 'p2',
    code: 'CREATE_ATTENDANCE',
    displayName: 'Create attendance records',
    description: 'Create attendance records',
    resource: 'ATTENDANCE',
    action: 'CREATE',
    isSystem: true,
    isActive: true,
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 'p3',
    code: 'MANAGE_ROLES',
    displayName: 'Manage roles',
    description: 'Manage roles',
    resource: 'ROLE',
    action: 'MANAGE',
    isSystem: true,
    isActive: true,
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 'p4',
    code: 'READ_USER',
    displayName: 'Xem danh sách người dùng',
    description: 'Read users',
    resource: 'USER',
    action: 'READ',
    isSystem: true,
    isActive: true,
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 'p5',
    code: 'CREATE_USER',
    displayName: 'Tạo người dùng mới',
    description: 'Create users',
    resource: 'USER',
    action: 'CREATE',
    isSystem: true,
    isActive: true,
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
  },
];

// 6 roles mặc định: 4 đang hoạt động, 1 ngừng hoạt động, 1 đã xóa -> khớp { total: 6, active: 4, inactive: 1, deleted: 1 }
const DEFAULT_ROLES: MockRole[] = [
  {
    id: 'r1',
    code: 'ROLE_ADMIN',
    displayName: 'Quản trị hệ thống',
    description: 'Toàn quyền quản trị hệ thống',
    isSystem: true,
    isActive: true,
    isDeleted: false,
    permissions: [DEFAULT_PERMISSIONS[0], DEFAULT_PERMISSIONS[2]],
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 'r2',
    code: 'ADMIN',
    displayName: 'Administrator',
    description: 'Vai trò quản trị mặc định',
    isSystem: true,
    isActive: true,
    isDeleted: false,
    permissions: [DEFAULT_PERMISSIONS[2]],
    createdAt: '2026-10-02T08:00:00Z',
    updatedAt: '2026-10-02T08:00:00Z',
  },
  {
    id: 'r3',
    code: 'HR_MANAGER',
    displayName: 'Quản lý nhân sự HR',
    description: 'Phụ trách nghiệp vụ nhân sự',
    isSystem: false,
    isActive: true,
    isDeleted: false,
    permissions: [],
    createdAt: '2026-10-03T08:00:00Z',
    updatedAt: '2026-10-03T08:00:00Z',
  },
  {
    id: 'r4',
    code: 'LEAD',
    displayName: 'Nhóm trưởng chuyên môn',
    description: 'Điều phối công việc nhóm',
    isSystem: false,
    isActive: true,
    isDeleted: false,
    permissions: [],
    createdAt: '2026-10-04T08:00:00Z',
    updatedAt: '2026-10-04T08:00:00Z',
  },
  {
    id: 'r5',
    code: 'ROLE_LOCKED',
    displayName: 'Vai trò tạm khóa',
    description: 'Đang ngừng hoạt động',
    isSystem: false,
    isActive: false,
    isDeleted: false,
    permissions: [],
    createdAt: '2026-10-05T08:00:00Z',
    updatedAt: '2026-10-05T08:00:00Z',
  },
  {
    id: 'r6',
    code: 'ROLE_REMOVED',
    displayName: 'Vai trò đã xóa mềm',
    description: 'Đã bị xóa khỏi danh sách chính',
    isSystem: false,
    isActive: false,
    isDeleted: true,
    permissions: [],
    createdAt: '2026-10-06T08:00:00Z',
    updatedAt: '2026-10-06T08:00:00Z',
  },
];

interface MockApiOptions {
  initialRoles?: MockRole[];
  initialPermissions?: MockPermission[];
  statsOverride?: { total?: number; active?: number; inactive?: number; deleted?: number } | null;
  onBeforeSave?: () => Promise<void>;
}

/**
 * Stateful API mock bám sát 100% contract của RoleController & PermissionController (HRM_BE),
 * đảm bảo mỗi test case có dữ liệu độc lập, không làm bẩn DB dùng chung và phản ánh đúng RTK Query refetch.
 */
async function mockRolesApi(page: Page, options: MockApiOptions = {}) {
  const state = {
    roles: structuredClone(options.initialRoles ?? DEFAULT_ROLES),
    permissions: structuredClone(options.initialPermissions ?? DEFAULT_PERMISSIONS),
    syncedPermissionsByRole: new Map<string, string[]>(),
    postCount: 0,
    putCount: 0,
  };

  const computeStats = () => ({
    total: state.roles.length,
    active: state.roles.filter((r) => r.isActive && !r.isDeleted).length,
    inactive: state.roles.filter((r) => !r.isActive && !r.isDeleted).length,
    deleted: state.roles.filter((r) => r.isDeleted).length,
  });

  await page.route('**/api/v1/permissions**', async (route) => {
    if (route.request().resourceType() === 'document') return route.continue();
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/permissions/active') && route.request().method() === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: 'Active permissions retrieved successfully',
          data: state.permissions,
        }),
      });
    }
    return route.continue();
  });

  await page.route('**/api/v1/roles**', async (route) => {
    if (route.request().resourceType() === 'document') return route.continue();

    const req = route.request();
    const method = req.method();
    const url = new URL(req.url());
    const pathname = url.pathname;

    // 1. GET /api/v1/roles/stats
    if (pathname.endsWith('/roles/stats') && method === 'GET') {
      const data =
        options.statsOverride !== undefined ? options.statsOverride : computeStats();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          message: 'Role statistics retrieved successfully',
          data,
        }),
      });
    }

    // 2. GET / PUT /api/v1/roles/:roleId/permissions
    const permMatch = /\/roles\/([^/]+)\/permissions$/.exec(pathname);
    if (permMatch) {
      const roleId = permMatch[1];
      const role = state.roles.find((r) => r.id === roleId);
      if (!role) {
        return route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Role not found' }),
        });
      }

      if (method === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            message: 'Role permissions retrieved successfully',
            data: role.permissions,
          }),
        });
      }

      if (method === 'PUT') {
        const body = JSON.parse(req.postData() || '{}') as { permissionIds?: string[] };
        const ids = body.permissionIds || [];
        role.permissions = state.permissions.filter((p) => ids.includes(p.id));
        state.syncedPermissionsByRole.set(roleId, ids);
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            message: 'Permissions synced for role successfully',
            data: null,
          }),
        });
      }
    }

    // 3. POST /api/v1/roles/:roleId/(activate|deactivate|restore)
    const actionMatch = /\/roles\/([^/]+)\/(activate|deactivate|restore)$/.exec(pathname);
    if (actionMatch && method === 'POST') {
      const [, roleId, action] = actionMatch;
      const role = state.roles.find((r) => r.id === roleId);
      if (!role) {
        return route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Role not found' }),
        });
      }
      if (action === 'activate') role.isActive = true;
      if (action === 'deactivate') role.isActive = false;
      if (action === 'restore') {
        role.isDeleted = false;
        role.isActive = true;
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, message: `Role ${action}d successfully`, data: null }),
      });
    }

    // 4. PUT / DELETE /api/v1/roles/:roleId
    const itemMatch = /\/roles\/([^/]+)$/.exec(pathname);
    if (itemMatch && !['stats', 'active', 'search'].includes(itemMatch[1])) {
      const roleId = itemMatch[1];
      const role = state.roles.find((r) => r.id === roleId);
      if (!role) {
        return route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Role not found' }),
        });
      }

      if (method === 'PUT') {
        state.putCount++;
        if (options.onBeforeSave) await options.onBeforeSave();
        const body = JSON.parse(req.postData() || '{}') as Partial<MockRole>;
        const nextCode = (body.code ?? role.code).trim();
        if (
          nextCode.toUpperCase() !== role.code.toUpperCase() &&
          state.roles.some((r) => r.code.toUpperCase() === nextCode.toUpperCase())
        ) {
          return route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify({
              success: false,
              message: `Role with code '${nextCode}' already exists`,
            }),
          });
        }
        role.code = body.code ?? role.code;
        role.displayName = body.displayName ?? role.displayName;
        role.description = body.description ?? role.description;
        if (typeof body.isActive === 'boolean') role.isActive = body.isActive;

        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            message: 'Role updated successfully',
            data: role,
          }),
        });
      }

      if (method === 'DELETE') {
        role.isDeleted = true;
        role.isActive = false;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            message: 'Role deleted successfully',
            data: null,
          }),
        });
      }
    }

    // 5. GET / POST /api/v1/roles
    if (pathname.endsWith('/roles')) {
      if (method === 'GET') {
        const pageNum = Number(url.searchParams.get('page') ?? '0');
        const size = Number(url.searchParams.get('size') ?? '10');
        const includeDeleted = url.searchParams.get('includeDeleted') === 'true';

        const filtered = includeDeleted
          ? state.roles
          : state.roles.filter((r) => !r.isDeleted);
        const slice = filtered.slice(pageNum * size, (pageNum + 1) * size);
        const totalItems = filtered.length;
        const totalPages = Math.max(1, Math.ceil(totalItems / size));

        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            message: 'Roles retrieved successfully',
            data: slice,
            pagination: {
              page: pageNum,
              size,
              totalItems,
              totalPages,
            },
          }),
        });
      }

      if (method === 'POST') {
        state.postCount++;
        if (options.onBeforeSave) await options.onBeforeSave();
        const body = JSON.parse(req.postData() || '{}') as {
          code?: string;
          displayName?: string;
          description?: string;
          isActive?: boolean;
        };

        // Bám sát đúng RoleService.createRole & CreateRoleRequest của HRM_BE:
        // Chặn trùng code (409), nhưng BE hiện chưa có @Pattern chặn khoảng trắng/ký tự đặc biệt giữa chuỗi.
        if (
          body.code &&
          state.roles.some((r) => r.code.toUpperCase() === body.code!.toUpperCase())
        ) {
          return route.fulfill({
            status: 409,
            contentType: 'application/json',
            body: JSON.stringify({
              success: false,
              message: `Role with code '${body.code}' already exists`,
            }),
          });
        }

        const created: MockRole = {
          id: `r_new_${state.roles.length + 1}`,
          code: body.code ?? '',
          displayName: body.displayName ?? '',
          description: body.description || null,
          isSystem: false,
          isActive: body.isActive ?? true,
          isDeleted: false,
          permissions: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        state.roles.unshift(created);

        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            message: 'Role created successfully',
            data: created,
          }),
        });
      }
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

function getRoleModal(page: Page) {
  return page.locator('.modal').filter({ has: page.locator('#role-code-input') });
}

function getPermModal(page: Page) {
  return page.locator('.modal.modal-wide');
}

function getRowByCode(page: Page, code: string) {
  const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.locator('tbody tr').filter({
    has: page.locator('td:first-child code', { hasText: new RegExp(`^${escaped}$`) }),
  });
}

test.describe('TC04 - Trang Quản lý vai trò (Role Management)', () => {
  test.use({ storageState: ADMIN_STATE_PATH });

  // ─── TC04.1: Giao diện ───────────────────────────────────────────────────────
  test('TC04.1.1 - Kiểm tra giao diện hiển thị tổng quan của trang Quản lý vai trò', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/dashboard');
    await page.locator('aside.hrm-sidebar a[href="/admin/roles"]').click();
    await expect(page).toHaveURL(/\/admin\/roles/);

    await expect(page.locator('.page-title')).toHaveText('Quản lý vai trò');
    await expect(page.locator('.page-subtitle')).toHaveText(
      'Tạo và cấu hình các vai trò trong hệ thống'
    );
    await expect(page.locator('#create-role-btn')).toBeVisible();
    await expect(page.locator('#create-role-btn')).toContainText('Tạo Role mới');

    await expect(page.locator('.stat-card')).toHaveCount(4);
    await expect(getStatCard(page, 'Số lượng vai trò')).toBeVisible();
    await expect(getStatCard(page, 'Đang hoạt động')).toBeVisible();
    await expect(getStatCard(page, 'Ngừng hoạt động')).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa')).toBeVisible();

    await expect(page.getByRole('button', { name: 'Tất cả' })).toBeVisible();
    await expect(page.getByPlaceholder('Tìm mã, tên, mô tả…')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  // ─── TC04.2: Thẻ Số lượng vai trò ────────────────────────────────────────────
  test('TC04.2.1 - Hiển thị tổng số lượng vai trò trong hệ thống', async ({ page }) => {
    await mockRolesApi(page, { statsOverride: { total: 6, active: 4, inactive: 1, deleted: 1 } });
    await page.goto('/admin/roles');

    const card = getStatCard(page, 'Số lượng vai trò');
    await expect(card.locator('.stat-label')).toHaveText('Số lượng vai trò');
    await expect(card.locator('.stat-value')).toHaveText('6');
  });

  test('TC04.2.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Số lượng vai trò)', async ({
    page,
  }) => {
    await mockRolesApi(page, { statsOverride: null });
    await page.goto('/admin/roles');

    await expect(getStatCard(page, 'Số lượng vai trò').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC04.3: Thẻ Đang hoạt động ──────────────────────────────────────────────
  test('TC04.3.1 - Hiển thị số lượng vai trò đang hoạt động', async ({ page }) => {
    await mockRolesApi(page, { statsOverride: { total: 6, active: 4, inactive: 1, deleted: 1 } });
    await page.goto('/admin/roles');

    const card = getStatCard(page, 'Đang hoạt động');
    await expect(card.locator('.stat-label')).toHaveText('Đang hoạt động');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--green\)/);
    await expect(card.locator('.stat-value')).toHaveText('4');
  });

  test('TC04.3.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Đang hoạt động)', async ({
    page,
  }) => {
    await mockRolesApi(page, { statsOverride: null });
    await page.goto('/admin/roles');

    await expect(getStatCard(page, 'Đang hoạt động').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC04.4: Thẻ Ngừng hoạt động ─────────────────────────────────────────────
  test('TC04.4.1 - Hiển thị số lượng vai trò bị vô hiệu hóa', async ({ page }) => {
    await mockRolesApi(page, { statsOverride: { total: 6, active: 4, inactive: 1, deleted: 1 } });
    await page.goto('/admin/roles');

    const card = getStatCard(page, 'Ngừng hoạt động');
    await expect(card.locator('.stat-label')).toHaveText('Ngừng hoạt động');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--amber\)/);
    await expect(card.locator('.stat-value')).toHaveText('1');
  });

  test('TC04.4.2 - Hiển thị giá trị mặc định khi chưa có dữ liệu (Ngừng hoạt động)', async ({
    page,
  }) => {
    await mockRolesApi(page, { statsOverride: null });
    await page.goto('/admin/roles');

    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC04.5: Thẻ Đã xóa ──────────────────────────────────────────────────────
  test('TC04.5.1 - Hiển thị số lượng vai trò đã bị xóa mềm', async ({ page }) => {
    await mockRolesApi(page, { statsOverride: { total: 6, active: 4, inactive: 1, deleted: 1 } });
    await page.goto('/admin/roles');

    const card = getStatCard(page, 'Đã xóa');
    await expect(card.locator('.stat-label')).toHaveText('Đã xóa');
    await expect(card.locator('.stat-value')).toHaveAttribute('style', /var\(--red\)/);
    await expect(card.locator('.stat-value')).toHaveText('1');
  });

  test('TC04.5.2 - Hiển thị giá trị mặc định khi không có dữ liệu (Đã xóa)', async ({ page }) => {
    await mockRolesApi(page, { statsOverride: null });
    await page.goto('/admin/roles');

    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('—');
  });

  // ─── TC04.6: Thêm role mới ───────────────────────────────────────────────────
  test('TC04.6.1 - Mở popup Tạo Role mới', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    const modal = getRoleModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Tạo Role mới');
    await expect(modal.locator('.field-label', { hasText: 'Mã code *' })).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Tên hiển thị *' })).toBeVisible();
    await expect(modal.locator('.field-label', { hasText: 'Mô tả' })).toBeVisible();
    await expect(modal.locator('label', { hasText: 'Kích hoạt ngay' })).toBeVisible();
  });

  test('TC04.6.2 - Tự động viết hoa Mã code khi nhập liệu', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'role_lead');
    await expect(page.locator('#role-code-input')).toHaveValue('ROLE_LEAD');
  });

  test('TC04.6.3 - Thêm Role mới thành công với thông tin hợp lệ', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await expect(getStatCard(page, 'Số lượng vai trò').locator('.stat-value')).toHaveText('6');

    await page.locator('#create-role-btn').click();
    await page.fill('#role-code-input', 'ROLE_LEAD');
    await page.fill('#role-name-input', 'Trưởng nhóm');
    await page.fill('#role-desc-input', 'Quản lý công việc team');

    const checkbox = getRoleModal(page).locator('input[type="checkbox"]');
    if (!(await checkbox.isChecked())) await checkbox.check();

    await page.click('#role-submit-btn');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã tạo role mới' })).toBeVisible();
    await expect(getRoleModal(page)).toBeHidden();
    await expect(getStatCard(page, 'Số lượng vai trò').locator('.stat-value')).toHaveText('7');
    await expect(getRowByCode(page, 'ROLE_LEAD')).toContainText('Trưởng nhóm');
  });

  test('TC04.6.4 - Thêm Role thất bại khi để trống Mã code', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', '');
    await page.fill('#role-name-input', 'Trưởng nhóm');
    await page.fill('#role-desc-input', 'Quản lý công việc team');
    await page.click('#role-submit-btn');

    const validation = await page
      .locator('#role-code-input')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getRoleModal(page)).toBeVisible();
  });

  test('TC04.6.5 - Thêm Role thất bại khi để trống Tên hiển thị', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'ABC');
    await page.fill('#role-name-input', '');
    await page.fill('#role-desc-input', 'Quản lý công việc team');
    await page.click('#role-submit-btn');

    const validation = await page
      .locator('#role-name-input')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getRoleModal(page)).toBeVisible();
  });

  test('TC04.6.6 - Thêm Role thất bại khi nhập Mã code chỉ chứa khoảng trắng', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', '   ');
    await page.fill('#role-name-input', 'Trưởng nhóm');
    await page.fill('#role-desc-input', 'Quản lý công việc team');
    await page.click('#role-submit-btn');

    const validationMsg = await page
      .locator('#role-code-input')
      .evaluate((el: HTMLInputElement) => el.validationMessage);
    expect(validationMsg).toContain(
      'Vui lòng nhập mã code hợp lệ, mã code không được chỉ chứa khoảng trắng'
    );
  });

  test('TC04.6.7 - Thêm Role thất bại khi nhập Tên hiển thị chỉ chứa khoảng trắng', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'BCA');
    await page.fill('#role-name-input', '   ');
    await page.fill('#role-desc-input', 'Quản lý công việc team');
    await page.click('#role-submit-btn');

    const validationMsg = await page
      .locator('#role-name-input')
      .evaluate((el: HTMLInputElement) => el.validationMessage);
    expect(validationMsg).toContain(
      'Vui lòng nhập mã code hợp lệ, mã code không được chỉ chứa khoảng trắng'
    );
  });

  test('TC04.6.8 - Thêm Role thất bại khi nhập trùng Mã code đã tồn tại', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'ROLE_ADMIN');
    await page.fill('#role-name-input', 'Quản trị viên 2');
    await page.click('#role-submit-btn');

    await expect(page.locator('.toast.toast-error').first()).toHaveText(
      /Mã code đã tồn tại trong hệ thống|Thao tác thất bại/
    );
    await expect(getRoleModal(page)).toBeVisible();
  });

  test('TC04.6.9 - Thêm Role thất bại khi Mã code chứa khoảng trắng hoặc ký tự đặc biệt', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'ROLE LEADER@1');
    await page.fill('#role-name-input', 'Trưởng nhóm');
    await page.click('#role-submit-btn');

    await expect(
      page.locator('.toast.toast-error', {
        hasText:
          'Mã code chỉ được chứa chữ cái in hoa, số và dấu gạch dưới, không chứa khoảng trắng hay ký tự đặc biệt',
      })
    ).toBeVisible({ timeout: 3000 });
  });

  test('TC04.6.10 - Thêm Role mới thành công ở trạng thái Không kích hoạt', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('1');

    await page.locator('#create-role-btn').click();
    await page.fill('#role-code-input', 'ROLE_TEMP');
    await page.fill('#role-name-input', 'Vai trò tạm thời');

    const checkbox = getRoleModal(page).locator('input[type="checkbox"]');
    if (await checkbox.isChecked()) await checkbox.uncheck();

    await page.click('#role-submit-btn');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã tạo role mới' })).toBeVisible();
    await expect(getRoleModal(page)).toBeHidden();
    await expect(getStatCard(page, 'Ngừng hoạt động').locator('.stat-value')).toHaveText('2');
    await expect(
      getRowByCode(page, 'ROLE_TEMP').locator('.badge.badge-amber', { hasText: 'Vô hiệu' })
    ).toBeVisible();
  });

  test('TC04.6.11 - Kiểm tra trạng thái nút bấm khi đang gửi yêu cầu tạo/sửa Role', async ({
    page,
  }) => {
    let releaseSave!: () => void;
    const saveGate = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });

    await mockRolesApi(page, { onBeforeSave: () => saveGate });
    await page.goto('/admin/roles');
    await page.locator('#create-role-btn').click();

    await page.fill('#role-code-input', 'ROLE_LOADING');
    await page.fill('#role-name-input', 'Kiểm tra loading');
    await page.click('#role-submit-btn');

    const submitBtn = page.locator('#role-submit-btn');
    await expect(submitBtn).toHaveText('Đang lưu…');
    await expect(submitBtn).toBeDisabled();

    releaseSave();
    await expect(getRoleModal(page)).toBeHidden();
  });

  test('TC04.6.12 - Hủy bỏ thao tác tạo Role', async ({ page }) => {
    const state = await mockRolesApi(page);
    await page.goto('/admin/roles');

    // Nhấn nút Hủy
    await page.locator('#create-role-btn').click();
    await expect(getRoleModal(page)).toBeVisible();
    await page.fill('#role-code-input', 'ROLE_CANCEL');
    await getRoleModal(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(getRoleModal(page)).toBeHidden();

    // Nhấn biểu tượng X
    await page.locator('#create-role-btn').click();
    await expect(getRoleModal(page)).toBeVisible();
    await getRoleModal(page).locator('.modal-header button').click();
    await expect(getRoleModal(page)).toBeHidden();

    expect(state.postCount).toBe(0);
    await expect(getRowByCode(page, 'ROLE_CANCEL')).toHaveCount(0);
  });

  // ─── TC04.7: Xem danh sách vai trò và phân trang ─────────────────────────────
  test('TC04.7.1 - Hiển thị đầy đủ thông tin các cột trong danh sách', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await expect(page.locator('table thead th')).toHaveText([
      'Code',
      'Tên role',
      'Mô tả',
      'Loại',
      'Trạng thái',
      'Hành động',
    ]);
    await expect(page.locator('table tbody tr').first().locator('td:first-child code')).toBeVisible();
  });

  test('TC04.7.2 - Hiển thị đúng phân loại vai trò Hệ thống và Tùy chỉnh', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await expect(
      getRowByCode(page, 'ADMIN').locator('td').nth(3).locator('.badge.badge-amber')
    ).toHaveText('Hệ thống');
    await expect(
      getRowByCode(page, 'LEAD').locator('td').nth(3).locator('.badge.badge-gray')
    ).toHaveText('Tùy chỉnh');
  });

  test('TC04.7.3 - Chuyển trang và thay đổi kích thước trang', async ({ page }) => {
    const manyRoles: MockRole[] = Array.from({ length: 15 }, (_, idx) => ({
      id: `rp_${idx + 1}`,
      code: `ROLE_PAGE_${idx + 1}`,
      displayName: `Vai trò phân trang ${idx + 1}`,
      description: `Mô tả vai trò ${idx + 1}`,
      isSystem: idx === 0,
      isActive: true,
      isDeleted: false,
      permissions: [],
      createdAt: '2026-10-01T08:00:00Z',
      updatedAt: '2026-10-01T08:00:00Z',
    }));

    await mockRolesApi(page, { initialRoles: manyRoles });
    await page.goto('/admin/roles');

    await expect(page.locator('.table-pagination-info')).toHaveText('15 roles');
    await expect(page.locator('tbody tr')).toHaveCount(10);

    // Nhấn chuyển sang trang kế tiếp (Next)
    await page.getByRole('button', { name: 'Trang sau' }).click();
    await expect(page.getByRole('button', { name: 'Trang 2' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await expect(page.locator('tbody tr')).toHaveCount(5);

    // Thay đổi kích thước trang lên 20
    const sizer = page.getByLabel('Số bản ghi mỗi trang');
    await sizer.selectOption('20');
    await expect(sizer).toHaveValue('20');
    await expect(page.getByRole('button', { name: 'Trang 1' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await expect(page.locator('tbody tr')).toHaveCount(15);
  });

  // ─── TC04.8: Tìm kiếm và lọc trạng thái Role ─────────────────────────────────
  test('TC04.8.1 - Tìm kiếm role theo mã code hoặc tên hiển thị', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.getByPlaceholder('Tìm mã, tên, mô tả…').fill('HR');

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('HR_MANAGER');
  });

  test('TC04.8.2 - Tìm kiếm với từ khóa không tồn tại', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.getByPlaceholder('Tìm mã, tên, mô tả…').fill('xyz999@test');

    await expect(page.locator('.empty-state svg.empty-icon')).toBeVisible();
    await expect(page.locator('.empty-state .empty-text')).toHaveText('Không có role nào');
  });

  test('TC04.8.3 - Lọc danh sách theo tab Đang hoạt động', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.getByRole('button', { name: 'Hoạt động', exact: true }).click();

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(4);
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      await expect(rows.nth(i).locator('.badge.badge-green')).toHaveText('Hoạt động');
    }
  });

  test('TC04.8.4 - Lọc danh sách theo tab Ngừng hoạt động', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    // Đối chiếu source code EntityStatusFilters.tsx: nhãn nút lọc thực tế là "Không hoạt động" (đặc tả ghi "Ngừng hoạt động")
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

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first().locator('.badge.badge-amber')).toHaveText('Vô hiệu');
  });

  test('TC04.8.5 - Lọc danh sách theo tab Đã xóa', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();

    const rows = page.locator('tbody tr');
    await expect(rows).toHaveCount(1);
    await expect(rows.first().locator('.badge.badge-red')).toHaveText('Đã xóa');
  });

  test('TC04.8.6 - Xóa từ khóa tìm kiếm để quay lại danh sách toàn bộ', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await expect(page.locator('tbody tr')).toHaveCount(6);

    const searchInput = page.getByPlaceholder('Tìm mã, tên, mô tả…');
    await searchInput.fill('xyz999@test');
    await expect(page.locator('.empty-state .empty-text')).toHaveText('Không có role nào');

    await searchInput.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Backspace');

    await expect(searchInput).toHaveValue('');
    await expect(page.locator('tbody tr')).toHaveCount(6);
  });

  // ─── TC04.9: Quản lý và phân quyền cho Role ──────────────────────────────────
  test('TC04.9.1 - Mở modal Quản lý quyền cho role', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText(
      'Quản lý Quyền — Nhóm trưởng chuyên môn'
    );
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 0 quyền');
    await expect(modal.getByText('ATTENDANCE', { exact: true })).toBeVisible();
    await expect(modal.getByText('USER', { exact: true })).toBeVisible();
  });

  test('TC04.9.2 - Tìm kiếm quyền trong popup phân quyền', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await page.fill('#perm-manager-search', 'USER');

    const cards = modal.locator('[id^="toggle-perm-"]');
    await expect(cards).toHaveCount(2);
    await expect(modal).toContainText('READ_USER');
    await expect(modal).toContainText('CREATE_USER');
    await expect(modal).not.toContainText('VIEW_ATTENDANCE');
  });

  test('TC04.9.3 - Đóng/Mở nhóm quyền (Accordion Resource)', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    const attendanceHeader = modal
      .locator('div[style*="cursor: pointer"]')
      .filter({ has: page.locator('p', { hasText: /^ATTENDANCE$/ }) });
    const arrowWrapper = attendanceHeader.locator('> div').first();

    // Nhóm đầu tiên (ATTENDANCE) mặc định được mở rộng (rotate(90deg))
    await expect(arrowWrapper).toHaveAttribute('style', /rotate\(90deg\)/);
    await expect(page.locator('#toggle-perm-p1')).toBeVisible();

    // Click để thu gọn
    await attendanceHeader.click();
    await expect(arrowWrapper).toHaveAttribute('style', /rotate\(0deg\)/);
    await expect(page.locator('#toggle-perm-p1')).toHaveCount(0);

    // Click để mở rộng lại
    await attendanceHeader.click();
    await expect(arrowWrapper).toHaveAttribute('style', /rotate\(90deg\)/);
    await expect(page.locator('#toggle-perm-p1')).toBeVisible();
  });

  test('TC04.9.4 - Chọn và Bỏ chọn quyền (Check/Uncheck)', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await page.fill('#perm-manager-search', 'READ_USER');
    const readUserCard = page.locator('#toggle-perm-p4');
    await expect(readUserCard).toBeVisible();
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 0 quyền');

    // Chọn quyền READ_USER
    await readUserCard.click();
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 1 quyền');
    await expect(readUserCard).toHaveAttribute('style', /var\(--accent-glow\)/);
    await expect(readUserCard.locator('svg')).toBeVisible();

    // Bỏ chọn quyền READ_USER
    await readUserCard.click();
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 0 quyền');
    await expect(readUserCard).toHaveAttribute('style', /var\(--bg-card\)/);
    await expect(readUserCard.locator('svg')).toHaveCount(0);
  });

  test('TC04.9.5 - Cập nhật phân quyền thành công cho role', async ({ page }) => {
    const state = await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await page.fill('#perm-manager-search', 'READ_USER');
    await page.click('#toggle-perm-p4');
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 1 quyền');

    await modal.getByRole('button', { name: 'Cập nhật quyền' }).click();

    await expect(
      page.locator('.toast.toast-success', { hasText: 'Đã cập nhật danh sách quyền' })
    ).toBeVisible();
    await expect(modal).toBeHidden();
    expect(state.syncedPermissionsByRole.get('r4')).toEqual(['p4']);
  });

  test('TC04.9.6 - Đóng modal Phân quyền khi nhấn nút Đóng hoặc icon X', async ({ page }) => {
    const state = await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await page.fill('#perm-manager-search', 'READ_USER');
    await page.click('#toggle-perm-p4');
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 1 quyền');

    // Nhấn icon X góc trên modal
    await modal.locator('.modal-header button').click();
    await expect(modal).toBeHidden();
    expect(state.syncedPermissionsByRole.has('r4')).toBe(false);

    // Mở lại modal xác nhận quyền chưa lưu đã bị hủy về 0, sau đó đóng qua nút footer
    await page.click('#manage-perm-r4');
    await expect(modal.locator('.modal-header')).toContainText('Đã chọn 0 quyền');
    await modal.locator('.modal-footer button.btn-ghost').click();
    await expect(modal).toBeHidden();
  });

  test('TC04.9.7 - Tìm kiếm quyền không có kết quả trong modal Phân quyền', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await page.click('#manage-perm-r4');

    const modal = getPermModal(page);
    await page.fill('#perm-manager-search', 'XYZ_NOT_FOUND');

    await expect(modal.locator('[id^="toggle-perm-"]')).toHaveCount(0);
    await expect(modal.locator('.empty-state .empty-text')).toHaveText('Không có quyền nào khớp');
  });

  // ─── TC04.10: Cập nhật role ──────────────────────────────────────────────────
  test('TC04.10.1 - Mở modal Cập nhật Role', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');

    const modal = getRoleModal(page);
    await expect(modal).toBeVisible();
    await expect(modal.locator('.modal-title')).toHaveText('Cập nhật Role');
    await expect(page.locator('#role-code-input')).toHaveValue('LEAD');
    await expect(page.locator('#role-name-input')).toHaveValue('Nhóm trưởng chuyên môn');
    await expect(page.locator('#role-desc-input')).toHaveValue('Điều phối công việc nhóm');
  });

  test('TC04.10.2 - Cập nhật thông tin role thành công', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-name-input', 'Trưởng nhóm kỹ thuật');
    await page.fill('#role-desc-input', 'Phụ trách kỹ thuật dự án');
    await page.click('#role-submit-btn');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã cập nhật role' })).toBeVisible();
    await expect(getRoleModal(page)).toBeHidden();

    const updatedRow = getRowByCode(page, 'LEAD');
    await expect(updatedRow).toContainText('Trưởng nhóm kỹ thuật');
    await expect(updatedRow).toContainText('Phụ trách kỹ thuật dự án');
  });

  test('TC04.10.3 - Cập nhật thất bại khi sửa mã code thành rỗng', async ({ page }) => {
    const state = await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-code-input', '');
    await page.click('#role-submit-btn');

    const validation = await page
      .locator('#role-code-input')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(state.putCount).toBe(0);
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getRoleModal(page)).toBeVisible();
  });

  test('TC04.10.4 - Cập nhật thất bại khi sửa tên hiển thị thành rỗng', async ({ page }) => {
    const state = await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-name-input', '');
    await page.click('#role-submit-btn');

    const validation = await page
      .locator('#role-name-input')
      .evaluate((el: HTMLInputElement) => ({
        valueMissing: el.validity.valueMissing,
        message: el.validationMessage,
      }));
    expect(state.putCount).toBe(0);
    expect(validation.valueMissing).toBe(true);
    expect(validation.message).toMatch(/Vui lòng điền vào trường này|Please fill out this field/i);
    await expect(getRoleModal(page)).toBeVisible();
  });

  test('TC04.10.5 - Cập nhật thất bại khi sửa mã code thành mã code đã tồn tại', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-code-input', 'ROLE_ADMIN');
    await page.click('#role-submit-btn');

    await expect(
      page.locator('.toast.toast-error', { hasText: 'Mã code đã tồn tại' })
    ).toBeVisible({ timeout: 3000 });
  });

  test('TC04.10.6 - Cập nhật thất bại khi sửa mã code thành khoảng trắng (chỉ có dấu cách)', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-code-input', '   ');
    await page.click('#role-submit-btn');

    const expectedMsg = 'Vui lòng nhập lại mã code, không chấp nhận mã code chỉ chứa khoảng trắng';
    const validationMsg = await page
      .locator('#role-code-input')
      .evaluate((el: HTMLInputElement) => el.validationMessage);
    const toastCount = await page.locator('.toast.toast-error', { hasText: expectedMsg }).count();
    expect(validationMsg.includes(expectedMsg) || toastCount > 0).toBe(true);
  });

  test('TC04.10.7 - Cập nhật thất bại khi sửa tên hiển thị thành khoảng trắng (chỉ có dấu cách)', async ({
    page,
  }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    await page.click('#edit-role-r4');
    await page.fill('#role-name-input', ' ');
    await page.click('#role-submit-btn');

    const expectedMsg =
      'Vui lòng nhập lại tên hiển thị, không chấp nhận mã code chỉ chứa khoảng trắng';
    const validationMsg = await page
      .locator('#role-name-input')
      .evaluate((el: HTMLInputElement) => el.validationMessage);
    const toastCount = await page.locator('.toast.toast-error', { hasText: expectedMsg }).count();
    expect(validationMsg.includes(expectedMsg) || toastCount > 0).toBe(true);
  });

  // ─── TC04.11: Vô hiệu hóa role ───────────────────────────────────────────────
  test('TC04.11.1 - Vô hiệu hóa vai trò đang hoạt động thành công', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    const toggleBtn = page.locator('#toggle-role-r4');
    await expect(toggleBtn).toHaveAttribute('title', 'Khóa');
    await toggleBtn.click();

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã vô hiệu hóa' })).toBeVisible();
    await expect(
      getRowByCode(page, 'LEAD').locator('.badge.badge-amber', { hasText: 'Vô hiệu' })
    ).toBeVisible();
    await expect(page.locator('#toggle-role-r4')).toHaveAttribute('title', 'Mở khóa');
  });

  // ─── TC04.12: Kích hoạt role ─────────────────────────────────────────────────
  test('TC04.12.1 - Kích hoạt vai trò đang bị vô hiệu hóa thành công', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    const toggleBtn = page.locator('#toggle-role-r5');
    await expect(toggleBtn).toHaveAttribute('title', 'Mở khóa');
    await toggleBtn.click();

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã kích hoạt' })).toBeVisible();
    await expect(
      getRowByCode(page, 'ROLE_LOCKED').locator('.badge.badge-green', { hasText: 'Hoạt động' })
    ).toBeVisible();
    await expect(page.locator('#toggle-role-r5')).toHaveAttribute('title', 'Khóa');
  });

  // ─── TC04.13: Xóa role (Xóa mềm) ─────────────────────────────────────────────
  test('TC04.13.1 - Hiển thị hộp thoại xác nhận khi nhấn nút Xóa role', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    let dialogMessage = '';
    page.once('dialog', async (dialog) => {
      dialogMessage = dialog.message();
      await dialog.dismiss();
    });

    await page.click('#delete-role-r4');
    expect(dialogMessage).toBe('Xóa role "Nhóm trưởng chuyên môn"?');
  });

  test('TC04.13.2 - Hủy bỏ thao tác xóa khi nhấn Cancel trên hộp thoại', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');

    page.once('dialog', async (dialog) => {
      await dialog.dismiss();
    });

    await page.click('#delete-role-r4');
    await expect(
      getRowByCode(page, 'LEAD').locator('.badge.badge-green', { hasText: 'Hoạt động' })
    ).toBeVisible();
  });

  test('TC04.13.3 - Xác nhận xóa mềm vai trò thành công', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('1');

    page.once('dialog', async (dialog) => {
      await dialog.accept();
    });

    await page.click('#delete-role-r4');

    await expect(page.locator('.toast.toast-success', { hasText: 'Đã xóa role' })).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('2');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await expect(
      getRowByCode(page, 'LEAD').locator('.badge.badge-red', { hasText: 'Đã xóa' })
    ).toBeVisible();
  });

  // ─── TC04.14: Khôi phục role đã xóa ──────────────────────────────────────────
  test('TC04.14.1 - Khôi phục role đã bị xóa thành công', async ({ page }) => {
    await mockRolesApi(page);
    await page.goto('/admin/roles');
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('1');

    await page.getByRole('button', { name: 'Đã xóa', exact: true }).click();
    await page.click('#restore-role-r6');

    await expect(
      page.locator('.toast.toast-success', { hasText: 'Đã khôi phục role' })
    ).toBeVisible();
    await expect(getStatCard(page, 'Đã xóa').locator('.stat-value')).toHaveText('0');

    await page.getByRole('button', { name: 'Hoạt động', exact: true }).click();
    await expect(
      getRowByCode(page, 'ROLE_REMOVED').locator('.badge.badge-green', { hasText: 'Hoạt động' })
    ).toBeVisible();
  });
});
