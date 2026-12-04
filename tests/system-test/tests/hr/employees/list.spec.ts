import { test, expect } from '../../fixtures/hr.fixture';
import { mockEmployeesApi } from '../../helpers/employees/api';
import { EmployeeRecord, MOCK_EMPLOYEES, MOCK_EMPLOYEE_STATS } from '../../helpers/employees/data';
import { EMPLOYEE_PAGE, expectNoApiRequest, getField, getTopModal } from '../../helpers/employees/page';

test.describe('TC07 - Danh sách và tạo nhân viên', () => {
  test('TC07.1.1 - Hiển thị tổng quan trang quản lý nhân viên', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);

    await expect(page.getByRole('heading', { name: 'Nhân viên' })).toBeVisible();
    await expect(page.getByText('Quản lý danh sách nhân viên và hồ sơ')).toBeVisible();
    await expect(page.getByRole('button', { name: /Thêm nhân viên/i })).toBeVisible();
    await expect(page.getByText('Danh sách nhân viên', { exact: true })).toBeVisible();
    await expect(page.getByPlaceholder('Tìm tên, email...')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tất cả' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Đang làm' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nghỉ/Khác' })).toBeVisible();
    await expect(page.locator('.stat-card')).toHaveCount(4);
  });

  const statisticCases = [
    { id: 'TC07.2.1', label: 'Tổng nhân viên', value: '50', stats: MOCK_EMPLOYEE_STATS },
    { id: 'TC07.2.2', label: 'Tổng nhân viên', value: '—', stats: null },
    { id: 'TC07.3.1', label: 'Đang làm việc', value: '42', stats: MOCK_EMPLOYEE_STATS },
    { id: 'TC07.3.2', label: 'Đang làm việc', value: '—', stats: null },
    { id: 'TC07.4.1', label: 'Thử việc/Nghỉ phép', value: '5', stats: MOCK_EMPLOYEE_STATS },
    { id: 'TC07.4.2', label: 'Thử việc/Nghỉ phép', value: '—', stats: null },
    { id: 'TC07.5.1', label: 'Đã nghỉ việc', value: '3', stats: MOCK_EMPLOYEE_STATS },
    { id: 'TC07.5.2', label: 'Đã nghỉ việc', value: '—', stats: null },
  ] as const;

  for (const scenario of statisticCases) {
    test(`${scenario.id} - Hiển thị số liệu thống kê "${scenario.label}"`, async ({ page }) => {
      await mockEmployeesApi(page, { stats: scenario.stats });
      await page.goto(EMPLOYEE_PAGE);

      const card = page.locator('.stat-card').filter({ hasText: scenario.label });
      await expect(card.locator('.stat-value')).toHaveText(scenario.value);
    });
  }

  test('TC07.6.1 - Mở popup thêm nhân viên', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    await page.getByRole('button', { name: /Thêm nhân viên/i }).click();

    const modal = getTopModal(page, 'Thêm nhân viên');
    await expect(modal.locator('.modal-title')).toHaveText('Thêm nhân viên');
    await expect(getField(modal, 'Họ và tên')).toBeVisible();
    await expect(getField(modal, 'Email')).toBeVisible();
    await expect(getField(modal, 'Điện thoại')).toBeVisible();
    await expect(getField(modal, 'Trạng thái')).toBeVisible();
  });

  test('TC07.6.2 - Tạo nhân viên mới với thông tin hợp lệ', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    await page.getByRole('button', { name: /Thêm nhân viên/i }).click();
    const modal = getTopModal(page, 'Thêm nhân viên');
    await getField(modal, 'Họ và tên').fill('Nguyễn Thu Trang');
    await getField(modal, 'Email').fill('trang.nguyen@company.com');
    await getField(modal, 'Điện thoại').fill('0911222333');
    await modal.getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Thêm mới thành công')).toBeVisible();
    await expect(page.locator('tbody tr', { hasText: 'Nguyễn Thu Trang' })).toBeVisible();
    expect(state.createRequests).toHaveLength(1);
  });

  type CreateValidationCase = {
    id: string;
    title: string;
    field: 'Họ và tên' | 'Email' | 'Điện thoại';
    value: string;
    expectedMessage?: string;
    createError?: string;
    expectedFailure?: boolean;
  };

  const createValidationCases: CreateValidationCase[] = [
    {
      id: 'TC07.6.3',
      title: 'để trống Họ và tên',
      field: 'Họ và tên',
      value: '',
      expectedMessage: 'Vui lòng điền đủ thông tin',
    },
    {
      id: 'TC07.6.4',
      title: 'Họ và tên chỉ có khoảng trắng',
      field: 'Họ và tên',
      value: '   ',
      expectedMessage: 'Vui lòng nhập lại họ và tên, không chấp nhận họ và tên chỉ chứa khoảng trắng',
      expectedFailure: true,
    },
    {
      id: 'TC07.6.4',
      title: 'Email sai định dạng',
      field: 'Email',
      value: 'email-khong-hop-le',
      expectedFailure: true,
    },
    {
      id: 'TC07.6.5',
      title: 'để trống email',
      field: 'Email',
      value: '',
      expectedMessage: 'Vui lòng điền đủ thông tin',
    },
    {
      id: 'TC07.6.6',
      title: 'Email chỉ có khoảng trắng',
      field: 'Email',
      value: '   ',
      expectedMessage: 'Vui lòng điền đủ thông tin',
    },
    {
      id: 'TC07.6.6',
      title: 'email đã tồn tại',
      field: 'Email',
      value: 'mai.tran@company.com',
      createError: 'Email này đã tồn tại trong hệ thống',
      expectedMessage: 'Email này đã tồn tại trong hệ thống',
      expectedFailure: true,
    },
    {
      id: 'TC07.6.9',
      title: 'Số điện thoại sai định dạng',
      field: 'Điện thoại',
      value: '123',
      expectedMessage: 'Số điện thoại không hợp lệ',
      expectedFailure: true,
    },
    {
      id: 'TC07.6.10',
      title: 'Số điện thoại đã tồn tại',
      field: 'Điện thoại',
      value: '0912345678',
      createError: 'Số điện thoại này đã tồn tại trong hệ thống',
      expectedMessage: 'Số điện thoại này đã tồn tại trong hệ thống',
      expectedFailure: true,
    },
  ];

  for (const scenario of createValidationCases) {
    test(`${scenario.id} - Tạo nhân viên thất bại khi ${scenario.title}`, async ({ page }) => {
      if (scenario.expectedFailure) {
        test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      }

      await mockEmployeesApi(page, { createError: scenario.createError });
      await page.goto(EMPLOYEE_PAGE);
      await page.getByRole('button', { name: /Thêm nhân viên/i }).click();
      const modal = getTopModal(page, 'Thêm nhân viên');
      const values = {
        'Họ và tên': 'Nhân viên Kiểm thử',
        Email: 'kiemthu@company.com',
        'Điện thoại': '0909999888',
      };
      for (const [label, value] of Object.entries(values)) {
        await getField(modal, label).fill(label === scenario.field ? scenario.value : value);
      }
      const save = modal.getByRole('button', { name: 'Lưu' });
      if (scenario.createError) {
        await save.click();
      } else {
        await expectNoApiRequest(page, 'POST', '/employees', () => save.click());
      }

      if (scenario.expectedMessage) {
        await expect(page.getByText(scenario.expectedMessage, { exact: true })).toBeVisible({ timeout: 1500 });
      } else {
        await expect(modal).toBeVisible();
      }
    });
  }

  test('TC07.6.7 - Hủy tạo nhân viên bằng nút Hủy hoặc biểu tượng X', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    await page.getByRole('button', { name: /Thêm nhân viên/i }).click();
    const modal = getTopModal(page, 'Thêm nhân viên');
    await getField(modal, 'Họ và tên').fill('Nhân viên chưa lưu');
    await modal.getByRole('button', { name: 'Hủy' }).click();
    await expect(modal).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Nhân viên chưa lưu' })).toHaveCount(0);

    await page.getByRole('button', { name: /Thêm nhân viên/i }).click();
    const xModal = getTopModal(page, 'Thêm nhân viên');
    await xModal.locator('.modal-header button').click();
    await expect(xModal).toBeHidden();
  });

  test('TC07.7.1 - Hiển thị đầy đủ các cột danh sách nhân viên', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);

    const headers = page.locator('thead th');
    await expect(headers).toHaveText([
      'Họ và tên',
      'Email',
      'Điện thoại',
      'Trạng thái',
      'Ngày tạo',
      'Hành động',
    ]);
  });

  test('TC07.7.2 - Chuyển trang và thay đổi kích thước trang', async ({ page }) => {
    const employees = Array.from({ length: 25 }, (_, index): EmployeeRecord => ({
      ...MOCK_EMPLOYEES[0],
      id: `employee-${index + 1}`,
      fullName: `Nhân viên ${String(index + 1).padStart(2, '0')}`,
      email: `employee${index + 1}@company.com`,
    }));
    await mockEmployeesApi(page, { employees });
    await page.goto(EMPLOYEE_PAGE);

    await expect(page.locator('tbody tr')).toHaveCount(10);
    await page.getByRole('button', { name: 'Trang sau' }).click();
    await expect(page.locator('tbody tr').first()).toContainText('Nhân viên 11');
    await page.getByLabel('Số bản ghi mỗi trang').selectOption('50');
    await expect(page.locator('tbody tr')).toHaveCount(25);
  });

  test('TC07.8.1 - Tìm nhân viên theo họ tên hoặc email', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const search = page.getByPlaceholder('Tìm tên, email...');

    await search.fill('Bình');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('Nguyễn Văn Bình');
    await search.fill('ha.pham@company.com');
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('tbody tr').first()).toContainText('Phạm Thu Hà');
  });

  test('TC07.8.2 - Tìm với từ khóa không tồn tại', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    await page.getByPlaceholder('Tìm tên, email...').fill('khong-ton-tai');

    await expect(page.getByText('Không tìm thấy nhân viên nào')).toBeVisible();
  });

  test('TC07.8.3 - Lọc danh sách theo pill Đang làm', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    await page.getByRole('button', { name: 'Đang làm' }).click();

    await expect(page.locator('tbody tr')).toHaveCount(2);
    await expect(page.locator('tbody tr .badge-green')).toHaveCount(2);
  });

  test('TC07.8.4 - Lọc danh sách theo pill Nghỉ/Khác', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    await page.getByRole('button', { name: 'Nghỉ/Khác' }).click();

    await expect(page.locator('tbody tr')).toHaveCount(3);
    await expect(page.locator('tbody tr .badge-green')).toHaveCount(0);
  });
});
