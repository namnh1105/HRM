import type { Page, Route } from '@playwright/test';

export type E2eStore = {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  email: string;
  isActive: boolean;
  createdAt: string;
};

export type E2eWorkShift = {
  id: string;
  name: string;
  code: string;
  startTime: string;
  endTime: string;
  breakDuration: number;
  isActive: boolean;
  isNightShift: boolean;
  createdAt: string;
};

export type E2eEmployee = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  storeId: string;
  storeName: string;
  position: string;
  employmentStatus: 'ACTIVE' | 'INACTIVE' | 'TERMINATED';
  accountLocked?: boolean;
  scheduledShifts?: number;
  createdAt: string;
};

export type E2eContract = {
  id: string;
  contractCode: string;
  employeeId: string;
  employeeName: string;
  contractType: 'MONTHLY' | 'PART_TIME' | 'PROBATION' | 'DEFINITE_TERM';
  startDate: string;
  endDate: string | null;
  baseSalary: number;
  salaryCoefficient: number;
  allowance: number;
  status: 'ACTIVE' | 'EXPIRED' | 'TERMINATED';
};

export type E2eAttendance = {
  id: string;
  employeeId: string;
  employeeName: string;
  storeId: string;
  workShiftId?: string;
  workDate: string;
  checkInTime?: string;
  checkOutTime?: string;
  workingHours?: number;
  lateMinutes?: number;
  status: 'ON_TIME' | 'LATE' | 'ABSENT' | 'LEAVE';
};

export type E2eLeaveRequest = {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
};

export type E2ePayroll = {
  id: string;
  employeeId: string;
  employeeName: string;
  month: number;
  year: number;
  baseSalary: number;
  salaryCoefficient: number;
  workingDays: number;
  actualWorkingDays: number;
  workingHours: number;
  allowance: number;
  latePenalty: number;
  lateCount: number;
  netSalary: number;
  status: 'DRAFT' | 'CONFIRMED' | 'PAID';
};

export type HrE2eState = {
  stores: E2eStore[];
  workShifts: E2eWorkShift[];
  employees: E2eEmployee[];
  contracts: E2eContract[];
  attendances: E2eAttendance[];
  leaveRequests: E2eLeaveRequest[];
  payrolls: E2ePayroll[];
  payrollGenerateCalls: number;
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

export function createHrE2eState(overrides: Partial<HrE2eState> = {}): HrE2eState {
  return {
    stores: [
      {
        id: 'store-1',
        name: 'Chi nhánh A',
        code: 'STORE_A',
        address: 'Hà Nội',
        phone: '0243123456',
        email: 'storea@worksphere.com',
        isActive: true,
        createdAt: '2026-10-01T08:00:00Z',
      },
    ],
    workShifts: [
      {
        id: 'shift-1',
        name: 'Ca hành chính',
        code: 'CA_HC',
        startTime: '08:00',
        endTime: '17:00',
        breakDuration: 1.0,
        isActive: true,
        isNightShift: false,
        createdAt: '2026-10-01T08:00:00Z',
      },
    ],
    employees: [],
    contracts: [],
    attendances: [],
    leaveRequests: [],
    payrolls: [],
    payrollGenerateCalls: 0,
    ...overrides,
  };
}

function parseFormValue(body: string, name: string): string | undefined {
  const match = body.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r\\n]*)`));
  return match?.[1];
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export async function attachHrE2eMock(page: Page, state: HrE2eState) {
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const pathname = url.pathname;
    const method = req.method();

    // ─── Auth check-in/app login simulation ───────────────────────────────────
    if (pathname.endsWith('/auth/login') && method === 'POST') {
      const body = req.postDataJSON() as { email?: string };
      const emp = state.employees.find((e) => e.email === body.email);
      if (emp && (emp.accountLocked || emp.employmentStatus === 'TERMINATED')) {
        return json(route, { success: false, message: 'Tài khoản đã bị khóa hoặc nhân viên đã nghỉ việc' }, 403);
      }
      return json(route, {
        success: true,
        data: { accessToken: `token:${body.email}`, refreshToken: 'r', user: { email: body.email, roles: ['USER'] } },
      });
    }

    // ─── Stores ───────────────────────────────────────────────────────────────
    if (pathname.endsWith('/stores') && method === 'GET') {
      return json(route, { success: true, data: state.stores });
    }
    const storeIdMatch = pathname.match(/\/stores\/([^/]+)$/);
    if (storeIdMatch && method === 'PUT') {
      const body = req.postDataJSON() as Partial<E2eStore>;
      const store = state.stores.find((s) => s.id === storeIdMatch[1]);
      if (store) Object.assign(store, body);
      return json(route, { success: true, data: store });
    }

    // ─── Work Shifts ──────────────────────────────────────────────────────────
    if (pathname.endsWith('/work-shifts/stats')) {
      return json(route, {
        success: true,
        data: {
          total: state.workShifts.length,
          active: state.workShifts.filter((w) => w.isActive).length,
          inactive: state.workShifts.filter((w) => !w.isActive).length,
          deleted: 0,
        },
      });
    }
    if (pathname.endsWith('/work-shifts') && method === 'GET') {
      return json(route, { success: true, data: state.workShifts });
    }
    const shiftIdMatch = pathname.match(/\/work-shifts\/([^/]+)$/);
    if (shiftIdMatch && method === 'PUT') {
      const body = req.postDataJSON() as Partial<E2eWorkShift>;
      const shift = state.workShifts.find((s) => s.id === shiftIdMatch[1]);
      if (shift) Object.assign(shift, body);
      return json(route, { success: true, data: shift });
    }

    // ─── Employees ────────────────────────────────────────────────────────────
    if (pathname.endsWith('/employees/stats')) {
      return json(route, {
        success: true,
        data: {
          total: state.employees.length,
          active: state.employees.filter((e) => e.employmentStatus === 'ACTIVE').length,
          inactive: state.employees.filter((e) => e.employmentStatus === 'INACTIVE').length,
          deleted: 0,
        },
      });
    }
    const empByStoreMatch = pathname.match(/\/employees\/store\/([^/]+)$/);
    if (empByStoreMatch) {
      const matches = state.employees.filter((e) => e.storeId === empByStoreMatch[1]);
      return json(route, {
        success: true,
        data: matches,
        pagination: { page: 0, size: 500, totalItems: matches.length, totalPages: 1 },
      });
    }
    if (pathname.endsWith('/employees') && method === 'GET') {
      return json(route, {
        success: true,
        data: state.employees,
        pagination: { page: 0, size: 100, totalItems: state.employees.length, totalPages: 1 },
      });
    }
    if (pathname.endsWith('/employees') && method === 'POST') {
      const body = req.postDataJSON() as Partial<E2eEmployee>;
      const created: E2eEmployee = {
        id: `emp-${state.employees.length + 1}`,
        fullName: body.fullName ?? 'Nhân viên mới',
        email: body.email ?? `nv${state.employees.length + 1}@worksphere.com`,
        phone: body.phone ?? '0901111222',
        storeId: state.stores[0]?.id ?? 'store-1',
        storeName: state.stores[0]?.name ?? 'Chi nhánh A',
        position: 'Nhân viên',
        employmentStatus: body.employmentStatus ?? 'ACTIVE',
        scheduledShifts: 20,
        createdAt: new Date().toISOString(),
      };
      state.employees.push(created);
      return json(route, { success: true, data: created }, 201);
    }
    const empIdMatch = pathname.match(/\/employees\/([^/]+)$/);
    if (empIdMatch && method === 'PUT') {
      const emp = state.employees.find((e) => e.id === empIdMatch[1]);
      if (emp) Object.assign(emp, req.postDataJSON());
      return json(route, { success: true, data: emp });
    }
    if (empIdMatch && method === 'GET') {
      const emp = state.employees.find((e) => e.id === empIdMatch[1]);
      return json(route, { success: true, data: emp });
    }

    // ─── Contracts ────────────────────────────────────────────────────────────
    if (pathname.endsWith('/contracts/stats')) {
      return json(route, {
        success: true,
        data: {
          total: state.contracts.length,
          active: state.contracts.filter((c) => c.status === 'ACTIVE').length,
          inactive: state.contracts.filter((c) => c.status !== 'ACTIVE').length,
          deleted: 0,
        },
      });
    }
    if (pathname.endsWith('/contracts') && method === 'GET') {
      return json(route, {
        success: true,
        data: state.contracts,
        pagination: { page: 0, size: 100, totalItems: state.contracts.length, totalPages: 1 },
      });
    }
    if (pathname.endsWith('/contracts') && method === 'POST') {
      const raw = req.postDataBuffer()?.toString('utf8') ?? '';
      const employeeId = parseFormValue(raw, 'employeeId') ?? '';
      const emp = state.employees.find((e) => e.id === employeeId);
      const created: E2eContract = {
        id: `ct-${state.contracts.length + 1}`,
        contractCode: parseFormValue(raw, 'contractCode') ?? `CTR-${state.contracts.length + 1}`,
        employeeId,
        employeeName: emp?.fullName ?? 'Nhân viên',
        contractType: (parseFormValue(raw, 'contractType') as E2eContract['contractType']) ?? 'MONTHLY',
        startDate: parseFormValue(raw, 'startDate') ?? '2026-12-01',
        endDate: parseFormValue(raw, 'endDate') ?? null,
        baseSalary: Number(parseFormValue(raw, 'baseSalary') ?? 10000000),
        salaryCoefficient: Number(parseFormValue(raw, 'salaryCoefficient') ?? 1),
        allowance: Number(parseFormValue(raw, 'allowance') ?? 0),
        status: 'ACTIVE',
      };
      state.contracts.push(created);
      return json(route, { success: true, data: created }, 201);
    }

    // ─── Attendances & Mobile Check-in/Check-out ──────────────────────────────
    if (pathname.endsWith('/attendances/stats')) {
      const present = state.attendances.filter((a) => a.status === 'ON_TIME' || a.status === 'LATE').length;
      const late = state.attendances.filter((a) => a.status === 'LATE').length;
      return json(route, { success: true, data: { total: present, active: present, inactive: late, deleted: 0 } });
    }
    if (pathname.endsWith('/attendances/check-in') && method === 'POST') {
      const body = req.postDataJSON() as { employeeId: string; workShiftId?: string; checkInTime?: string; workDate?: string };
      const emp = state.employees.find((e) => e.id === body.employeeId);
      if (!emp || emp.accountLocked || emp.employmentStatus === 'TERMINATED') {
        return json(route, { success: false, message: 'Nhân viên đã nghỉ việc hoặc tài khoản bị khóa' }, 403);
      }
      const shift = state.workShifts.find((s) => s.id === (body.workShiftId ?? 'shift-1'));
      if (!shift || !shift.isActive) {
        return json(route, { success: false, message: 'Ca làm việc không còn hoạt động' }, 400);
      }
      const inTime = body.checkInTime ?? '07:55:00';
      const lateMinutes = Math.max(0, toMinutes(inTime) - toMinutes(shift.startTime));
      const created: E2eAttendance = {
        id: `att-${state.attendances.length + 1}`,
        employeeId: emp.id,
        employeeName: emp.fullName,
        storeId: emp.storeId,
        workShiftId: shift.id,
        workDate: body.workDate ?? new Date().toISOString().slice(0, 10),
        checkInTime: inTime,
        lateMinutes,
        status: lateMinutes > 0 ? 'LATE' : 'ON_TIME',
      };
      state.attendances.push(created);
      return json(route, { success: true, data: created }, 201);
    }
    if (pathname.endsWith('/attendances/check-out') && method === 'POST') {
      const body = req.postDataJSON() as { employeeId: string; checkOutTime?: string; workDate?: string };
      const workDate = body.workDate ?? new Date().toISOString().slice(0, 10);
      const att = state.attendances.find((a) => a.employeeId === body.employeeId && a.workDate === workDate);
      if (!att) return json(route, { success: false, message: 'Chưa check-in' }, 400);
      const shift = state.workShifts.find((s) => s.id === att.workShiftId);
      att.checkOutTime = body.checkOutTime ?? '17:00:00';
      const grossMin = toMinutes(att.checkOutTime) - toMinutes(att.checkInTime ?? '08:00');
      att.workingHours = Math.max(0, Math.round((grossMin / 60 - (shift?.breakDuration ?? 1)) * 100) / 100);
      return json(route, { success: true, data: att });
    }
    if (pathname.includes('/attendances/store/') && pathname.endsWith('/history')) {
      const parts = pathname.split('/');
      const storeId = parts[parts.length - 2];
      const matches = state.attendances.filter((a) => a.storeId === storeId);
      return json(route, { success: true, data: matches });
    }

    // ─── Leave Requests ───────────────────────────────────────────────────────
    if (pathname.endsWith('/leave-requests/stats')) {
      return json(route, {
        success: true,
        data: {
          total: state.leaveRequests.length,
          active: state.leaveRequests.filter((l) => l.status === 'PENDING').length,
          inactive: state.leaveRequests.filter((l) => l.status !== 'PENDING').length,
          deleted: 0,
        },
      });
    }
    if (pathname.endsWith('/leave-requests') && method === 'GET') {
      const status = url.searchParams.get('status');
      const data = status ? state.leaveRequests.filter((l) => l.status === status) : state.leaveRequests;
      return json(route, {
        success: true,
        data,
        pagination: { page: 0, size: 100, totalItems: data.length, totalPages: 1 },
      });
    }
    const approveMatch = pathname.match(/\/leave-requests\/([^/]+)\/approve$/);
    if (approveMatch && method === 'PUT') {
      const lr = state.leaveRequests.find((l) => l.id === approveMatch[1]);
      if (!lr) return json(route, { success: false, message: 'Not found' }, 404);
      const { approved } = req.postDataJSON() as { approved: boolean };
      lr.status = approved ? 'APPROVED' : 'REJECTED';
      return json(route, { success: true, data: lr });
    }

    // ─── Payrolls ─────────────────────────────────────────────────────────────
    const payrollMonthMatch = pathname.match(/\/payrolls\/month\/(\d+)\/year\/(\d+)$/);
    if (payrollMonthMatch && method === 'GET') {
      const month = Number(payrollMonthMatch[1]);
      const year = Number(payrollMonthMatch[2]);
      const data = state.payrolls.filter((p) => p.month === month && p.year === year);
      return json(route, { success: true, data });
    }
    if (pathname.endsWith('/payrolls/auto-generate') && method === 'POST') {
      state.payrollGenerateCalls++;
      const body = req.postDataJSON() as {
        month: number;
        year: number;
        latePenaltyPerShift?: number;
        latePenaltyPerHour?: number;
        allowance?: number;
        overwriteExisting?: boolean;
      };
      const latePenaltyPerShift = body.latePenaltyPerShift ?? 0;
      const latePenaltyPerHour = body.latePenaltyPerHour ?? 0;
      const reqAllowance = body.allowance ?? 0;
      const overwrite = !!body.overwriteExisting;

      let skippedNoContract = 0;
      let skippedNoAttendance = 0;
      const generated: E2ePayroll[] = [];

      for (const emp of state.employees) {
        const existing = state.payrolls.find((p) => p.employeeId === emp.id && p.month === body.month && p.year === body.year);
        if (existing && (!overwrite || existing.status !== 'DRAFT')) {
          generated.push(existing);
          continue;
        }
        const contract = state.contracts.find((c) => c.employeeId === emp.id && c.status === 'ACTIVE');
        if (!contract) {
          skippedNoContract++;
          continue;
        }

        const empAtts = state.attendances.filter(
          (a) => a.employeeId === emp.id && (a.status === 'ON_TIME' || a.status === 'LATE')
        );
        const scheduledShifts = emp.scheduledShifts ?? 20;
        const attendedShifts = empAtts.length;
        if (scheduledShifts === 0 && attendedShifts === 0) {
          skippedNoAttendance++;
          continue;
        }

        const lateCount = empAtts.filter((a) => a.status === 'LATE').length;
        const lateMinutes = empAtts.reduce((s, a) => s + (a.lateMinutes ?? 0), 0);
        const workingHours = empAtts.reduce((s, a) => s + (a.workingHours ?? 8), 0);

        const approvedLeaves = state.leaveRequests
          .filter((l) => l.employeeId === emp.id && l.status === 'APPROVED')
          .reduce((sum, l) => {
            const d1 = new Date(`${l.startDate}T00:00:00`).getTime();
            const d2 = new Date(`${l.endDate}T00:00:00`).getTime();
            return sum + Math.round((d2 - d1) / 86400000) + 1;
          }, 0);

        let baseSalaryForMonth: number;
        let calculatedLatePenalty: number;
        if (contract.contractType === 'MONTHLY') {
          const presentDays = attendedShifts + approvedLeaves;
          baseSalaryForMonth = Math.round((contract.baseSalary * presentDays) / scheduledShifts);
          calculatedLatePenalty = Math.round((lateMinutes / 60) * latePenaltyPerHour);
        } else {
          baseSalaryForMonth = contract.baseSalary * scheduledShifts;
          calculatedLatePenalty = latePenaltyPerShift * lateCount;
        }

        const totalAllowance = reqAllowance + contract.allowance;
        const netSalary = Math.round(baseSalaryForMonth * contract.salaryCoefficient + totalAllowance - calculatedLatePenalty);

        const record: E2ePayroll = existing ?? {
          id: `pay-${state.payrolls.length + 1}`,
          employeeId: emp.id,
          employeeName: emp.fullName,
          month: body.month,
          year: body.year,
          baseSalary: baseSalaryForMonth,
          salaryCoefficient: contract.salaryCoefficient,
          workingDays: scheduledShifts,
          actualWorkingDays: attendedShifts,
          workingHours,
          allowance: totalAllowance,
          latePenalty: calculatedLatePenalty,
          lateCount,
          netSalary,
          status: 'DRAFT',
        };
        Object.assign(record, {
          baseSalary: baseSalaryForMonth,
          salaryCoefficient: contract.salaryCoefficient,
          workingDays: scheduledShifts,
          actualWorkingDays: attendedShifts,
          workingHours,
          allowance: totalAllowance,
          latePenalty: calculatedLatePenalty,
          lateCount,
          netSalary,
        });
        if (!existing) state.payrolls.push(record);
        generated.push(record);
      }

      if (generated.length === 0) {
        return json(
          route,
          {
            success: false,
            message: `Không tạo được bảng lương: không có nhân viên đủ điều kiện (thiếu hợp đồng hoặc không có chấm công). Thiếu hợp đồng: ${skippedNoContract}, không có chấm công: ${skippedNoAttendance}`,
          },
          400
        );
      }
      return json(route, { success: true, data: generated });
    }

    return route.continue();
  });
}

