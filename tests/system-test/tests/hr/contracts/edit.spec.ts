import { test, expect } from '../../fixtures/hr.fixture';
import { createContractState, mockContractsApi } from '../../helpers/contracts/api';
import { MIN_SALARY, MOCK_CONTRACTS, viDate } from '../../helpers/contracts/data';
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
  // ─── TC12.9: Sửa hợp đồng ────────────────────────────────────────────────────
  test('TC12.9.1 - Mở modal Sửa và kiểm tra trường ID Nhân viên bị ẩn', async ({ page }) => {
    await setupEdit(page);

    const modal = getModal(page);
    await expect(modal.locator('.modal-title')).toHaveText('Sửa hợp đồng');
    await expect(modal.locator('.field-label', { hasText: 'ID Nhân viên' })).toHaveCount(0);

    await expect(field(page, 'Loại hợp đồng')).toHaveValue('DEFINITE_TERM');
    await expect(field(page, 'Từ ngày')).toHaveValue('2024-01-01');
    await expect(field(page, 'Đến ngày')).toHaveValue('2024-12-31');
    await expect(field(page, 'Lương cơ bản')).toHaveValue('15000000');
    await expect(field(page, 'Hệ số lương')).toHaveValue('1.5');
    await expect(field(page, 'Phụ cấp')).toHaveValue('500000');
    await expect(field(page, 'Trạng thái')).toHaveValue('ACTIVE');
  });

  test('TC12.9.2 - Cập nhật thông tin hợp đồng thành công', async ({ page }) => {
    const state = await setupEdit(page);

    await field(page, 'Đến ngày').fill('2025-06-30');
    await field(page, 'Lương cơ bản').fill('18000000');
    await field(page, 'Phụ cấp').fill('2000000');
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Cập nhật thành công');
    await expect(getModal(page)).toBeHidden();
    await expect(page.locator('tbody tr', { hasText: ROW }).locator('td').nth(3)).toHaveText(viDate('2025-06-30'));

    expect(state.requests[0].fields).toMatchObject({ endDate: '2025-06-30', baseSalary: '18000000', allowance: '2000000' });
    // Bảng không có cột Lương → kiểm tra mức lương mới qua modal Sửa
    await openEditModal(page, ROW);
    await expect(field(page, 'Lương cơ bản')).toHaveValue('18000000');
  });

  test('TC12.9.3 - Chuyển đổi trạng thái hợp đồng (Gia hạn / Chấm dứt)', async ({ page }) => {
    const state = await setupEdit(page);
    const row = page.locator('tbody tr', { hasText: ROW });

    await field(page, 'Trạng thái').selectOption('RENEWED');
    await save(page);
    await expect(page.locator('.toast-success').last()).toHaveText('Cập nhật thành công');
    await expect(row.locator('.badge-blue')).toHaveText('Đã gia hạn');
    expect(state.requests[0].fields.status).toBe('RENEWED');

    await openEditModal(page, ROW);
    await field(page, 'Trạng thái').selectOption('TERMINATED');
    await save(page);
    await expect(row.locator('.badge-amber')).toHaveText('Đã chấm dứt');
    expect(state.requests[1].fields.status).toBe('TERMINATED');
  });

  test('TC12.9.4 - Cập nhật thành công khi Ngày kết thúc bằng Ngày bắt đầu', async ({ page }) => {
    const state = await setupEdit(page, undefined, (s) => {
      s.rows[0].startDate = '2024-05-01';
    });

    await field(page, 'Đến ngày').fill('2024-05-01');
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Cập nhật thành công');
    await expect(page.locator('.toast-error')).toHaveCount(0);
    await expect(getModal(page)).toBeHidden();
    expect(state.requests[0].fields.endDate).toBe('2024-05-01');
  });

  test('TC12.9.5 - Tự động áp dụng giá trị mặc định khi xóa trống Hệ số lương và Phụ cấp', async ({ page }) => {
    const state = await setupEdit(page);

    await field(page, 'Hệ số lương').fill('');
    await field(page, 'Phụ cấp').fill('');
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Cập nhật thành công');
    // FE không gửi 2 trường rỗng → để backend xử lý (mặc định 1.0 / 0.0 theo đặc tả)
    expect(state.requests[0].fields.salaryCoefficient).toBeUndefined();
    expect(state.requests[0].fields.allowance).toBeUndefined();
  });

  test('TC12.9.6 - Cập nhật thành công với Lương cơ bản đúng bằng mức tối thiểu 2.340.000 VNĐ', async ({ page }) => {
    const state = await setupEdit(page);

    await field(page, 'Lương cơ bản').fill(String(MIN_SALARY));
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Cập nhật thành công');
    await expect(getModal(page)).toBeHidden();
    expect(state.requests[0].fields.baseSalary).toBe('2340000');

    await openEditModal(page, ROW);
    await expect(field(page, 'Lương cơ bản')).toHaveValue('2340000');
  });

  test('TC12.9.7 - Đính kèm file tài liệu mới thành công khi cập nhật hợp đồng', async ({ page }) => {
    const state = await setupEdit(page);

    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('phu_luc_gia_han.pdf', 'application/pdf'));
    await expect(getModal(page)).toContainText('Đã chọn: phu_luc_gia_han.pdf');
    await save(page);

    await expect(page.locator('.toast-success')).toHaveText('Cập nhật thành công');
    expect(state.requests[0].files.map((f) => f.filename)).toEqual(['phu_luc_gia_han.pdf']);
  });

  test('TC12.9.8 - Cập nhật thất bại khi sửa Đến ngày đứng trước Từ ngày', async ({ page }) => {
    test.fail(true, BUG + 'FE chưa validate; backend trả thông báo tiếng Anh và FE chỉ hiển thị "Thao tác thất bại"');
    const msg = 'Ngày kết thúc không được trước ngày bắt đầu';
    await setupEdit(page, msg);

    await field(page, 'Đến ngày').fill('2023-12-01');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.9 - Cập nhật thất bại khi xóa trắng Đến ngày ở HĐ có thời hạn', async ({ page }) => {
    test.fail(true, BUG + 'chưa bắt buộc Đến ngày với hợp đồng có thời hạn');
    const msg = 'Hợp đồng có thời hạn bắt buộc phải có ngày kết thúc';
    await setupEdit(page, msg);

    await field(page, 'Đến ngày').fill('');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.10 - Cập nhật thất bại khi sửa Ngày ký sau Ngày kết thúc hợp đồng', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate ngày ký > ngày kết thúc');
    const msg = 'Ngày ký không được sau ngày kết thúc hợp đồng';
    await setupEdit(page, msg);

    await field(page, 'Đến ngày').fill('2024-12-31');
    await field(page, 'Ngày ký').fill('2025-01-15');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.11 - Cập nhật thất bại khi sửa thời hạn trùng lặp với hợp đồng hiệu lực khác', async ({ page }) => {
    test.fail(true, BUG + 'chưa kiểm tra chồng chéo thời gian với hợp đồng hiệu lực khác');
    const msg = 'Nhân viên đã có hợp đồng lao động đang còn hiệu lực trong khoảng thời gian này';
    await setupEdit(page, msg);

    // Nhân viên có HĐ khác hiệu lực 01/07/2025 - 31/12/2025 → kéo dài Đến ngày sang 30/09/2025 sẽ đè lên
    await field(page, 'Đến ngày').fill('2025-09-30');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.12 - Cập nhật thất bại khi xóa trống Lương cơ bản', async ({ page }) => {
    test.fail(true, BUG + 'modal Sửa không kiểm tra lương cơ bản rỗng (chỉ modal Thêm có kiểm tra)');
    const msg = 'Vui lòng nhập lương cơ bản';
    await setupEdit(page, msg);

    await field(page, 'Lương cơ bản').fill('');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.13 - Cập nhật thất bại khi sửa Lương cơ bản < mức tối thiểu 2.340.000 VNĐ', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate lương cơ bản tối thiểu');
    const msg = 'Lương cơ bản tối thiểu là 2.340.000 VNĐ';
    await setupEdit(page, msg);

    await field(page, 'Lương cơ bản').fill(String(MIN_SALARY - 1));
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.14 - Cập nhật thất bại khi sửa Hệ số lương <= 0', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate hệ số lương > 0');
    const msg = 'Hệ số lương phải lớn hơn 0';
    await setupEdit(page, msg);

    await field(page, 'Hệ số lương').fill('0');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.15 - Cập nhật thất bại khi sửa Phụ cấp là số âm', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate phụ cấp >= 0');
    const msg = 'Tiền phụ cấp phải lớn hơn hoặc bằng 0';
    await setupEdit(page, msg);

    await field(page, 'Phụ cấp').fill('-500000');
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.16 - Cập nhật thất bại khi đính kèm file mới sai định dạng', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate định dạng file đính kèm');
    const msg = 'Định dạng tệp không được hỗ trợ (chỉ chấp nhận PDF, DOC, DOCX, JPG, PNG)';
    await setupEdit(page, msg);

    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('phu_luc.exe', 'application/x-msdownload'));
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.17 - Cập nhật thất bại khi file đính kèm mới vượt quá dung lượng', async ({ page }) => {
    test.fail(true, BUG + 'chưa validate dung lượng file đính kèm (tối đa 10MB)');
    const msg = 'Dung lượng tệp vượt quá giới hạn cho phép (tối đa 10MB)';
    await setupEdit(page, msg);

    await field(page, 'Đính kèm tài liệu').setInputFiles(filePayload('phu_luc_heavy.pdf', 'application/pdf', 15 * 1024 * 1024));
    await save(page);

    await expect(page.getByText(msg)).toBeVisible(EXPECT_ERR);
  });

  test('TC12.9.18 - Hủy thao tác sửa hợp đồng khi nhấn nút "Hủy" hoặc icon "X"', async ({ page }) => {
    const state = await setupEdit(page);

    // Nhấn "Hủy"
    await field(page, 'Lương cơ bản').fill('25000000');
    await getModal(page).getByRole('button', { name: 'Hủy' }).click();
    await expect(getModal(page)).toBeHidden();

    // Mở lại: dữ liệu cũ giữ nguyên; sửa dở rồi nhấn icon "X"
    await openEditModal(page, ROW);
    await expect(field(page, 'Lương cơ bản')).toHaveValue('15000000');
    await field(page, 'Lương cơ bản').fill('25000000');
    await getModal(page).locator('.modal-header button').click();
    await expect(getModal(page)).toBeHidden();

    expect(state.requests).toHaveLength(0);
    await openEditModal(page, ROW);
    await expect(field(page, 'Lương cơ bản')).toHaveValue('15000000');
  });
});
