import { hasRole, isManagerRole, normalizeRoleCode, getRoleCodes } from '../../src/utils/roleUtils';

describe('roleUtils', () => {
  describe('normalizeRoleCode', () => {
    it('should trim and uppercase role code', () => {
      expect(normalizeRoleCode('  hr  ')).toBe('HR');
      expect(normalizeRoleCode('manager')).toBe('MANAGER');
      expect(normalizeRoleCode(null)).toBe('');
      expect(normalizeRoleCode(undefined)).toBe('');
    });
  });

  describe('getRoleCodes', () => {
    it('should normalize and deduplicate roles array', () => {
      expect(getRoleCodes(['hr', 'HR', 'manager'])).toEqual(['HR', 'MANAGER']);
      expect(getRoleCodes(null)).toEqual([]);
    });
  });

  describe('hasRole', () => {
    it('should correctly match single role regardless of case', () => {
      expect(hasRole(['HR'], 'hr')).toBe(true);
      expect(hasRole(['hr'], 'HR')).toBe(true);
      expect(hasRole(['ROLE_HR'], 'HR')).toBe(true);
      expect(hasRole(['USER'], 'HR')).toBe(false);
    });

    it('should correctly match multiple role targets', () => {
      expect(hasRole(['HR'], ['MANAGER', 'HR', 'ADMIN'])).toBe(true);
      expect(hasRole(['USER'], ['MANAGER', 'HR', 'ADMIN'])).toBe(false);
      expect(hasRole(['ROLE_MANAGER'], ['MANAGER', 'HR'])).toBe(true);
    });

    it('should return false for empty or non-array roles', () => {
      expect(hasRole([], 'HR')).toBe(false);
      expect(hasRole(null, 'HR')).toBe(false);
      expect(hasRole(undefined, 'HR')).toBe(false);
    });
  });

  describe('isManagerRole', () => {
    it('should recognize HR as manager role', () => {
      expect(isManagerRole(['HR'])).toBe(true);
      expect(isManagerRole(['hr'])).toBe(true);
      expect(isManagerRole(['ROLE_HR'])).toBe(true);
    });

    it('should recognize MANAGER and ADMIN as manager role', () => {
      expect(isManagerRole(['MANAGER'])).toBe(true);
      expect(isManagerRole(['manager'])).toBe(true);
      expect(isManagerRole(['ADMIN'])).toBe(true);
      expect(isManagerRole(['SUPER_ADMIN'])).toBe(true);
    });

    it('should reject non-management roles', () => {
      expect(isManagerRole(['USER'])).toBe(false);
      expect(isManagerRole(['EMPLOYEE'])).toBe(false);
      expect(isManagerRole([])).toBe(false);
    });
  });
});
