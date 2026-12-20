import { formatMonthPicker } from '../utils/date-helper';

export const PAYROLL_DATA = {
  month: Number(process.env.PAYROLL_MONTH || 10),
  year: Number(process.env.PAYROLL_YEAR || 2026),
  get monthPicker(): string {
    return formatMonthPicker(this.year, this.month);
  },
};
