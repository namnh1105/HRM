import { Page, Route } from '@playwright/test';
import {
  EmployeeRecord,
  MOCK_CONTRACTS,
  MOCK_DEGREES,
  MOCK_EMPLOYEES,
  MOCK_EMPLOYEE_STATS,
  MOCK_INSURANCE_REGISTRATIONS,
  MOCK_STORES,
} from './data';

type EmployeeStats = typeof MOCK_EMPLOYEE_STATS;

export type EmployeeApiState = {
  employees: EmployeeRecord[];
  stats: EmployeeStats | null;
  degrees: Array<Record<string, string | number | undefined>>;
  contracts: Array<Record<string, string | number | undefined>>;
  insuranceRegistrations: Array<Record<string, string | number | undefined>>;
  createRequests: Array<Record<string, unknown>>;
  updateRequests: Array<{ id: string; body: Record<string, unknown> }>;
  degreeRequests: string[];
  contractRequests: string[];
};

type MockEmployeeOptions = {
  employees?: EmployeeRecord[];
  stats?: EmployeeStats | null;
  degrees?: EmployeeApiState['degrees'];
  contracts?: EmployeeApiState['contracts'];
  insuranceRegistrations?: EmployeeApiState['insuranceRegistrations'];
  createError?: string;
  updateError?: string;
};

function fulfillJson(route: Route, data: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(data),
  });
}

function formValue(body: string, name: string) {
  const match = body.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r\\n]*)`));
  return match?.[1];
}

export async function mockEmployeesApi(page: Page, options: MockEmployeeOptions = {}): Promise<EmployeeApiState> {
  const state: EmployeeApiState = {
    employees: (options.employees ?? MOCK_EMPLOYEES).map((employee) => ({ ...employee })),
    stats: options.stats === undefined ? { ...MOCK_EMPLOYEE_STATS } : options.stats,
    degrees: (options.degrees ?? MOCK_DEGREES).map((item) => ({ ...item })),
    contracts: (options.contracts ?? MOCK_CONTRACTS).map((item) => ({ ...item })),
    insuranceRegistrations: (options.insuranceRegistrations ?? MOCK_INSURANCE_REGISTRATIONS).map((item) => ({ ...item })),
    createRequests: [],
    updateRequests: [],
    degreeRequests: [],
    contractRequests: [],
  };

  await page.route('**/employees**', async (route) => {
    const request = route.request();
    if (request.resourceType() === 'document') return route.continue();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const method = request.method();

    if (pathname.endsWith('/employees/stats')) {
      return fulfillJson(route, { data: state.stats });
    }

    if (pathname.endsWith('/employees/search')) {
      const keyword = (url.searchParams.get('keyword') ?? '').toLocaleLowerCase();
      const matches = state.employees.filter((employee) =>
        `${employee.fullName} ${employee.email}`.toLocaleLowerCase().includes(keyword)
      );
      const pageNumber = Number(url.searchParams.get('page') ?? 0);
      const size = Number(url.searchParams.get('size') ?? 10);
      return fulfillJson(route, {
        data: matches.slice(pageNumber * size, (pageNumber + 1) * size),
        pagination: {
          page: pageNumber,
          size,
          totalItems: matches.length,
          totalPages: Math.ceil(matches.length / size),
        },
      });
    }

    if (pathname.endsWith('/employees')) {
      if (method === 'POST') {
        const body = request.postDataJSON() as Record<string, unknown>;
        state.createRequests.push(body);
        if (options.createError) {
          return route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify({ success: false, message: options.createError }),
          });
        }
        const created: EmployeeRecord = {
          id: `employee-${state.employees.length + 1}`,
          fullName: String(body.fullName ?? ''),
          firstName: '',
          lastName: '',
          email: String(body.email ?? ''),
          phone: String(body.phone ?? ''),
          employmentStatus: String(body.employmentStatus ?? 'ACTIVE'),
          createdAt: new Date().toISOString(),
        };
        state.employees.push(created);
        return fulfillJson(route, created, 201);
      }

      const pageNumber = Number(url.searchParams.get('page') ?? 0);
      const size = Number(url.searchParams.get('size') ?? 10);
      return fulfillJson(route, {
        data: state.employees.slice(pageNumber * size, (pageNumber + 1) * size),
        pagination: {
          page: pageNumber,
          size,
          totalItems: state.employees.length,
          totalPages: Math.ceil(state.employees.length / size),
        },
      });
    }

    const employeeId = pathname.match(/\/employees\/([^/]+)$/)?.[1];
    if (employeeId) {
      const employee = state.employees.find((item) => item.id === employeeId);
      if (method === 'PUT') {
        const body = request.postDataJSON() as Record<string, unknown>;
        state.updateRequests.push({ id: employeeId, body });
        if (options.updateError) {
          return route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify({ success: false, message: options.updateError }),
          });
        }
        if (employee) {
          Object.assign(employee, body);
          const storeId = body.storeId;
          if (typeof storeId === 'string') {
            employee.storeName = MOCK_STORES.find((store) => store.id === storeId)?.name ?? employee.storeName;
          }
        }
        return fulfillJson(route, { data: employee ?? body });
      }
      return fulfillJson(route, { data: employee ?? null });
    }

    return route.continue();
  });

  await page.route('**/degrees**', async (route) => {
    const request = route.request();
    if (new URL(request.url()).pathname.endsWith('/degrees') && request.method() === 'POST') {
      const body = request.postDataBuffer()?.toString('utf8') ?? '';
      state.degreeRequests.push(body);
      const created = {
        id: `degree-${state.degrees.length + 1}`,
        degreeName: formValue(body, 'degreeName') ?? 'Bằng cấp mới',
        degreeLevel: formValue(body, 'degreeLevel'),
        major: formValue(body, 'major'),
        institution: formValue(body, 'institution'),
        graduationDate: formValue(body, 'graduationDate'),
        gpa: formValue(body, 'gpa'),
      };
      state.degrees.push(created);
      return fulfillJson(route, created, 201);
    }

    return fulfillJson(route, {
      data: state.degrees,
      pagination: { page: 0, size: 5, totalItems: state.degrees.length, totalPages: 1 },
    });
  });

  await page.route('**/contracts**', async (route) => {
    const request = route.request();
    if (new URL(request.url()).pathname.endsWith('/contracts') && request.method() === 'POST') {
      const body = request.postDataBuffer()?.toString('utf8') ?? '';
      state.contractRequests.push(body);
      const created = {
        id: `contract-${state.contracts.length + 1}`,
        contractType: formValue(body, 'contractType'),
        startDate: formValue(body, 'startDate'),
        endDate: formValue(body, 'endDate'),
        signingDate: formValue(body, 'signingDate'),
        baseSalary: Number(formValue(body, 'baseSalary') ?? 0),
        salaryCoefficient: Number(formValue(body, 'salaryCoefficient') ?? 0),
        status: 'ACTIVE',
      };
      state.contracts.push(created);
      return fulfillJson(route, created, 201);
    }

    return fulfillJson(route, {
      data: state.contracts,
      pagination: { page: 0, size: 5, totalItems: state.contracts.length, totalPages: 1 },
    });
  });

  await page.route('**/insurances/registrations/employee/**', (route) =>
    fulfillJson(route, { data: state.insuranceRegistrations })
  );
  await page.route('**/stores', (route) => fulfillJson(route, { data: MOCK_STORES }));

  return state;
}
