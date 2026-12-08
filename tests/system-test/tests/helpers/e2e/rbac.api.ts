import type { Page, Route } from '@playwright/test';

export type RbacPermission = {
  id: string;
  code: string;
  displayName: string;
  resource: string;
  action: string;
  isSystem: boolean;
  isActive: boolean;
};

export type RbacRole = {
  id: string;
  code: string;
  displayName: string;
  description: string | null;
  isSystem: boolean;
  isActive: boolean;
  isDeleted: boolean;
  permissions: RbacPermission[];
  createdAt: string;
  updatedAt: string;
};

export type RbacUser = {
  id: string;
  email: string;
  username: string;
  isActive: boolean;
  isDeleted: boolean;
  roles: string[];
  createdAt: string;
};

const DEFAULT_PERMS: RbacPermission[] = [
  { id: 'p-view-emp', code: 'VIEW_EMPLOYEE', displayName: 'Xem nhân viên', resource: 'EMPLOYEE', action: 'VIEW', isSystem: true, isActive: true },
  { id: 'p-view-att', code: 'VIEW_ATTENDANCE', displayName: 'Xem chấm công', resource: 'ATTENDANCE', action: 'VIEW', isSystem: true, isActive: true },
  { id: 'p-view-store', code: 'VIEW_STORE', displayName: 'Xem chi nhánh', resource: 'STORE', action: 'VIEW', isSystem: true, isActive: true },
  { id: 'p-create-emp', code: 'CREATE_EMPLOYEE', displayName: 'Tạo nhân viên', resource: 'EMPLOYEE', action: 'CREATE', isSystem: true, isActive: true },
];

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/**
 * Stateful E2E mock cho luồng RBAC (Roles + Permissions + Users + Auth + HR pages),
 * kiểm tra quyền/trạng thái khóa theo thời gian thực ở mỗi request như HRM_BE.
 */
export function createRbacState() {
  const hrRole: RbacRole = {
    id: 'r-hr',
    code: 'ROLE_HR',
    displayName: 'Nhân sự',
    description: 'Quản lý nhân sự',
    isSystem: true,
    isActive: true,
    isDeleted: false,
    permissions: [...DEFAULT_PERMS],
    createdAt: '2026-10-01T08:00:00Z',
    updatedAt: '2026-10-01T08:00:00Z',
  };

  return {
    permissions: [...DEFAULT_PERMS],
    roles: [
      {
        id: 'r-admin',
        code: 'ROLE_ADMIN',
        displayName: 'Quản trị viên',
        description: 'Toàn quyền hệ thống',
        isSystem: true,
        isActive: true,
        isDeleted: false,
        permissions: [...DEFAULT_PERMS],
        createdAt: '2026-10-01T08:00:00Z',
        updatedAt: '2026-10-01T08:00:00Z',
      },
      hrRole,
    ] as RbacRole[],
    users: [
      {
        id: 'u-admin',
        email: 'admin@worksphere.com',
        username: 'admin',
        isActive: true,
        isDeleted: false,
        roles: ['ROLE_ADMIN'],
        createdAt: '2026-10-01T08:00:00Z',
      },
      {
        id: 'u-tester-e2e',
        email: 'tester_e2e@worksphere.com',
        username: 'tester_e2e',
        isActive: true,
        isDeleted: false,
        roles: [],
        createdAt: '2026-10-02T08:00:00Z',
      },
      {
        id: 'u-hr-test',
        email: 'hr_test@worksphere.com',
        username: 'hr_test',
        isActive: true,
        isDeleted: false,
        roles: ['ROLE_HR'],
        createdAt: '2026-10-02T08:00:00Z',
      },
    ] as RbacUser[],
    mutatedAfterRevoke: 0,
  };
}

export type RbacState = ReturnType<typeof createRbacState>;

function resolveEffectivePermissions(state: RbacState, user: RbacUser): string[] {
  if (user.roles.some((code) => code.includes('ADMIN'))) {
    return [
      'MANAGE_USER',
      'CREATE_USER',
      'UPDATE_USER',
      'DELETE_USER',
      'MANAGE_USER_ROLE',
      'READ_USER_ROLE',
      'MANAGE_ROLES',
      'MANAGE_PERMISSIONS',
      'VIEW_EMPLOYEE',
      'VIEW_ATTENDANCE',
      'VIEW_STORE',
    ];
  }
  const codes = new Set<string>();
  for (const roleCode of user.roles) {
    const role = state.roles.find((r) => r.code === roleCode || r.id === roleCode);
    if (role && role.isActive && !role.isDeleted) {
      for (const p of role.permissions) codes.add(p.code);
    }
  }
  return Array.from(codes);
}

export async function attachRbacMock(page: Page, state: RbacState) {
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const pathname = url.pathname;
    const method = req.method();

    const auth = req.headers()['authorization'] ?? '';
    const tokenEmail = auth.startsWith('Bearer token:') ? auth.slice('Bearer token:'.length) : null;
    const caller = tokenEmail ? state.users.find((u) => u.email === tokenEmail) : undefined;

    // ─── Auth endpoints ───────────────────────────────────────────────────────
    if (pathname.endsWith('/auth/login') && method === 'POST') {
      const body = req.postDataJSON() as { email?: string };
      const user = state.users.find((u) => u.email === body.email);
      if (!user) return json(route, { success: false, message: 'Email hoặc mật khẩu không đúng' }, 401);
      if (!user.isActive || user.isDeleted) {
        return json(route, { success: false, message: 'Tài khoản đã bị khóa' }, 403);
      }
      const permissions = resolveEffectivePermissions(state, user);
      return json(route, {
        success: true,
        data: {
          accessToken: `token:${user.email}`,
          refreshToken: `refresh:${user.email}`,
          user: {
            id: user.id,
            email: user.email,
            username: user.username,
            roles: user.roles,
            permissions,
            isActive: user.isActive,
          },
        },
      });
    }

    if (pathname.endsWith('/auth/refresh-token')) {
      return json(route, { success: false, message: 'Refresh denied' }, 401);
    }

    // Kiểm tra user bị khóa hoặc hết quyền ngay lập tức trên mọi API nghiệp vụ
    if (caller && (!caller.isActive || caller.isDeleted)) {
      return json(route, { success: false, message: 'Tài khoản đã bị khóa' }, 401);
    }

    // ─── Roles ────────────────────────────────────────────────────────────────
    if (pathname.endsWith('/roles/stats')) {
      return json(route, {
        success: true,
        data: {
          total: state.roles.length,
          active: state.roles.filter((r) => r.isActive && !r.isDeleted).length,
          inactive: state.roles.filter((r) => !r.isActive && !r.isDeleted).length,
          deleted: state.roles.filter((r) => r.isDeleted).length,
        },
      });
    }
    if (pathname.endsWith('/roles/active')) {
      return json(route, {
        success: true,
        data: state.roles
          .filter((r) => r.isActive && !r.isDeleted)
          .map((r) => ({ id: r.id, code: r.code, displayName: r.displayName })),
      });
    }
    const userRolesGet = pathname.match(/\/users\/([^/]+)\/roles$/);
    if (userRolesGet && method === 'GET') {
      const user = state.users.find((u) => u.id === userRolesGet[1]);
      return json(route, {
        success: true,
        data: (user?.roles ?? []).map((code) => {
          const roleObj = state.roles.find((r) => r.code === code) ?? { id: code, code, displayName: code };
          return { id: `${user?.id}-${roleObj.id}`, role: roleObj };
        }),
      });
    }

    if (pathname.endsWith('/roles') && method === 'GET') {
      return json(route, {
        success: true,
        data: state.roles,
        pagination: { page: 0, size: 100, totalItems: state.roles.length, totalPages: 1 },
      });
    }
    if (pathname.endsWith('/roles') && method === 'POST') {
      const body = req.postDataJSON() as { code: string; displayName: string; description?: string; isActive?: boolean };
      const created: RbacRole = {
        id: `r-${state.roles.length + 1}`,
        code: body.code,
        displayName: body.displayName,
        description: body.description ?? null,
        isSystem: false,
        isActive: body.isActive ?? true,
        isDeleted: false,
        permissions: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      state.roles.push(created);
      return json(route, { success: true, data: created }, 201);
    }

    const rolePermSync = pathname.match(/\/roles\/([^/]+)\/permissions$/);
    if (rolePermSync && (method === 'PUT' || method === 'POST')) {
      const role = state.roles.find((r) => r.id === rolePermSync[1]);
      if (!role) return json(route, { success: false, message: 'Role not found' }, 404);
      const body = req.postDataJSON() as { permissionIds?: string[] };
      const ids = body.permissionIds ?? [];
      role.permissions = state.permissions.filter((p) => ids.includes(p.id));
      return json(route, { success: true, data: role });
    }

    const rolePermGet = pathname.match(/\/roles\/([^/]+)\/permissions$/);
    if (rolePermGet && method === 'GET') {
      const role = state.roles.find((r) => r.id === rolePermGet[1]);
      return json(route, { success: true, data: role?.permissions ?? [] });
    }

    // ─── Permissions ──────────────────────────────────────────────────────────
    if (pathname.endsWith('/permissions/active')) {
      return json(route, { success: true, data: state.permissions });
    }

    // ─── Users ────────────────────────────────────────────────────────────────
    if (pathname.endsWith('/users/stats')) {
      return json(route, {
        success: true,
        data: {
          total: state.users.length,
          active: state.users.filter((u) => u.isActive).length,
          inactive: state.users.filter((u) => !u.isActive).length,
          deleted: 0,
        },
      });
    }
    if (pathname.endsWith('/users') && method === 'GET') {
      return json(route, {
        success: true,
        data: state.users,
        pagination: { page: 0, size: 100, totalItems: state.users.length, totalPages: 1 },
      });
    }

    const userRoleMatch = pathname.match(/\/users\/([^/]+)\/roles\/([^/]+)$/);
    if (userRoleMatch) {
      const [, userId, roleId] = userRoleMatch;
      const user = state.users.find((u) => u.id === userId);
      const role = state.roles.find((r) => r.id === roleId);
      if (!user || !role) return json(route, { success: false, message: 'Not found' }, 404);
      if (method === 'POST') {
        if (!user.roles.includes(role.code)) {
          user.roles.push(role.code);
        }
        return json(route, { success: true, data: user });
      }
      if (method === 'DELETE') {
        user.roles = user.roles.filter((c) => c !== role.code);
        return json(route, { success: true, data: user });
      }
    }

    const userToggleMatch = pathname.match(/\/users\/([^/]+)\/(activate|deactivate)$/);
    if (userToggleMatch && (method === 'POST' || method === 'PATCH')) {
      const [, userId, action] = userToggleMatch;
      const user = state.users.find((u) => u.id === userId);
      if (!user) return json(route, { success: false, message: 'Not found' }, 404);
      user.isActive = action === 'activate';
      return json(route, { success: true, data: user });
    }

    // ─── HR Endpoints (kiểm tra quyền thực tế của caller) ─────────────────────
    const callerPerms = caller ? resolveEffectivePermissions(state, caller) : [];
    if (pathname.includes('/employees')) {
      if (caller && !callerPerms.includes('VIEW_EMPLOYEE')) {
        return json(route, { success: false, message: 'Forbidden' }, 403);
      }
      if (method !== 'GET' && caller && !callerPerms.includes('CREATE_EMPLOYEE')) {
        return json(route, { success: false, message: 'Forbidden' }, 403);
      }
      if (method === 'POST') {
        state.mutatedAfterRevoke++;
        return json(route, { success: true, data: { id: 'emp-new' } }, 201);
      }
      if (pathname.endsWith('/employees/stats')) {
        return json(route, { success: true, data: { total: 1, active: 1, inactive: 0, deleted: 0 } });
      }
      return json(route, {
        success: true,
        data: [
          { id: 'emp-1', fullName: 'Nguyễn Văn An', email: 'an@worksphere.com', employmentStatus: 'ACTIVE' },
        ],
        pagination: { page: 0, size: 10, totalItems: 1, totalPages: 1 },
      });
    }

    if (pathname.includes('/stores')) {
      if (caller && !callerPerms.includes('VIEW_STORE')) {
        return json(route, { success: false, message: 'Forbidden' }, 403);
      }
      return json(route, {
        success: true,
        data: [{ id: 'store-1', name: 'Trụ sở chính Hà Nội', code: 'HN_HQ', isActive: true }],
      });
    }

    if (pathname.includes('/attendances')) {
      if (caller && !callerPerms.includes('VIEW_ATTENDANCE')) {
        return json(route, { success: false, message: 'Forbidden' }, 403);
      }
      return json(route, { success: true, data: [] });
    }

    // Trả về rỗng cho các endpoint phụ (audit-logs, stats khác...) để không gửi token giả lên server thật gây 401
    return json(route, { success: true, data: [] });
  });
}

