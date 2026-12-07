export interface MockPermission {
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

export interface MockRole {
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

export const DEFAULT_PERMISSIONS: MockPermission[] = [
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
export const DEFAULT_ROLES: MockRole[] = [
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

