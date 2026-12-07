import { test, expect } from '../../fixtures/hr.fixture';
import { createContractState, mockContractsApi } from '../../helpers/contracts/api';
import { EMPLOYEE_ID, MIN_SALARY, MOCK_CONTRACTS, UNKNOWN_EMPLOYEE_ID, viDate } from '../../helpers/contracts/data';
import {
  BUG,
  EMPLOYEE_FIELD,
  EXPECT_ERR,
  ROW,
  URL_PATH,
  field,
  filePayload,
  fillForm,
  getModal,
  openCreateModal,
  openEditModal,
  save,
  setupCreate,
  setupEdit,
} from '../../helpers/contracts/page';

test.describe('TC12 - Trang Hợp đồng', () => {
  // ─── TC12.6: Thêm hợp đồng mới ───────────────────────────────────────────────
  test('TC12.6.1 - Mở popup Thêm hợp đồng', async ({ page }) => {
    await setupCreate(page);

    const modal = getModal(page);
    await expect(modal.locator('.modal-title')).toHaveText('Thêm hợp đồng');
    for (const label of [
      'ID Nhân viên (UUID)',
      'Loại hợp đồng',
      'Từ ngày',
      'Đến ngày',
      'Ngày ký',
      'Lương cơ bản',
      'Hệ số lương',
      'Phụ cấp',
      'Ghi chú',
      'Đính kèm tài liệu',
      'Trạng thái',
    ]) {
      await expect(modal.locator('.field-label', { hasText: label })).toBeVisible();
    }
  });

  test('TC12.6.2 - Thêm hợp đồng mới thành công kèm đính kèm file', async ({ page }) => {
    const state = await setupCreate(page);
    const total = page.locator('.stat-card', { hasText: 'Tổng hợp đồng' }).locator('.stat-value');
    await expect(total).toHaveText('35');

    await fillForm(page, {
      employeeId: EMPLOYEE_ID,
      type: 'DEFINITE_TERM',
      start: '2024-01-01',
      end: '2025-01-01',
      signing: '2023-12-25',
      salary: '15000000',
      coefficient: '1.2',
      allowance: '1000000',
    });
    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('hopdong.pdf', 'application/pdf'));
    await expect(getModal(page)).toContainText('Đã chọn: hopdong.pdf');
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    await expect(getModal(page)).toBeHidden();
    await expect(total).toHaveText('36');
    await expect(page.locator('tbody tr', { hasText: 'Nhân viên mới' }).locator('.badge-green')).toHaveText('Hiệu lực');

    const sent = state.requests[0];
    expect(sent.fields).toMatchObject({
      employeeId: EMPLOYEE_ID,
      contractType: 'DEFINITE_TERM',
      startDate: '2024-01-01',
      endDate: '2025-01-01',
      signingDate: '2023-12-25',
      baseSalary: '15000000',
      salaryCoefficient: '1.2',
      allowance: '1000000',
    });
    expect(sent.files.map((f) => f.filename)).toEqual(['hopdong.pdf']);
  });

  test('TC12.6.3 - Thêm hợp đồng thành công khi không đính kèm file', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, type: 'DEFINITE_TERM', start: '2024-01-01', end: '2025-01-01', salary: '15000000' });
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: 'Nhân viên mới' }).locator('.badge-green')).toHaveText('Hiệu lực');
    expect(state.requests[0].files).toHaveLength(0);
  });

  test('TC12.6.4 - Thêm hợp đồng thành công loại Không xác định thời hạn (để trống Đến ngày)', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, type: 'INDEFINITE_TERM', start: '2026-01-01', salary: '15000000' });
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    await expect(getModal(page)).toBeHidden();
    const row = page.locator('tbody tr', { hasText: 'Nhân viên mới' });
    await expect(row.locator('td').nth(3)).toHaveText('—');
    await expect(row.locator('.badge-green')).toHaveText('Hiệu lực');
    expect(state.requests[0].fields.endDate).toBeUndefined();
  });

  test('TC12.6.5 - Thêm hợp đồng thành công khi Ngày kết thúc bằng Ngày bắt đầu', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, type: 'SEASONAL', start: '2024-05-01', end: '2024-05-01', salary: '15000000' });
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    await expect(page.locator('.toast-error')).toHaveCount(0);
    await expect(getModal(page)).toBeHidden();
    const row = page.locator('tbody tr', { hasText: 'Nhân viên mới' });
    await expect(row.locator('td').nth(2)).toHaveText(viDate('2024-05-01'));
    await expect(row.locator('td').nth(3)).toHaveText(viDate('2024-05-01'));
    expect(state.requests[0].fields).toMatchObject({ startDate: '2024-05-01', endDate: '2024-05-01' });
  });

  test('TC12.6.6 - Tự động áp dụng giá trị mặc định khi để trống Hệ số lương và Phụ cấp', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, start: '2024-01-01', salary: '15000000' });
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    // FE không gửi 2 trường này → backend áp mặc định (ContractService.createContract: 1.0 / 0.0)
    expect(state.requests[0].fields.salaryCoefficient).toBeUndefined();
    expect(state.requests[0].fields.allowance).toBeUndefined();

    await openEditModal(page, 'Nhân viên mới');
    await expect(field(page, 'Hệ số lương')).toHaveValue('1');
    await expect(field(page, 'Phụ cấp')).toHaveValue('0');
  });

  test('TC12.6.7 - Thêm hợp đồng thành công với Lương cơ bản đúng bằng mức tối thiểu (2.340.000 VNĐ)', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, start: '2024-01-01', salary: String(MIN_SALARY) });
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Thêm mới thành công');
    await expect(getModal(page)).toBeHidden();
    expect(state.requests[0].fields.baseSalary).toBe('2340000');

    // Bảng danh sách không có cột Lương → kiểm tra mức lương lưu được qua modal Sửa
    await openEditModal(page, 'Nhân viên mới');
    await expect(field(page, 'Lương cơ bản')).toHaveValue('2340000');
  });

  test('TC12.6.8 - Thêm hợp đồng thất bại khi để trống ID Nhân viên', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: '', salary: '10000000' });
    await save(page);

    await expect(page.locator('.toast-error')).toHaveText('Vui lòng điền đủ thông tin');
    await expect(getModal(page)).toBeVisible();
    expect(state.requests).toHaveLength(0);
  });

  test('TC12.6.9 - Thêm hợp đồng thất bại khi ID Nhân viên chỉ có khoảng trắng', async ({ page }) => {
    test.fail(true, BUG + 'chưa trim/validate ID nhân viên chỉ chứa khoảng trắng');
    const msg = 'ID Nhân viên không được để trống hoặc chỉ chứa khoảng trắng';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: ' ', salary: '10000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.10 - Thêm hợp đồng thất bại khi ID Nhân viên không tồn tại trong hệ thống', async ({ page }) => {
    test.fail(true, BUG + 'FE chỉ hiển thị "Thao tác thất bại", không hiển thị thông báo chi tiết từ backend');
    const msg = 'Nhân viên không tồn tại trong hệ thống';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: UNKNOWN_EMPLOYEE_ID, salary: '10000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.11 - Thêm hợp đồng thất bại khi để trống Đến ngày đối với hợp đồng có thời hạn', async ({ page }) => {
    test.fail(true, BUG + 'chưa bắt buộc Đến ngày với hợp đồng có thời hạn');
    const msg = 'Hợp đồng có thời hạn bắt buộc phải có ngày kết thúc';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, type: 'DEFINITE_TERM', start: '2025-01-01', salary: '12000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.12 - Thêm hợp đồng thất bại khi Ngày kết thúc nhỏ hơn Ngày bắt đầu', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate ngày kết thúc < ngày bắt đầu ở FE; backend trả thông báo tiếng Anh và FE không hiển thị');
    const msg = 'Ngày kết thúc không được trước ngày bắt đầu';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, start: '2024-06-01', end: '2024-01-01', salary: '15000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.13 - Thêm hợp đồng thất bại khi Ngày ký sau Ngày kết thúc hợp đồng', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate ngày ký > ngày kết thúc');
    const msg = 'Ngày ký không được sau ngày kết thúc hợp đồng';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, start: '2024-01-01', end: '2024-12-31', signing: '2025-01-15', salary: '15000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.14 - Thêm hợp đồng thất bại khi trùng khoảng thời gian với hợp đồng hiệu lực khác', async ({ page }) => {
    test.fail(true, BUG + 'chưa kiểm tra chồng chéo thời gian với hợp đồng đang hiệu lực');
    const msg = 'Nhân viên đã có hợp đồng lao động đang còn hiệu lực trong khoảng thời gian này';
    await setupCreate(page, msg);

    // Nhân viên đang có HĐ hiệu lực 01/01/2024 - 31/12/2024 (ct-1)
    await fillForm(page, { employeeId: EMPLOYEE_ID, start: '2024-06-01', end: '2025-06-01', salary: '15000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.15 - Thêm hợp đồng thất bại khi để trống Lương cơ bản', async ({ page }) => {
    const state = await setupCreate(page);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: '' });
    await save(page);

    await expect(page.locator('.toast-error')).toHaveText('Vui lòng nhập lương cơ bản');
    await expect(getModal(page)).toBeVisible();
    expect(state.requests).toHaveLength(0);
  });

  test('TC12.6.16 - Thêm hợp đồng thất bại khi Lương cơ bản nhỏ hơn mức tối thiểu 2.340.000 VNĐ', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate lương cơ bản tối thiểu');
    const msg = 'Lương cơ bản tối thiểu là 2.340.000 VNĐ';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: String(MIN_SALARY - 1) });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.17 - Thêm hợp đồng thất bại khi Hệ số lương <= 0', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate hệ số lương > 0');
    const msg = 'Hệ số lương phải lớn hơn 0';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: '15000000', coefficient: '0' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.18 - Thêm hợp đồng thất bại khi Phụ cấp có giá trị âm', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate phụ cấp >= 0');
    const msg = 'Tiền phụ cấp phải lớn hơn hoặc bằng 0';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: '15000000', allowance: '-1000000' });
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.19 - Thêm hợp đồng thất bại khi đính kèm file sai định dạng', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate định dạng file đính kèm');
    const msg = 'Định dạng tệp không được hỗ trợ (chỉ chấp nhận PDF, DOC, DOCX, JPG, PNG)';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: '15000000' });
    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('hopdong.exe', 'application/x-msdownload'));
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.20 - Thêm hợp đồng thất bại khi file đính kèm vượt quá dung lượng cho phép', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate dung lượng file đính kèm (tối đa 10MB)');
    const msg = 'Dung lượng tệp vượt quá giới hạn cho phép (tối đa 10MB)';
    await setupCreate(page, msg);

    await fillForm(page, { employeeId: EMPLOYEE_ID, salary: '15000000' });
    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('scan_hd.pdf', 'application/pdf', 15 * 1024 * 1024));
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.6.21 - Hủy thao tác thêm hợp đồng khi nhấn nút "Hủy" hoặc icon "X"', async ({ page }) => {
    const state = await setupCreate(page);
    const rowsBefore = await page.locator('tbody tr').count();

    // Nhấn "Hủy"
    await fillForm(page, { salary: '15000000' });
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(getModal(page)).toBeHidden();

    // Mở lại: dữ liệu nhập dở đã bị hủy; nhấn icon "X"
    await openCreateModal(page);
    await expect(field(page, 'Lương cơ bản')).toHaveValue('');
    await fillForm(page, { salary: '15000000' });
    await getModal(page).locator('.modal-header button').click();
    await expect(getModal(page)).toBeHidden();

    expect(state.requests).toHaveLength(0);
    await expect(page.locator('tbody tr')).toHaveCount(rowsBefore);
  });
});
