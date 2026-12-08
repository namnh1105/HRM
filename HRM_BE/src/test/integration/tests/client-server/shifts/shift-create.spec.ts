import { hrTest as test, expect } from '../../../src/fixtures/test.fixture';
import { MESSAGES } from '../../../src/constants/messages';
import { uniqueShiftCode, uniqueSuffix } from '../../../src/utils/generate-data';

test.describe('TC05.1 - Thiết lập cấu hình khung ca làm việc', () => {
  let createdShiftId = '';
  let createdShiftCode = '';
  let createdShiftName = '';

  test.afterAll(async ({ request }) => {
    if (!createdShiftId) return;
    const { AuthApi } = await import('../../../src/api/AuthApi');
    const { ShiftApi } = await import('../../../src/api/ShiftApi');
    const { accessToken } = await new AuthApi(request).login('hr');
    await new ShiftApi(request).delete(accessToken, createdShiftId);
  });

  test('TC05.1.1 - Tạo mới khung ca làm việc hành chính thành công', async ({ page, shiftPage }) => {
    await shiftPage.goto();
    await shiftPage.openCreateModal();

    createdShiftName = `Ca Hành Chính IT ${uniqueSuffix().slice(-6)}`;
    createdShiftCode = uniqueShiftCode('HC_IT');

    await shiftPage.fillCreateForm({
      name: createdShiftName,
      code: createdShiftCode,
      startTime: '08:00',
      endTime: '17:00',
      breakDuration: '1.0',
    });

    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/work-shifts') && r.request().method() === 'POST'),
      shiftPage.submitForm(),
    ]);

    expect(res.status()).toBe(201);
    const body = await res.json();
    createdShiftId = body.data?.id || '';
    await shiftPage.toast.expectVisible(MESSAGES.toast.created);
  });

  test('TC05.1.2 - Tạo mới thất bại do bỏ trống Tên ca hoặc Mã ca', async ({ page, shiftPage }) => {
    await shiftPage.goto();
    await shiftPage.openCreateModal();

    let postCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/work-shifts') && req.method() === 'POST') postCalled = true;
    });

    await shiftPage.submitForm();
    await shiftPage.toast.expectVisible(/Vui lòng nhập tên ca|Vui lòng nhập mã ca/i);
    expect(postCalled).toBe(false);
  });

  test('TC05.1.3 - Tạo mới thất bại do trùng lặp Mã ca (Duplicate Code)', async ({ page, shiftPage }) => {
    await shiftPage.goto();
    await shiftPage.openCreateModal();
    await shiftPage.fillCreateForm({
      name: 'Ca Sáng Mới Trùng Mã',
      code: createdShiftCode || 'HC_DAY',
    });

    const [res] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/work-shifts') && r.request().method() === 'POST'),
      shiftPage.submitForm(),
    ]);

    expect([400, 409]).toContain(res.status());
    await shiftPage.toast.expectVisible(MESSAGES.toast.failed);
  });

  test('TC05.1.4 - Cập nhật thông tin ca làm việc thành công', async ({ page, shiftPage }) => {
    await shiftPage.goto();
    await shiftPage.table.waitFirstRowVisible();

    if (createdShiftName) {
      await shiftPage.table.search('Tìm tên ca...', createdShiftName);
    }

    await shiftPage.openFirstRowEdit();
    await shiftPage.modal.locator('input[type="time"]').nth(0).fill('08:30');
    await shiftPage.modal.locator('input[type="time"]').nth(1).fill('17:30');

    const [res] = await Promise.all([
      page.waitForResponse(
        (r) => /\/api\/v1\/work-shifts\/[^/?]+$/.test(r.url()) && r.request().method() === 'PUT'
      ),
      shiftPage.submitForm(),
    ]);

    expect(res.status()).toBe(200);
    await shiftPage.toast.expectVisible(MESSAGES.toast.updated);
  });

  test('TC05.1.5 - Xóa (Soft Delete) ca làm việc từ modal xác nhận', async ({
    page,
    authApi,
    shiftApi,
    shiftPage,
  }) => {
    const { accessToken } = await authApi.login('hr');
    const delShiftName = `Ca Xoa UI ${uniqueSuffix().slice(-6)}`;
    const createRes = await shiftApi.create(accessToken, {
      name: delShiftName,
      code: uniqueShiftCode('DEL'),
      startTime: '09:00',
      endTime: '18:00',
    });
    expect([200, 201]).toContain(createRes.status());

    await shiftPage.goto();
    await shiftPage.table.search('Tìm tên ca...', delShiftName);
    await expect(shiftPage.table.firstRow()).toContainText(delShiftName);

    await shiftPage.openFirstRowDelete();

    const [delRes] = await Promise.all([
      page.waitForResponse(
        (r) => /\/api\/v1\/work-shifts\/[^/?]+$/.test(r.url()) && r.request().method() === 'DELETE'
      ),
      shiftPage.confirmDialog.confirmDelete(),
    ]);

    expect(delRes.status()).toBe(200);
    await shiftPage.toast.expectVisible(MESSAGES.toast.shiftDeleted);
  });
});
