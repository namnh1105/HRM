import { Page } from '@playwright/test';
import { DataTable } from '../components/DataTable';
import { ROUTES } from '../constants/roles';

export class AttendancePage {
  readonly table: DataTable;

  constructor(private readonly page: Page) {
    this.table = new DataTable(page);
  }

  async goto() {
    await this.page.goto(ROUTES.hrAttendances);
  }

  storeSelect() {
    return this.page.locator('select.field-input').first();
  }

  monthInput() {
    return this.page.locator('input[type="month"]').first();
  }
}
