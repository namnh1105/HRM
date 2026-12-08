import { Page } from '@playwright/test';
import { DataTable } from '../components/DataTable';
import { Toast } from '../components/Toast';
import { ROUTES } from '../constants/roles';

export class PayrollPage {
  readonly table: DataTable;
  readonly toast: Toast;

  constructor(private readonly page: Page) {
    this.table = new DataTable(page);
    this.toast = new Toast(page);
  }

  async goto() {
    await this.page.goto(ROUTES.hrPayrolls);
  }

  monthInput() {
    return this.page.locator('input[type="month"]');
  }

  async fillPenaltyAndAllowance(latePenaltyPerShift: string, allowance: string) {
    await this.page.getByPlaceholder('Phạt muộn/ca').fill(latePenaltyPerShift);
    await this.page.getByPlaceholder('Phụ cấp').fill(allowance);
  }

  async clickGenerate() {
    await this.page.getByRole('button', { name: 'Tạo bảng lương' }).click();
  }
}
