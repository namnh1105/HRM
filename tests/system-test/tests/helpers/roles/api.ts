import type { Page } from '@playwright/test';
import { DEFAULT_PERMISSIONS, DEFAULT_ROLES, type MockPermission, type MockRole } from './data';

export interface MockApiOptions {
  initialRoles?: MockRole[];
  initialPermissions?: MockPermission[];
  statsOverride?: { total?: number; active?: number; inactive?: number; deleted?: number } | null;
  onBeforeSave?: () => Promise<void>;
}

/**
 * Stateful API mock bám sát 100% contract của RoleController & PermissionController (HRM_BE),
 * đảm bảo mỗi test case có dữ liệu độc lập, không làm bẩn DB dùng chung và phản ánh đúng RTK Query refetch.
 */
export async function mockRolesApi(page: Page, options: MockApiOptions = {}) {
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
