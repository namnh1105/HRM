export const TEST_ACCOUNTS = {
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@worksphere.com',
    password: process.env.ADMIN_PASSWORD || 'Password123@',
  },
  hr: {
    email: process.env.HR_EMAIL || 'hr1@worksphere.com',
    password: process.env.HR_PASSWORD || '123456',
  },
  employee: {
    email: process.env.EMP_EMAIL || 'tester2@worksphere.com',
    password: process.env.EMP_PASSWORD || '123456789',
  },
  employeeNoShift: {
    email: process.env.EMP_NO_SHIFT_EMAIL || process.env.EMP_EMAIL || 'tester2@worksphere.com',
    password: process.env.EMP_NO_SHIFT_PASSWORD || process.env.EMP_PASSWORD || '123456789',
  },
  employeeLate: {
    email: process.env.EMP_LATE_EMAIL || process.env.EMP_EMAIL || 'tester2@worksphere.com',
    password: process.env.EMP_LATE_PASSWORD || process.env.EMP_PASSWORD || '123456789',
  },
  locked: {
    email: process.env.LOCKED_EMAIL || 'locked_user@hrm.com',
    password: process.env.LOCKED_PASSWORD || 'Password@123',
  },
  invalid: {
    notFoundEmail: 'notfound_user@hrm.com',
    wrongPassword: 'WrongPassword999',
    malformedEmail: 'adminhrm.com',
  },
};
