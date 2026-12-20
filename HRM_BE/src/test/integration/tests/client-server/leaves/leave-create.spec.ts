import { test, expect } from '../../../src/fixtures/test.fixture';
import { futureDate } from '../../../src/utils/date-helper';

test.describe('TC06.1 - Gửi yêu cầu tạo & hủy đơn xin nghỉ phép', () => {
  let createdLeaveId = '';

  test('TC06.1.1 - Tạo mới đơn xin nghỉ phép thành công (Trạng thái PENDING)', async ({
    authApi,
    leaveApi,
  }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await leaveApi.create(accessToken, {
      leaveType: 'ANNUAL_LEAVE',
      startDate: futureDate(10),
      endDate: futureDate(11),
      reason: 'IT Test - Nghỉ việc gia đình',
    });

    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.data?.status).toBe('PENDING');
    expect(body.data?.totalDays).toBe(2);
    createdLeaveId = body.data?.id || '';
  });

  test('TC06.1.2 - Tạo đơn thất bại do ngày kết thúc trước ngày bắt đầu', async ({
    authApi,
    leaveApi,
  }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await leaveApi.create(accessToken, {
      leaveType: 'ANNUAL_LEAVE',
      startDate: futureDate(15),
      endDate: futureDate(10),
      reason: 'IT Test - Sai khoảng ngày',
    });

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.message || '').toMatch(/End date must not be before start date|before/i);
  });

  test('TC06.1.3 - Tạo đơn thất bại do chọn ngày bắt đầu trong quá khứ', async ({
    authApi,
    leaveApi,
  }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await leaveApi.create(accessToken, {
      leaveType: 'ANNUAL_LEAVE',
      startDate: '2020-01-01',
      endDate: '2020-01-02',
      reason: 'IT Test - Ngày quá khứ',
    });

    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.message || '').toMatch(/past|quá khứ/i);
  });

  test('TC06.1.4 - Tạo đơn thất bại do bỏ trống lý do nghỉ (Reason)', async ({
    authApi,
    leaveApi,
  }) => {
    const { accessToken } = await authApi.login('employee');
    const res = await leaveApi.create(accessToken, {
      leaveType: 'ANNUAL_LEAVE',
      startDate: futureDate(12),
      endDate: futureDate(13),
      reason: '',
    });

    expect(res.status()).toBe(400);
  });

  test('TC06.1.5 - Nhân viên tự hủy đơn nghỉ phép của mình khi đang chờ duyệt', async ({
    authApi,
    leaveApi,
  }) => {
    test.skip(!createdLeaveId, 'Chưa tạo được đơn ở TC06.1.1');

    const { accessToken } = await authApi.login('employee');
    const res = await leaveApi.cancel(accessToken, createdLeaveId);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.message || '').toMatch(/cancelled successfully|hủy/i);
  });
});
