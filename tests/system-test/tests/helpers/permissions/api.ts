import type { Page } from '@playwright/test';
import { DEFAULT_PERMISSIONS, type MockPermission } from './data';

export interface MockPermissionsOptions {
  initialPermissions?: MockPermission[];
  statsOverride?: { total?: number; active?: number; inactive?: number; deleted?: number } | null;
  onBeforeSave?: () => Promise<void>;
}

export async function mockPermissionsApi(page: Page, options: MockPermissionsOptions = {}) {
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
