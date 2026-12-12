/**
 * Trang hiển thị ngày bằng `toLocaleDateString('vi-VN')` (VD "1/12/2026" hoặc "01/12/2026"
 * tuỳ phiên bản ICU) nên so khớp bằng regex thay vì chuỗi cố định.
 * @param iso dạng yyyy-mm-dd
 */
export function viDate(iso: string): RegExp {
  const [y, m, d] = iso.split('-').map(Number);
  return new RegExp(`(^|\\D)0?${d}/0?${m}/${y}($|\\D)`);
}

export type LeaveRequest = {
  id: string;
  employeeName: string;
  type: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
};

export type LeaveRequestStats = {
  total: number;
  active: number;
  inactive: number;
  deleted: number;
};

export const MOCK_LEAVES: LeaveRequest[] = [
  {
    id: 'lr-1',
    employeeName: 'Nguyễn Thị Mai',
    type: 'Nghỉ phép năm',
    startDate: '2026-12-10',
    endDate: '2026-12-12',
    reason: 'Việc gia đình',
    status: 'PENDING',
  },
  {
    id: 'lr-2',
    employeeName: 'Trần Văn Nam',
    type: 'Nghỉ ốm',
    startDate: '2026-11-03',
    endDate: '2026-11-04',
    reason: 'Khám bệnh định kỳ',
    status: 'APPROVED',
  },
  {
    id: 'lr-3',
    employeeName: 'Lê Hoàng Long',
    type: 'Nghỉ không lương',
    startDate: '2026-11-20',
    endDate: '2026-11-25',
    reason: 'Du lịch cá nhân',
    status: 'REJECTED',
  },
  {
    id: 'lr-4',
    employeeName: 'Phạm Quốc Bảo',
    type: 'Nghỉ phép năm',
    startDate: '2026-12-15',
    endDate: '2026-12-16',
    reason: 'Con ốm cần chăm sóc',
    status: 'PENDING',
  },
];

export const DEFAULT_STATS: LeaveRequestStats = { total: 20, active: 5, inactive: 14, deleted: 1 };

/** Trạng thái giả lập của "server" cho 1 test (có thể bị thay đổi bởi duyệt/từ chối). */
export type LeaveState = {
  rows: LeaveRequest[];
  stats: LeaveRequestStats | null;
  /** Ghi đè tổng số bản ghi trả về ở `pagination` (mặc định = số dòng của rows). */
  totalItems?: number;
};
