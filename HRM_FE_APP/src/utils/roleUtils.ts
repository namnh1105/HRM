export type RoleCode = string;

/**
 * Normalize role string: trim and uppercase
 */
export const normalizeRoleCode = (role: unknown): string =>
  (typeof role === 'string' ? role : '').trim().toUpperCase();

/**
 * Get distinct normalized list of role codes
 */
export const getRoleCodes = (roles: unknown): string[] => {
  if (!Array.isArray(roles)) return [];
  const codes = roles.map(normalizeRoleCode).filter(Boolean);
  return Array.from(new Set(codes));
};

/**
 * Check if the given roles list contains the target role(s).
 * Case-insensitive, prefix-tolerant (supports 'HR', 'hr', 'ROLE_HR', etc.)
 */
export const hasRole = (roles: unknown, targetRole: string | string[]): boolean => {
  const codes = getRoleCodes(roles);
  const targetList = (Array.isArray(targetRole) ? targetRole : [targetRole])
    .map(normalizeRoleCode)
    .filter(Boolean);

  if (targetList.length === 0 || codes.length === 0) return false;

  return codes.some((code) =>
    targetList.some((target) => {
      if (code === target) return true;
      if (code === `ROLE_${target}`) return true;
      if (code.includes(target)) return true; // e.g. ROLE_HR, SYS_HR
      if (code.endsWith(`_${target}`)) return true;
      return false;
    })
  );
};

/**
 * Check if user has management/HR privileges:
 * MANAGER, HR, ADMIN, SUPER_ADMIN
 */
export const isManagerRole = (roles: unknown): boolean => {
  return hasRole(roles, ['MANAGER', 'HR', 'ADMIN', 'SUPER_ADMIN']);
};
