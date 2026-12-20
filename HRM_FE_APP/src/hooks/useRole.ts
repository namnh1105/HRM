import { useSelector } from 'react-redux';
import { RootState } from '../store';
import { hasRole, isManagerRole, normalizeRoleCode, getRoleCodes } from '../utils/roleUtils';

export { hasRole, isManagerRole, normalizeRoleCode, getRoleCodes };

/**
 * Hook to get the current user's role and store information.
 */
export const useRole = () => {
  const { user, roles, storeId } = useSelector((state: RootState) => state.auth);

  // Both MANAGER, HR, ADMIN, SUPER_ADMIN have manager privileges (scheduling, store shifts, employee management)
  const isManager = isManagerRole(roles);
  const isHR = hasRole(roles, 'HR');
  const isAdmin = hasRole(roles, ['ADMIN', 'SUPER_ADMIN']);
  const isEmployee = hasRole(roles, ['EMPLOYEE', 'USER']);
  
  // For managers, we often need to filter data by their assigned store
  const currentStoreId = storeId || user?.storeId || user?.employee?.storeId;

  return {
    isManager,
    isHR,
    isAdmin,
    isEmployee,
    roles,
    user,
    storeId: currentStoreId,
  };
};

