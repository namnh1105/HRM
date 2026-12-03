export type WorkShift = {
  id: string;
  name: string;
  code: string;
  startTime: string;
  endTime: string;
  breakDuration?: number;
  description?: string;
  isActive?: boolean;
  isNightShift?: boolean;
  createdAt?: string;
};

export type WorkShiftStats = {
  total: number;
  active: number;
  inactive: number;
  deleted: number;
};

export const MOCK_SHIFTS: WorkShift[] = [
  {
    id: 'ws-1',
    name: 'Ca hành chính',
    code: 'SHIFT_OFFICE',
    startTime: '08:00',
    endTime: '17:00',
    breakDuration: 1.0,
    description: 'Ca làm việc tiêu chuẩn',
    isActive: true,
    isNightShift: false,
    createdAt: '2026-10-01T08:00:00Z',
  },
  {
    id: 'ws-2',
    name: 'Ca sáng',
    code: 'SHIFT_MORNING',
    startTime: '06:00',
    endTime: '14:00',
    breakDuration: 0.5,
    description: 'Ca sáng nhà hàng',
    isActive: true,
    isNightShift: false,
    createdAt: '2026-10-02T08:00:00Z',
  },
  {
    id: 'ws-3',
    name: 'Ca tối dự phòng',
    code: 'SHIFT_EVENING',
    startTime: '14:00',
    endTime: '22:00',
    breakDuration: 0.5,
    description: 'Ca tối tạm ngưng',
    isActive: false,
    isNightShift: false,
    createdAt: '2026-10-03T08:00:00Z',
  },
];

export const DEFAULT_STATS: WorkShiftStats = { total: 6, active: 4, inactive: 1, deleted: 1 };
