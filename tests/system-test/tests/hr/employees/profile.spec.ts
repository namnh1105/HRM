import { test, expect } from '../../fixtures/hr.fixture';
import { mockEmployeesApi } from '../../helpers/employees/api';
import { Locator, Page } from '@playwright/test';
import { EMPLOYEE_PAGE, expectNoApiRequest, getField, openEmployeeDetails, openEmployeeTab } from '../../helpers/employees/page';

async function openSectionForEditing(page: Page, tab: string) {
  const modal = await openEmployeeDetails(page);
  if (tab !== 'Tổng quan') await openEmployeeTab(modal, tab);
  await modal.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
  return modal;
}

async function assertEditorStayedOpen(modal: Locator, field: string) {
  await expect(getField(modal, field)).toBeVisible();
}

test.describe('TC07 - Hồ sơ và cập nhật nhân viên', () => {
  test('TC07.9.1 - Mở modal chi tiết nhân viên', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openEmployeeDetails(page);

    await expect(modal.locator('.modal-title')).toHaveText('Chi tiết nhân viên');
    await expect(modal.getByText('Trần Thị Mai')).toBeVisible();
    await expect(modal.getByRole('button', { name: 'Tổng quan', exact: true })).toBeVisible();
  });

  test('TC07.9.2 - Chuyển đổi giữa chế độ xem và chỉnh sửa thông tin tổng quan', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openEmployeeDetails(page);

    await expect(getField(modal, 'Họ')).toHaveCount(0);
    await modal.getByRole('button', { name: 'Chỉnh sửa', exact: true }).click();
    await expect(getField(modal, 'Họ')).toBeVisible();
    await modal.getByRole('button', { name: 'Hủy', exact: true }).click();
    await expect(getField(modal, 'Họ')).toHaveCount(0);
  });

  test('TC07.9.3 - Cập nhật thông tin cơ bản và địa chỉ', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openSectionForEditing(page, 'Tổng quan');

    await getField(modal, 'Họ').fill('Nguyễn');
    await getField(modal, 'Tên').fill('Thu Trang');
    await getField(modal, 'Email').fill('trang.nguyen@company.com');
    await getField(modal, 'Điện thoại').fill('0911222333');
    await getField(modal, 'Thường trú').fill('Đống Đa, Hà Nội');
    await modal.getByRole('button', { name: 'Lưu', exact: true }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    expect(state.updateRequests).toHaveLength(1);
    expect(state.updateRequests[0].body).toMatchObject({
      lastName: 'Nguyễn',
      firstName: 'Thu Trang',
      email: 'trang.nguyen@company.com',
    });
  });

  const overviewValidationCases = [
    { id: 'TC07.9.4', title: 'Số điện thoại sai định dạng', field: 'Điện thoại', value: '123' },
    { id: 'TC07.9.5', title: 'Số điện thoại đã tồn tại', field: 'Điện thoại', value: '0987654321', updateError: 'Số điện thoại này đã tồn tại trong hệ thống', message: 'Số điện thoại này đã tồn tại trong hệ thống' },
    { id: 'TC07.9.6', title: 'ngày sinh ở tương lai', field: 'Ngày sinh', value: '2999-01-01' },
    { id: 'TC07.9.7', title: 'Số CCCD sai định dạng', field: 'Số CCCD/CMND', value: 'ABC' },
    { id: 'TC07.9.8', title: 'Số CCCD đã tồn tại', field: 'Số CCCD/CMND', value: '098765432109', updateError: 'Số CCCD/CMND đã tồn tại trong hệ thống', message: 'Số CCCD/CMND đã tồn tại trong hệ thống' },
    { id: 'TC07.9.9', title: 'email đã tồn tại', field: 'Email', value: 'binh.nguyen@company.com', updateError: 'Email này đã tồn tại trong hệ thống', message: 'Email này đã tồn tại trong hệ thống' },
    { id: 'TC07.9.10', title: 'Email sai định dạng', field: 'Email', value: 'email-khong-hop-le' },
    { id: 'TC07.9.11', title: 'email thành khoảng trắng', field: 'Email', value: '   ' },
  ];

  for (const scenario of overviewValidationCases) {
    test(`${scenario.id} - Không lưu khi ${scenario.title}`, async ({ page }) => {
      test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      await mockEmployeesApi(page, { updateError: scenario.updateError });
      await page.goto(EMPLOYEE_PAGE);
      const modal = await openSectionForEditing(page, 'Tổng quan');

      await getField(modal, scenario.field).fill(scenario.value);
      const save = modal.getByRole('button', { name: 'Lưu', exact: true });
      if (scenario.updateError) {
        await save.click();
        await expect(page.getByText(scenario.message!, { exact: true })).toBeVisible({ timeout: 1500 });
      } else {
        await expectNoApiRequest(page, 'PUT', '/employees/employee-1', () => save.click());
      }
      await assertEditorStayedOpen(modal, scenario.field);
    });
  }

  test('TC07.10.1 - Mở modal sửa nhanh nhân viên', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    await page.locator('tbody tr').filter({ hasText: 'Trần Thị Mai' }).getByRole('button', { name: 'Sửa' }).click();

    const modal = page.locator('.modal').last();
    await expect(modal.locator('.modal-title')).toHaveText('Sửa nhân viên');
    await expect(getField(modal, 'Họ và tên')).toHaveValue('Trần Thị Mai');
  });

  test('TC07.10.2 - Cập nhật nhanh thông tin nhân viên', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    await page.locator('tbody tr').filter({ hasText: 'Trần Thị Mai' }).getByRole('button', { name: 'Sửa' }).click();
    const modal = page.locator('.modal').last();
    await getField(modal, 'Họ và tên').fill('Trần Thu Mai');
    await getField(modal, 'Email').fill('thu.mai@company.com');
    await getField(modal, 'Điện thoại').fill('0911222333');
    await modal.getByRole('button', { name: 'Lưu' }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    expect(state.updateRequests).toHaveLength(1);
    await expect(page.locator('tbody tr').filter({ hasText: 'Trần Thu Mai' })).toBeVisible();
  });

  const quickEditValidationCases = [
    { id: 'TC07.10.3', title: 'để trống Họ và tên', field: 'Họ và tên', value: '', message: 'Vui lòng điền đủ thông tin' },
    { id: 'TC07.10.4', title: 'Họ và tên chỉ có khoảng trắng', field: 'Họ và tên', value: '   ', message: 'Vui lòng nhập lại họ và tên, không chấp nhận họ và tên chỉ chứa khoảng trắng', fails: true },
    { id: 'TC07.10.5', title: 'để trống Email', field: 'Email', value: '', message: 'Vui lòng điền đủ thông tin' },
    { id: 'TC07.10.6', title: 'Email chỉ có khoảng trắng', field: 'Email', value: '   ', message: 'Vui lòng điền đủ thông tin' },
    { id: 'TC07.10.7', title: 'Email sai định dạng', field: 'Email', value: 'email-khong-hop-le', fails: true },
    { id: 'TC07.10.8', title: 'email đã tồn tại', field: 'Email', value: 'binh.nguyen@company.com', message: 'Email này đã tồn tại trong hệ thống', fails: true, updateError: 'Email này đã tồn tại trong hệ thống' },
    { id: 'TC07.10.9', title: 'Số điện thoại sai định dạng', field: 'Điện thoại', value: '123', fails: true },
    { id: 'TC07.10.10', title: 'Số điện thoại đã tồn tại', field: 'Điện thoại', value: '0987654321', message: 'Số điện thoại này đã tồn tại trong hệ thống', fails: true, updateError: 'Số điện thoại này đã tồn tại trong hệ thống' },
  ];

  for (const scenario of quickEditValidationCases) {
    test(`${scenario.id} - Sửa nhanh không hợp lệ khi ${scenario.title}`, async ({ page }) => {
      if (scenario.fails) test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      const state = await mockEmployeesApi(page, { updateError: scenario.updateError });
      await page.goto(EMPLOYEE_PAGE);
      await page.locator('tbody tr').filter({ hasText: 'Trần Thị Mai' }).getByRole('button', { name: 'Sửa' }).click();
      const modal = page.locator('.modal').last();
      const values = {
        'Họ và tên': 'Nhân viên Kiểm thử',
        Email: 'kiemthu@company.com',
        'Điện thoại': '0909999888',
      };
      for (const [label, value] of Object.entries(values)) {
        await getField(modal, label).fill(label === scenario.field ? scenario.value : value);
      }
      const save = modal.getByRole('button', { name: 'Lưu' });
      if (scenario.updateError) {
        await save.click();
        await expect(page.getByText(scenario.message, { exact: true })).toBeVisible({ timeout: 1500 });
      } else if (scenario.message) {
        await expectNoApiRequest(page, 'PUT', '/employees/employee-1', () => save.click());
        await expect(page.getByText(scenario.message, { exact: true })).toBeVisible({ timeout: 1500 });
      } else {
        await expectNoApiRequest(page, 'PUT', '/employees/employee-1', () => save.click());
        await expect(modal).toBeVisible();
        await expect(getField(modal, scenario.field)).toBeVisible();
      }
    });
  }

  test('TC07.10.11 - Hủy sửa nhanh bằng nút Hủy hoặc biểu tượng X', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    await page.locator('tbody tr').filter({ hasText: 'Trần Thị Mai' }).getByRole('button', { name: 'Sửa' }).click();
    const modal = page.locator('.modal').last();
    await getField(modal, 'Họ và tên').fill('Tên chưa lưu');
    await modal.getByRole('button', { name: 'Hủy' }).click();

    await expect(modal).toBeHidden();
    await expect(page.locator('tbody tr').filter({ hasText: 'Tên chưa lưu' })).toHaveCount(0);
  });

  test('TC07.11.1 - Xem thông tin công việc', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openEmployeeDetails(page);
    await openEmployeeTab(modal, 'Công việc');

    await expect(modal.getByText('Thông tin công việc')).toBeVisible();
    await expect(modal.getByText('Chuyên viên nhân sự')).toBeVisible();
    await expect(modal.getByText('Ngày vào làm')).toBeVisible();
  });

  test('TC07.11.2 - Cập nhật thông tin công việc', async ({ page }) => {
    test.fail(true, 'Workbook TC-07 ghi nhận FAIL khi cập nhật thông tin công việc');
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openSectionForEditing(page, 'Công việc');
    await getField(modal, 'Chức vụ').fill('Trưởng nhóm nhân sự');
    await getField(modal, 'Ngày vào làm').fill('2023-01-01');
    await modal.getByRole('button', { name: 'Lưu', exact: true }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    expect(state.updateRequests).toHaveLength(1);
  });

  const workValidationCases = [
    { id: 'TC07.11.3', title: 'Ngày nghỉ việc nhỏ hơn Ngày vào làm', field: 'Ngày nghỉ', value: '2021-01-01', updateError: 'Ngày nghỉ việc không được trước ngày vào làm', message: 'Ngày nghỉ việc không được trước ngày vào làm' },
    { id: 'TC07.11.4', title: 'chọn Đã nghỉ nhưng để trống Ngày nghỉ', field: 'Trạng thái', value: 'TERMINATED', other: { field: 'Ngày nghỉ', value: '' } },
    { id: 'TC07.11.5', title: 'Chức vụ chỉ có khoảng trắng', field: 'Chức vụ', value: '   ' },
    { id: 'TC07.11.6', title: 'Chức vụ vượt quá 100 ký tự', field: 'Chức vụ', value: 'x'.repeat(101) },
  ];

  for (const scenario of workValidationCases) {
    test(`${scenario.id} - Không lưu khi ${scenario.title}`, async ({ page }) => {
      test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      const state = await mockEmployeesApi(page);
      await page.goto(EMPLOYEE_PAGE);
      const modal = await openSectionForEditing(page, 'Công việc');
      if (scenario.field === 'Trạng thái') {
        await getField(modal, scenario.field).selectOption(scenario.value);
      } else {
        await getField(modal, scenario.field).fill(scenario.value);
      }
      if ('other' in scenario && scenario.other) {
        await getField(modal, scenario.other.field).fill(scenario.other.value);
      }
      const save = modal.getByRole('button', { name: 'Lưu', exact: true });
      if ('updateError' in scenario && scenario.updateError) {
        await save.click();
        await expect(page.getByText(scenario.message, { exact: true })).toBeVisible({ timeout: 1500 });
      } else {
        await expectNoApiRequest(page, 'PUT', '/employees/employee-1', () => save.click());
      }
      await assertEditorStayedOpen(modal, scenario.field);
    });
  }

  test('TC07.11.7 - Cập nhật trạng thái làm việc', async ({ page }) => {
    test.fail(true, 'Workbook TC-07 ghi nhận FAIL khi thay đổi trạng thái nhân sự');
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openSectionForEditing(page, 'Công việc');
    await getField(modal, 'Trạng thái').selectOption('INACTIVE');
    await modal.getByRole('button', { name: 'Lưu', exact: true }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    expect(state.updateRequests[0].body.employmentStatus).toBe('INACTIVE');
  });

  test('TC07.11.8 - Hủy chỉnh sửa thông tin công việc', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openSectionForEditing(page, 'Công việc');
    await getField(modal, 'Chức vụ').fill('Thay đổi chưa lưu');
    await modal.getByRole('button', { name: 'Hủy', exact: true }).click();

    await expect(getField(modal, 'Chức vụ')).toHaveCount(0);
    expect(state.updateRequests).toHaveLength(0);
  });

  test('TC07.12.1 - Xem thông tin ngân hàng và thuế', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openEmployeeDetails(page);
    await openEmployeeTab(modal, 'Ngân hàng');

    await expect(modal.getByText('Vietcombank')).toBeVisible();
    await expect(modal.getByText('0123456789')).toBeVisible();
    await expect(modal.getByText('1234567890')).toBeVisible();
  });

  test('TC07.12.2 - Cập nhật thông tin ngân hàng', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openSectionForEditing(page, 'Ngân hàng');
    await getField(modal, 'Tên ngân hàng').fill('Techcombank');
    await getField(modal, 'Số tài khoản').fill('123456789012');
    await getField(modal, 'Mã số thuế').fill('0123456789');
    await modal.getByRole('button', { name: 'Lưu', exact: true }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    expect(state.updateRequests[0].body).toMatchObject({
      bankName: 'Techcombank',
      bankAccountNumber: '123456789012',
      taxCode: '0123456789',
    });
  });

  const bankValidationCases = [
    { id: 'TC07.12.3', title: 'Số tài khoản sai định dạng', field: 'Số tài khoản', value: 'ABC123' },
    { id: 'TC07.12.4', title: 'Số tài khoản vượt quá 30 ký tự', field: 'Số tài khoản', value: '1'.repeat(31) },
    { id: 'TC07.12.5', title: 'Số tài khoản chỉ có khoảng trắng', field: 'Số tài khoản', value: '   ' },
    { id: 'TC07.12.6', title: 'Mã số thuế sai định dạng', field: 'Mã số thuế', value: 'ABC123' },
    { id: 'TC07.12.7', title: 'Mã số thuế đã tồn tại', field: 'Mã số thuế', value: '9876543210', updateError: 'Mã số thuế này đã tồn tại trong hệ thống', message: 'Mã số thuế này đã tồn tại trong hệ thống' },
    { id: 'TC07.12.8', title: 'Mã số thuế chỉ có khoảng trắng', field: 'Mã số thuế', value: '   ' },
    { id: 'TC07.12.9', title: 'Tên ngân hàng chỉ có khoảng trắng', field: 'Tên ngân hàng', value: '   ' },
    { id: 'TC07.12.10', title: 'Tên ngân hàng vượt quá 100 ký tự', field: 'Tên ngân hàng', value: 'x'.repeat(101) },
  ];

  for (const scenario of bankValidationCases) {
    test(`${scenario.id} - Không lưu khi ${scenario.title}`, async ({ page }) => {
      test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      await mockEmployeesApi(page, { updateError: scenario.updateError });
      await page.goto(EMPLOYEE_PAGE);
      const modal = await openSectionForEditing(page, 'Ngân hàng');
      await getField(modal, scenario.field).fill(scenario.value);
      const save = modal.getByRole('button', { name: 'Lưu', exact: true });
      if (scenario.updateError) {
        await save.click();
        await expect(page.getByText(scenario.message!, { exact: true })).toBeVisible({ timeout: 1500 });
      } else {
        await expectNoApiRequest(page, 'PUT', '/employees/employee-1', () => save.click());
      }
      await assertEditorStayedOpen(modal, scenario.field);
    });
  }

  test('TC07.12.11 - Hủy chỉnh sửa thông tin ngân hàng', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openSectionForEditing(page, 'Ngân hàng');
    await getField(modal, 'Tên ngân hàng').fill('Thay đổi chưa lưu');
    await modal.getByRole('button', { name: 'Hủy', exact: true }).click();

    await expect(getField(modal, 'Tên ngân hàng')).toHaveCount(0);
    expect(state.updateRequests).toHaveLength(0);
  });

  test('TC07.13.1 - Xem thông tin bảo hiểm và danh sách đăng ký', async ({ page }) => {
    await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openEmployeeDetails(page);
    await openEmployeeTab(modal, 'Bảo hiểm');

    await expect(modal.getByText('123456789012')).toBeVisible();
    await expect(modal.getByText('HN123456789')).toBeVisible();
    await expect(modal.getByText('Bảo hiểm xã hội')).toBeVisible();
    await expect(modal.getByText('BHXH-001')).toBeVisible();
  });

  test('TC07.13.2 - Cập nhật mã BHXH và BHYT', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openSectionForEditing(page, 'Bảo hiểm');
    await getField(modal, 'BHXH').fill('123456789013');
    await getField(modal, 'BHYT').fill('HN987654321');
    await modal.getByRole('button', { name: 'Lưu', exact: true }).click();

    await expect(page.getByText('Cập nhật thành công')).toBeVisible();
    expect(state.updateRequests[0].body).toMatchObject({
      socialInsuranceNumber: '123456789013',
      healthInsuranceNumber: 'HN987654321',
    });
  });

  const insuranceValidationCases = [
    { id: 'TC07.13.3', title: 'Mã BHXH sai định dạng', field: 'BHXH', value: 'ABC123' },
    { id: 'TC07.13.4', title: 'Mã BHXH đã tồn tại', field: 'BHXH', value: '987654321098', updateError: 'Mã số BHXH này đã tồn tại trong hệ thống', message: 'Mã số BHXH này đã tồn tại trong hệ thống' },
    { id: 'TC07.13.5', title: 'Mã BHXH chỉ có khoảng trắng', field: 'BHXH', value: '   ' },
    { id: 'TC07.13.6', title: 'Mã BHXH vượt quá 20 ký tự', field: 'BHXH', value: '1'.repeat(21) },
    { id: 'TC07.13.7', title: 'Mã BHYT sai định dạng', field: 'BHYT', value: '!@#-invalid' },
    { id: 'TC07.13.8', title: 'Mã BHYT đã tồn tại', field: 'BHYT', value: 'HCM987654321', updateError: 'Mã thẻ BHYT này đã tồn tại trong hệ thống', message: 'Mã thẻ BHYT này đã tồn tại trong hệ thống' },
    { id: 'TC07.13.9', title: 'Mã BHYT chỉ có khoảng trắng', field: 'BHYT', value: '   ' },
    { id: 'TC07.13.10', title: 'Mã BHYT vượt quá 20 ký tự', field: 'BHYT', value: 'H'.repeat(21) },
  ];

  for (const scenario of insuranceValidationCases) {
    test(`${scenario.id} - Không lưu khi ${scenario.title}`, async ({ page }) => {
      test.fail(true, `Workbook TC-07 ghi nhận FAIL: ${scenario.title}`);
      await mockEmployeesApi(page, { updateError: scenario.updateError });
      await page.goto(EMPLOYEE_PAGE);
      const modal = await openSectionForEditing(page, 'Bảo hiểm');
      await getField(modal, scenario.field).fill(scenario.value);
      const save = modal.getByRole('button', { name: 'Lưu', exact: true });
      if (scenario.updateError) {
        await save.click();
        await expect(page.getByText(scenario.message!, { exact: true })).toBeVisible({ timeout: 1500 });
      } else {
        await expectNoApiRequest(page, 'PUT', '/employees/employee-1', () => save.click());
      }
      await assertEditorStayedOpen(modal, scenario.field);
    });
  }

  test('TC07.13.11 - Hủy chỉnh sửa thông tin bảo hiểm', async ({ page }) => {
    const state = await mockEmployeesApi(page);
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openSectionForEditing(page, 'Bảo hiểm');
    await getField(modal, 'BHXH').fill('Thay đổi chưa lưu');
    await modal.getByRole('button', { name: 'Hủy', exact: true }).click();

    await expect(getField(modal, 'BHXH')).toHaveCount(0);
    expect(state.updateRequests).toHaveLength(0);
  });

  test('TC07.13.12 - Hiển thị trạng thái trống khi chưa có đăng ký bảo hiểm', async ({ page }) => {
    await mockEmployeesApi(page, { insuranceRegistrations: [] });
    await page.goto(EMPLOYEE_PAGE);
    const modal = await openEmployeeDetails(page);
    await openEmployeeTab(modal, 'Bảo hiểm');

    await expect(modal.getByText('Chưa có đăng ký bảo hiểm')).toBeVisible();
  });
});
