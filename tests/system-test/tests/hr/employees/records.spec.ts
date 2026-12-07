import { test, expect } from '../../fixtures/hr.fixture';
import { mockEmployeesApi } from '../../helpers/employees/api';
import { MOCK_EMPLOYEES } from '../../helpers/employees/data';
import { Locator, Page } from '@playwright/test';
import { EMPLOYEE_PAGE, expectNoApiRequest, getEmployeeDetailsModal, getField, getTopModal, openEmployeeDetails, openEmployeeTab } from '../../helpers/employees/page';

async function openRecordTab(page: Page, label: string) {
  const detail = await openEmployeeDetails(page);
  await openEmployeeTab(detail, label);
  return detail;
}

async function openDegreeForm(page: Page) {
  const detail = await openRecordTab(page, 'Bằng cấp');
  await detail.getByRole('button', { name: 'Thêm bằng cấp' }).click();
  return getTopModal(page, 'Thêm bằng cấp');
}

async function openContractForm(page: Page) {
  const detail = await openRecordTab(page, 'Hợp đồng');
  await detail.getByRole('button', { name: 'Thêm hợp đồng' }).click();
  return getTopModal(page, 'Thêm hợp đồng');
}

test.describe('TC07 - Bằng cấp, hợp đồng và điều chuyển', () => {
  test('TC07.14.1 - Xem danh sách bằng cấp của nhân viên', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openRecordTab(page, 'Bằng cấp');

    await expect(modal.locator('thead th')).toHaveText([
      'Tên bằng',
      'Cấp độ',
      'Chuyên ngành',
      'Trường',
      'Ngày tốt nghiệp',
      'GPA',
    ]);
    await expect(modal.getByText('Cử nhân Quản trị nhân lực')).toBeVisible();
  });

  test('TC07.14.2 - Thêm bằng cấp kèm tài liệu', async ({ page }) => {
    const state = await mockEmployeesApi(page, { degrees: [] });
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openDegreeForm(page);
    await getField(modal, 'Tên bằng').fill('Cử nhân Công nghệ thông tin');
    await getField(modal, 'Cấp độ').selectOption('BACHELOR');
    await getField(modal, 'Chuyên ngành').fill('Công nghệ thông tin');
    await getField(modal, 'Trường').fill('Đại học Bách khoa Hà Nội');
    await getField(modal, 'Ngày tốt nghiệp').fill('2020-06-30');
    await getField(modal, 'GPA').fill('3.5');
    await getField(modal, 'Đính kèm tài liệu').setInputFiles({
      name: 'bang-tot-nghiep.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('mock pdf content'),
    });
    await modal.getByRole('button', { name: 'Lưu', exact: true }).click();

    await expect(page.getByText('Đã thêm bằng cấp')).toBeVisible();
    await expect(modal).toBeHidden();
    await expect(getEmployeeDetailsModal(page).getByText('Cử nhân Công nghệ thông tin')).toBeVisible();
    expect(state.degreeRequests).toHaveLength(1);
  });

  test('TC07.14.3 - Không tạo bằng cấp khi để trống Tên bằng', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openDegreeForm(page);
    await expectNoApiRequest(page, 'POST', '/degrees', () =>
      modal.getByRole('button', { name: 'Lưu', exact: true }).click()
    );

    await expect(page.getByText('Vui lòng nhập tên bằng')).toBeVisible();
  });

  const degreeValidationCases = [
    {
      id: 'TC07.14.4',
      title: 'Tên bằng chỉ có khoảng trắng',
      field: 'Tên bằng',
      value: '   ',
      message: 'Vui lòng nhập tên bằng hợp lệ',
    },
    {
      id: 'TC07.14.5',
      title: 'GPA là số âm',
      field: 'GPA',
      value: '-1',
      message: 'Điểm GPA không được nhỏ hơn 0',
    },
    {
      id: 'TC07.14.6',
      title: 'GPA vượt thang điểm cho phép',
      field: 'GPA',
      value: '5.1',
      message: 'Điểm GPA vượt quá thang điểm cho phép',
    },
    {
      id: 'TC07.14.7',
      title: 'Ngày tốt nghiệp ở tương lai',
      field: 'Ngày tốt nghiệp',
      value: '2999-01-01',
      message: 'Ngày tốt nghiệp không được lớn hơn ngày hiện tại',
    },
    {
      id: 'TC07.14.8',
      title: 'Ngày tốt nghiệp trước Ngày sinh',
      field: 'Ngày tốt nghiệp',
      value: '1990-01-01',
      message: 'Ngày tốt nghiệp phải sau ngày sinh của nhân viên',
    },
  ];

  for (const scenario of degreeValidationCases) {
    test(`${scenario.id} - Từ chối bằng cấp khi ${scenario.title}`, async ({ page }) => {
      test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      await mockEmployeesApi(page);
      await page.goto(EMPLOYEE_PAGE);
      const modal = await openDegreeForm(page);
      await getField(modal, 'Tên bằng').fill('Thạc sĩ Quản trị nhân lực');
      await getField(modal, scenario.field).fill(scenario.value);
      await expectNoApiRequest(page, 'POST', '/degrees', () =>
        modal.getByRole('button', { name: 'Lưu', exact: true }).click()
      );

      await expect(page.getByText(scenario.message, { exact: true })).toBeVisible({ timeout: 1500 });
    });
  }

  const invalidDegreeFiles = [
    {
      id: 'TC07.14.9',
      title: 'file sai định dạng',
      file: { name: 'bang-tot-nghiep.txt', mimeType: 'text/plain', buffer: Buffer.from('text file') },
      message: 'Định dạng tệp không được hỗ trợ (chỉ chấp nhận PDF, DOC, DOCX, JPG, PNG)',
    },
    {
      id: 'TC07.14.10',
      title: 'file vượt quá dung lượng cho phép',
      file: { name: 'bang-tot-nghiep.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) },
      message: 'Dung lượng tệp vượt quá giới hạn cho phép (tối đa 10MB)',
    },
  ];

  for (const scenario of invalidDegreeFiles) {
    test(`${scenario.id} - Từ chối bằng cấp khi ${scenario.title}`, async ({ page }) => {
      test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      await mockEmployeesApi(page);
      await page.goto(EMPLOYEE_PAGE);
      const modal = await openDegreeForm(page);
      await getField(modal, 'Tên bằng').fill('Cử nhân Công nghệ thông tin');
      await getField(modal, 'Đính kèm tài liệu').setInputFiles(scenario.file);
      await expectNoApiRequest(page, 'POST', '/degrees', () =>
        modal.getByRole('button', { name: 'Lưu', exact: true }).click()
      );

      await expect(page.getByText(scenario.message, { exact: true })).toBeVisible({ timeout: 1500 });
    });
  }

  test('TC07.14.11 - Thêm bằng cấp không kèm file', async ({ page }) => {
    const state = await mockEmployeesApi(page, { degrees: [] });
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openDegreeForm(page);
    await getField(modal, 'Tên bằng').fill('Cao đẳng Kế toán');
    await getField(modal, 'Cấp độ').selectOption('COLLEGE');
    await modal.getByRole('button', { name: 'Lưu', exact: true }).click();

    await expect(page.getByText('Đã thêm bằng cấp')).toBeVisible();
    await expect(modal).toBeHidden();
    await expect(getEmployeeDetailsModal(page).getByText('Cao đẳng Kế toán')).toBeVisible();
    expect(state.degreeRequests).toHaveLength(1);
  });

  test('TC07.14.12 - Hủy thêm bằng cấp bằng nút Hủy hoặc biểu tượng X', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    let modal = await openDegreeForm(page);
    await getField(modal, 'Tên bằng').fill('Bằng chưa lưu');
    await modal.getByRole('button', { name: 'Hủy' }).click();
    await expect(modal).toBeHidden();

    await getEmployeeDetailsModal(page).getByRole('button', { name: 'Thêm bằng cấp' }).click();
    modal = getTopModal(page, 'Thêm bằng cấp');
    await getField(modal, 'Tên bằng').fill('Bằng chưa lưu');
    await modal.locator('.modal-header button').click();
    await expect(modal).toBeHidden();
    expect(state.degreeRequests).toHaveLength(0);
  });

  test('TC07.15.1 - Xem danh sách hợp đồng của nhân viên', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openRecordTab(page, 'Hợp đồng');

    await expect(modal.locator('thead th')).toHaveText([
      'Loại',
      'Từ ngày',
      'Đến ngày',
      'Lương cơ bản',
      'Trạng thái',
    ]);
    await expect(modal.getByText('12.000.000 VNĐ')).toBeVisible();
  });

  async function fillValidContract(modal: Locator) {
    await getField(modal, 'Từ ngày').fill('2024-01-01');
    await getField(modal, 'Đến ngày (Tùy chọn)').fill('2025-01-01');
    await getField(modal, 'Ngày ký (Tùy chọn)').fill('2023-12-20');
    await getField(modal, 'Lương cơ bản').fill('12000000');
    await getField(modal, 'Hệ số lương').fill('1.5');
  }

  test('TC07.15.2 - Thêm hợp đồng lao động', async ({ page }) => {
    const state = await mockEmployeesApi(page, { contracts: [] });
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openContractForm(page);
    await fillValidContract(modal);
    await modal.getByRole('button', { name: 'Lưu', exact: true }).click();

    await expect(page.getByText('Đã thêm hợp đồng')).toBeVisible();
    await expect(modal).toBeHidden();
    await expect(getEmployeeDetailsModal(page).getByText('12.000.000 VNĐ')).toBeVisible();
    expect(state.contractRequests).toHaveLength(1);
  });

  test('TC07.15.3 - Không tạo hợp đồng khi để trống Lương cơ bản', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openContractForm(page);
    await expectNoApiRequest(page, 'POST', '/contracts', () =>
      modal.getByRole('button', { name: 'Lưu', exact: true }).click()
    );

    await expect(page.getByText('Vui lòng nhập lương cơ bản')).toBeVisible();
  });

  const contractValidationCases = [
    {
      id: 'TC07.15.4',
      title: 'Lương cơ bản thấp hơn mức tối thiểu',
      message: 'Lương cơ bản tối thiểu là 2.340.000 VNĐ',
      prepare: async (modal: Locator) => {
        await getField(modal, 'Lương cơ bản').fill('2000000');
      },
    },
    {
      id: 'TC07.15.6',
      title: 'Hệ số lương bằng 0',
      message: 'Hệ số lương phải lớn hơn 0',
      prepare: async (modal: Locator) => {
        await getField(modal, 'Hệ số lương').fill('0');
      },
    },
    {
      id: 'TC07.15.7',
      title: 'Đến ngày trước hoặc bằng Từ ngày',
      message: 'Ngày kết thúc hợp đồng phải lớn hơn ngày bắt đầu',
      prepare: async (modal: Locator) => {
        await getField(modal, 'Từ ngày').fill('2024-01-01');
        await getField(modal, 'Đến ngày (Tùy chọn)').fill('2024-01-01');
      },
    },
    {
      id: 'TC07.15.8',
      title: 'thiếu ngày kết thúc với hợp đồng xác định thời hạn',
      message: 'Hợp đồng xác định thời hạn bắt buộc phải có ngày kết thúc',
      prepare: async (modal: Locator) => {
        await getField(modal, 'Loại hợp đồng').selectOption('DEFINITE_TERM');
        await getField(modal, 'Đến ngày (Tùy chọn)').fill('');
      },
    },
    {
      id: 'TC07.15.9',
      title: 'Ngày ký sau ngày kết thúc hợp đồng',
      message: 'Ngày ký không được sau ngày kết thúc hợp đồng',
      prepare: async (modal: Locator) => {
        await getField(modal, 'Từ ngày').fill('2024-01-01');
        await getField(modal, 'Đến ngày (Tùy chọn)').fill('2025-01-01');
        await getField(modal, 'Ngày ký (Tùy chọn)').fill('2025-02-01');
      },
    },
  ];

  for (const scenario of contractValidationCases) {
    test(`${scenario.id} - Từ chối hợp đồng khi ${scenario.title}`, async ({ page }) => {
      test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      await mockEmployeesApi(page);
      await page.goto(EMPLOYEE_PAGE);
      const modal = await openContractForm(page);
      await getField(modal, 'Từ ngày').fill('2024-01-01');
      await getField(modal, 'Đến ngày (Tùy chọn)').fill('2025-01-01');
      await getField(modal, 'Lương cơ bản').fill('12000000');
      await getField(modal, 'Hệ số lương').fill('1.5');
      await scenario.prepare(modal);
      await expectNoApiRequest(page, 'POST', '/contracts', () =>
        modal.getByRole('button', { name: 'Lưu', exact: true }).click()
      );

      await expect(page.getByText(scenario.message, { exact: true })).toBeVisible({ timeout: 1500 });
    });
  }

  const invalidContractFiles = [
    {
      id: 'TC07.15.10',
      title: 'file sai định dạng',
      file: { name: 'hop-dong.txt', mimeType: 'text/plain', buffer: Buffer.from('text file') },
      message: 'Định dạng tệp không được hỗ trợ (chỉ chấp nhận PDF, DOC, DOCX, JPG, PNG)',
    },
    {
      id: 'TC07.15.11',
      title: 'file vượt quá giới hạn',
      file: { name: 'hop-dong.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) },
      message: 'Dung lượng tệp vượt quá giới hạn cho phép (tối đa 10MB)',
    },
  ];

  for (const scenario of invalidContractFiles) {
    test(`${scenario.id} - Từ chối hợp đồng khi ${scenario.title}`, async ({ page }) => {
      test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      await mockEmployeesApi(page);
      await page.goto(EMPLOYEE_PAGE);
      const modal = await openContractForm(page);
      await fillValidContract(modal);
      await getField(modal, 'Đính kèm tài liệu').setInputFiles(scenario.file);
      await expectNoApiRequest(page, 'POST', '/contracts', () =>
        modal.getByRole('button', { name: 'Lưu', exact: true }).click()
      );

      await expect(page.getByText(scenario.message, { exact: true })).toBeVisible({ timeout: 1500 });
    });
  }

  test('TC07.15.5 - Tạo hợp đồng với lương tối thiểu', async ({ page }) => {
    const state = await mockEmployeesApi(page, { contracts: [] });
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openContractForm(page);
    await getField(modal, 'Từ ngày').fill('2024-01-01');
    await getField(modal, 'Đến ngày (Tùy chọn)').fill('2025-01-01');
    await getField(modal, 'Lương cơ bản').fill('2340000');
    await getField(modal, 'Hệ số lương').fill('1');
    await modal.getByRole('button', { name: 'Lưu', exact: true }).click();

    await expect(page.getByText('Đã thêm hợp đồng')).toBeVisible();
    await expect(getEmployeeDetailsModal(page).getByText('2.340.000 VNĐ')).toBeVisible();
    expect(state.contractRequests).toHaveLength(1);
  });

  test('TC07.15.12 - Tạo hợp đồng không xác định thời hạn không có ngày kết thúc', async ({ page }) => {
    const state = await mockEmployeesApi(page, { contracts: [] });
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openContractForm(page);
    await getField(modal, 'Loại hợp đồng').selectOption('INDEFINITE_TERM');
    await getField(modal, 'Từ ngày').fill('2024-01-01');
    await getField(modal, 'Đến ngày (Tùy chọn)').fill('');
    await getField(modal, 'Lương cơ bản').fill('12000000');
    await getField(modal, 'Hệ số lương').fill('1.5');
    await modal.getByRole('button', { name: 'Lưu', exact: true }).click();

    await expect(page.getByText('Đã thêm hợp đồng')).toBeVisible();
    const newContract = getEmployeeDetailsModal(page).locator('tbody tr').filter({ hasText: '12.000.000 VNĐ' });
    await expect(newContract.locator('td').nth(2)).toHaveText('—');
    await expect(newContract.locator('td').nth(4)).toHaveText('ACTIVE');
    expect(state.contractRequests).toHaveLength(1);
  });

  test('TC07.15.13 - Hủy thêm hợp đồng bằng nút Hủy hoặc biểu tượng X', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    let modal = await openContractForm(page);
    await getField(modal, 'Lương cơ bản').fill('9000000');
    await modal.getByRole('button', { name: 'Hủy' }).click();
    await expect(modal).toBeHidden();

    await getEmployeeDetailsModal(page).getByRole('button', { name: 'Thêm hợp đồng' }).click();
    modal = getTopModal(page, 'Thêm hợp đồng');
    await getField(modal, 'Lương cơ bản').fill('9000000');
    await modal.locator('.modal-header button').click();
    await expect(modal).toBeHidden();
    expect(state.contractRequests).toHaveLength(0);
  });

  test('TC07.16.1 - Xem thông tin điều chuyển công tác hiện tại', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openRecordTab(page, 'Điều chuyển');

    await expect(modal.getByText('Chi nhánh Hà Nội')).toBeVisible();
    await expect(modal.getByText('Chuyên viên nhân sự')).toBeVisible();
    await expect(modal.getByText('Đang làm việc')).toBeVisible();
  });

  test('TC07.16.2 - Điều chuyển nhân viên sang chi nhánh mới', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openRecordTab(page, 'Điều chuyển');
    await modal.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
    await getField(modal, 'Chi nhánh').selectOption('store-2');
    await getField(modal, 'Chức vụ').fill('Trưởng phòng Kỹ thuật');
    await getField(modal, 'Trạng thái').selectOption('ACTIVE');
    await modal.getByRole('button', { name: 'Lưu điều chuyển' }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    expect(state.employees[0].storeId).toBe('store-2');
    expect(state.employees[0].storeName).toBe('Chi nhánh Hồ Chí Minh');
    expect(state.employees[0].position).toBe('Trưởng phòng Kỹ thuật');
  });

  const transferValidationCases = [
    {
      id: 'TC07.16.3',
      title: 'Chức vụ chỉ có khoảng trắng',
      field: 'Chức vụ',
      value: '   ',
      message: 'Chức vụ không được để trống hoặc chỉ chứa khoảng trắng',
    },
    {
      id: 'TC07.16.4',
      title: 'bỏ trống Chi nhánh',
      field: 'Chi nhánh',
      value: '',
      message: 'Vui lòng chọn chi nhánh điều chuyển',
    },
    {
      id: 'TC07.16.5',
      title: 'bỏ trống Trạng thái làm việc',
      field: 'Trạng thái',
      value: '',
      message: 'Vui lòng chọn trạng thái làm việc của nhân viên',
    },
  ];

  for (const scenario of transferValidationCases) {
    test(`${scenario.id} - Không điều chuyển khi ${scenario.title}`, async ({ page }) => {
      test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      const state = await mockEmployeesApi(page);
      await page.goto(EMPLOYEE_PAGE);
      const modal = await openRecordTab(page, 'Điều chuyển');
      await modal.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
      const field = getField(modal, scenario.field);
      if (scenario.field === 'Chức vụ') await field.fill(scenario.value);
      else await field.selectOption(scenario.value);
      await expectNoApiRequest(page, 'PUT', '/employees/employee-1', () =>
        modal.getByRole('button', { name: 'Lưu điều chuyển' }).click()
      );

      await expect(page.getByText(scenario.message, { exact: true })).toBeVisible({ timeout: 1500 });
    });
  }

  test('TC07.16.7 - Không điều chuyển nhân viên đã nghỉ việc', async ({ page }) => {
    test.fail(true, 'Workbook TC-07 ghi nhận FAIL khi điều chuyển nhân viên đã nghỉ việc');
    const employees = MOCK_EMPLOYEES.map((employee) => ({ ...employee }));
    employees[0].employmentStatus = 'TERMINATED';
    await mockEmployeesApi(page, {
      employees,
      updateError: 'Không thể điều chuyển chi nhánh cho nhân viên đã thôi việc',
    });
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openRecordTab(page, 'Điều chuyển');
    await modal.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
    await getField(modal, 'Chi nhánh').selectOption('store-2');
    await getField(modal, 'Chức vụ').fill('Trưởng phòng Kỹ thuật');
    await getField(modal, 'Trạng thái').selectOption('ACTIVE');
    await modal.getByRole('button', { name: 'Lưu điều chuyển' }).click();

    await expect(page.getByText('Không thể điều chuyển chi nhánh cho nhân viên đã thôi việc', { exact: true })).toBeVisible({ timeout: 1500 });
  });

  test('TC07.16.8 - Hủy chỉnh sửa điều chuyển công tác', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openRecordTab(page, 'Điều chuyển');
    await modal.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
    await getField(modal, 'Chi nhánh').selectOption('store-2');
    await getField(modal, 'Chức vụ').fill('Thay đổi chưa lưu');
    await modal.getByRole('button', { name: 'Hủy', exact: true }).click();

    await expect(modal.getByText('Chi nhánh Hà Nội')).toBeVisible();
    await expect(modal.getByText('Chuyên viên nhân sự')).toBeVisible();
    expect(state.updateRequests).toHaveLength(0);
  });

  test('TC07.16.9 - Đồng bộ dữ liệu điều chuyển sang Công việc và danh sách', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openRecordTab(page, 'Điều chuyển');
    await modal.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
    await getField(modal, 'Chi nhánh').selectOption('store-2');
    await getField(modal, 'Chức vụ').fill('Trưởng phòng Kỹ thuật');
    await getField(modal, 'Trạng thái').selectOption('INACTIVE');
    await modal.getByRole('button', { name: 'Lưu điều chuyển' }).click();
    await expect(page.getByText('Cập nhật thành công')).toBeVisible();

    await openEmployeeTab(modal, 'Công việc');
    await expect(modal.getByText('Trưởng phòng Kỹ thuật')).toBeVisible();
    await openEmployeeTab(modal, 'Điều chuyển');
    await expect(modal.getByText('Chi nhánh Hồ Chí Minh')).toBeVisible();
    await expect(modal.getByText('Không hoạt động')).toBeVisible();

    await modal.getByRole('button', { name: 'Đóng' }).click();
    const row = page.locator('tbody tr').filter({ hasText: 'Trần Thị Mai' });
    await expect(row.getByText('Không hoạt động')).toBeVisible();
    expect(state.employees[0]).toMatchObject({
      storeId: 'store-2',
      storeName: 'Chi nhánh Hồ Chí Minh',
      position: 'Trưởng phòng Kỹ thuật',
      employmentStatus: 'INACTIVE',
    });
  });
});
