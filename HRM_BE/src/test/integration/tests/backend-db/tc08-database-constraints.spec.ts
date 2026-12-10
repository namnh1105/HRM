import { randomUUID } from 'crypto';
import { test, expect } from '../../src/fixtures/test.fixture';
import { authHeaders } from '../../src/api/AuthApi';
import { ENDPOINTS } from '../../src/constants/endpoints';
import { TEST_ACCOUNTS } from '../../src/data/auth.data';
import { loadContractPdf } from '../../src/utils/file-helper';

test.describe('TC08 - Tích hợp Giao dịch CSDL & Ràng buộc (Backend - PostgreSQL)', () => {
  const cleanupContracts: string[] = [];
  const cleanupDepartments: string[] = [];
  const cleanupShifts: string[] = [];
  const cleanupEmployees: string[] = [];

  test.afterAll(async ({ request }) => {
    const { AuthApi } = await import('../../src/api/AuthApi');
    const auth = new AuthApi(request);
    let token = '';
    try {
      token = (await auth.login('admin')).accessToken;
    } catch {
      token = (await auth.login('hr')).accessToken;
    }

    for (const id of cleanupContracts) {
      await request.delete(ENDPOINTS.contracts.byId(id), { headers: authHeaders(token) }).catch(() => {});
    }
    for (const id of cleanupEmployees) {
      await request.delete(ENDPOINTS.employees.byId(id), { headers: authHeaders(token) }).catch(() => {});
    }
    for (const id of cleanupDepartments) {
      await request.delete(ENDPOINTS.departments.byId(id), { headers: authHeaders(token) }).catch(() => {});
    }
    for (const id of cleanupShifts) {
      await request.delete(ENDPOINTS.workShifts.byId(id), { headers: authHeaders(token) }).catch(() => {});
    }
  });

  test('TC08.1.3 - Giao dịch Commit thành công khi ghi đa bảng và đọc lại từ API đồng nhất 100%', async ({
    request,
    authApi,
    employeeApi,
    contractApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const employeeId = await employeeApi.getFirstActiveId(accessToken);
    test.skip(!employeeId, 'Không có nhân viên hoạt động để tạo hợp đồng');

    const createRes = await contractApi.createMultipart(accessToken, {
      employeeId: employeeId!,
      contractType: 'MONTHLY',
      startDate: '2026-10-01',
      endDate: '2027-10-01',
      baseSalary: '17500000',
      allowance: '1200000',
      file: loadContractPdf(),
    });

    expect(createRes.status()).toBe(201);
    const createdBody = await createRes.json();
    const contractId = createdBody.data?.id as string;
    expect(contractId).toBeTruthy();
    cleanupContracts.push(contractId);

    const readBackRes = await request.get(ENDPOINTS.contracts.byId(contractId), {
      headers: authHeaders(accessToken),
    });
    expect(readBackRes.status()).toBe(200);
    const readBackBody = await readBackRes.json();
    expect(readBackBody.data.id).toBe(contractId);
    expect(readBackBody.data.employeeId).toBe(employeeId);
    expect(readBackBody.data.baseSalary).toBe(17500000);
    expect(readBackBody.data.allowance).toBe(1200000);
  });

  test('TC08.2.1 - Ràng buộc khóa ngoại khi tạo hợp đồng với employeeId không tồn tại', async ({
    authApi,
    contractApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const nonExistentEmployeeId = randomUUID();

    const res = await contractApi.createMultipart(accessToken, {
      employeeId: nonExistentEmployeeId,
      contractType: 'MONTHLY',
      startDate: '2026-10-01',
      baseSalary: '10000000',
    });

    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.message).toContain(nonExistentEmployeeId);
  });

  test('TC08.2.2 - Ràng buộc khóa ngoại khi tạo Phòng ban gắn với storeId không tồn tại', async ({
    request,
    authApi,
  }) => {
    const { accessToken } = await authApi.login('admin');
    const nonExistentStoreId = randomUUID();
    const uniqueCode = `DEP_${Date.now().toString().slice(-6)}`;

    const res = await request.post(ENDPOINTS.departments.base, {
      headers: authHeaders(accessToken),
      data: {
        code: uniqueCode,
        name: 'Phong Test Store Ao',
        storeId: nonExistentStoreId,
      },
    });

    expect(res.status()).toBe(404);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.message).toContain(nonExistentStoreId);
  });

  test('TC08.2.3 - Ràng buộc toàn vẹn khi Xóa phòng ban đang có nhân viên trực thuộc', async ({
    request,
    authApi,
  }) => {
    const { accessToken } = await authApi.login('admin');
    const suffix = Date.now().toString().slice(-5);

    const deptRes = await request.post(ENDPOINTS.departments.base, {
      headers: authHeaders(accessToken),
      data: {
        code: `IT_${suffix}`,
        name: `Phòng IT ${suffix}`,
      },
    });
    expect(deptRes.status()).toBe(201);
    const deptId = (await deptRes.json()).data.id as string;
    cleanupDepartments.push(deptId);

    // Gán nhân viên đang làm việc trực thuộc phòng ban này
    const empRes = await request.post(ENDPOINTS.employees.base, {
      headers: authHeaders(accessToken),
      data: {
        employeeCode: `EIT_${suffix}`,
        firstName: 'NhanVien',
        lastName: 'IT',
        email: `emp.it.${suffix}@worksphere.com`,
        departmentId: deptId,
        status: 'ACTIVE',
      },
    });
    expect(empRes.status()).toBe(201);
    const empId = (await empRes.json()).data.id as string;
    cleanupEmployees.push(empId);

    const deleteRes = await request.delete(ENDPOINTS.departments.byId(deptId), {
      headers: authHeaders(accessToken),
    });

    // Kỳ vọng TC08.2.3: Chặn thao tác xóa khi còn nhân sự trực thuộc với HTTP 400 hoặc 409
    expect([400, 409]).toContain(deleteRes.status());
  });

  test('TC08.3.1 - Ràng buộc duy nhất (Unique Constraint) cho Mã phòng ban (department.code)', async ({
    request,
    authApi,
  }) => {
    const { accessToken } = await authApi.login('admin');
    const code = `HRD_${Date.now().toString().slice(-5)}`;

    const firstRes = await request.post(ENDPOINTS.departments.base, {
      headers: authHeaders(accessToken),
      data: { code, name: 'Phòng Nhân Sự 1' },
    });
    expect(firstRes.status()).toBe(201);
    cleanupDepartments.push((await firstRes.json()).data.id);

    const dupRes = await request.post(ENDPOINTS.departments.base, {
      headers: authHeaders(accessToken),
      data: { code, name: 'Phòng Nhân Sự 2' },
    });

    expect(dupRes.status()).toBe(400);
    const body = await dupRes.json();
    expect(body.message).toContain(code);
  });

  test('TC08.3.2 - Ràng buộc duy nhất cho Mã ca làm việc (work_shift.code)', async ({
    authApi,
    shiftApi,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const code = `HC_${Date.now().toString().slice(-6)}`;

    const firstRes = await shiftApi.create(accessToken, {
      code,
      name: 'Ca Hành Chính Gốc',
      startTime: '08:00',
      endTime: '17:00',
    });
    expect(firstRes.status()).toBe(201);
    cleanupShifts.push((await firstRes.json()).data.id);

    const dupRes = await shiftApi.create(accessToken, {
      code,
      name: 'Ca Hành Chính Mới',
      startTime: '08:30',
      endTime: '17:30',
    });

    expect([400, 409]).toContain(dupRes.status());
  });

  test('TC08.3.3 - Ràng buộc duy nhất cho Email tài khoản người dùng (user.email)', async ({
    request,
  }) => {
    const existingEmail = TEST_ACCOUNTS.admin.email;

    const dupRes = await request.post(ENDPOINTS.auth.register, {
      data: {
        givenName: 'Duplicate',
        familyName: 'Admin',
        email: existingEmail,
        password: 'Password123@',
      },
    });

    expect(dupRes.status()).toBe(400);
    const body = await dupRes.json();
    expect(body.message.toLowerCase()).toContain(existingEmail.toLowerCase());
  });

  test('TC08.3.4 - Cập nhật thông tin phòng ban giữ nguyên Mã code của chính nó không bị báo lỗi trùng', async ({
    request,
    authApi,
  }) => {
    const { accessToken } = await authApi.login('admin');
    const code = `ITD_${Date.now().toString().slice(-5)}`;

    const createRes = await request.post(ENDPOINTS.departments.base, {
      headers: authHeaders(accessToken),
      data: { code, name: 'Phòng IT Cũ' },
    });
    expect(createRes.status()).toBe(201);
    const deptId = (await createRes.json()).data.id as string;
    cleanupDepartments.push(deptId);

    const updateRes = await request.put(ENDPOINTS.departments.byId(deptId), {
      headers: authHeaders(accessToken),
      data: {
        code,
        name: 'Phòng Công Nghệ Thông Tin',
      },
    });

    expect(updateRes.status()).toBe(200);
    const updatedBody = await updateRes.json();
    expect(updatedBody.data.code).toBe(code);
    expect(updatedBody.data.name).toBe('Phòng Công Nghệ Thông Tin');
  });
});
