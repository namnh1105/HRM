export type EmployeeRecord = {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  employmentStatus: string;
  [key: string]: string | number | undefined;
};

export const MOCK_EMPLOYEES: EmployeeRecord[] = [
  {
    id: 'employee-1',
    fullName: 'Trần Thị Mai',
    firstName: 'Mai',
    lastName: 'Trần Thị',
    email: 'mai.tran@company.com',
    phone: '0912345678',
    gender: 'FEMALE',
    dateOfBirth: '1995-05-12',
    idCardNumber: '012345678901',
    permanentAddress: 'Cầu Giấy, Hà Nội',
    currentAddress: 'Ba Đình, Hà Nội',
    bankName: 'Vietcombank',
    bankAccountNumber: '0123456789',
    taxCode: '1234567890',
    socialInsuranceNumber: '123456789012',
    healthInsuranceNumber: 'HN123456789',
    position: 'Chuyên viên nhân sự',
    employmentStatus: 'ACTIVE',
    joinDate: '2022-01-15',
    leaveDate: '',
    storeId: 'store-1',
    storeName: 'Chi nhánh Hà Nội',
    createdAt: '2022-01-15T08:00:00Z',
    updatedAt: '2025-01-15T08:00:00Z',
  },
  {
    id: 'employee-2',
    fullName: 'Nguyễn Văn Bình',
    firstName: 'Bình',
    lastName: 'Nguyễn Văn',
    email: 'binh.nguyen@company.com',
    phone: '0987654321',
    employmentStatus: 'INACTIVE',
    createdAt: '2023-02-10T08:00:00Z',
  },
  {
    id: 'employee-3',
    fullName: 'Lê Hoàng Nam',
    firstName: 'Nam',
    lastName: 'Lê Hoàng',
    email: 'nam.le@company.com',
    phone: '0901111222',
    employmentStatus: 'TERMINATED',
    createdAt: '2021-08-20T08:00:00Z',
  },
  {
    id: 'employee-4',
    fullName: 'Phạm Thu Hà',
    firstName: 'Hà',
    lastName: 'Phạm Thu',
    email: 'ha.pham@company.com',
    phone: '0902222333',
    employmentStatus: 'ACTIVE',
    createdAt: '2024-03-01T08:00:00Z',
  },
  {
    id: 'employee-5',
    fullName: 'Đỗ Quang Huy',
    firstName: 'Huy',
    lastName: 'Đỗ Quang',
    email: 'huy.do@company.com',
    phone: '0903333444',
    employmentStatus: 'INACTIVE',
    createdAt: '2024-06-18T08:00:00Z',
  },
];

export const MOCK_EMPLOYEE_STATS = {
  total: 50,
  active: 42,
  inactive: 5,
  deleted: 3,
};

export const MOCK_STORES = [
  { id: 'store-1', name: 'Chi nhánh Hà Nội' },
  { id: 'store-2', name: 'Chi nhánh Hồ Chí Minh' },
];

export const MOCK_DEGREES = [
  {
    id: 'degree-1',
    degreeName: 'Cử nhân Quản trị nhân lực',
    degreeLevel: 'BACHELOR',
    major: 'Quản trị nhân lực',
    institution: 'Đại học Kinh tế Quốc dân',
    graduationDate: '2017-06-30',
    gpa: 3.4,
  },
];

export const MOCK_CONTRACTS = [
  {
    id: 'contract-1',
    contractType: 'DEFINITE_TERM',
    startDate: '2024-01-01',
    endDate: '2025-01-01',
    baseSalary: 12000000,
    status: 'ACTIVE',
  },
];

export const MOCK_INSURANCE_REGISTRATIONS = [
  {
    id: 'insurance-1',
    insuranceName: 'Bảo hiểm xã hội',
    registrationNumber: 'BHXH-001',
    startDate: '2022-02-01',
    endDate: '2025-02-01',
    status: 'ACTIVE',
  },
];
