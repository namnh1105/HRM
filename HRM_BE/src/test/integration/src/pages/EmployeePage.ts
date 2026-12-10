import { Locator, Page, expect } from '@playwright/test';
import { DataTable } from '../components/DataTable';
import { Toast } from '../components/Toast';
import { ROUTES } from '../constants/roles';

export class EmployeePage {
  readonly table: DataTable;
  readonly toast: Toast;
  readonly modal: Locator;

  constructor(private readonly page: Page) {
    this.table = new DataTable(page);
    this.toast = new Toast(page);
    this.modal = page.locator('.modal');
  }

  async goto() {
    await this.page.goto(ROUTES.hrEmployees);
  }

  async openCreateModal() {
    await this.page.getByRole('button', { name: /Thêm nhân viên/i }).click();
    await expect(this.modal).toBeVisible();
  }

  async fillForm(data: { fullName?: string; email?: string; phone?: string; status?: string }) {
    const inputs = this.modal.locator('input.field-input');
    if (data.fullName !== undefined) await inputs.nth(0).fill(data.fullName);
    if (data.email !== undefined) await inputs.nth(1).fill(data.email);
    if (data.phone !== undefined) await inputs.nth(2).fill(data.phone);
    if (data.status !== undefined) await this.modal.locator('select.field-input').selectOption(data.status);
  }

  async submitForm() {
    await this.modal.getByRole('button', { name: /^Lưu$/ }).click();
  }

  async openFirstRowDetail() {
    await this.table.firstRow().locator('button').first().click();
  }

  async openFirstRowEdit() {
    await this.table.firstRow().locator('button').nth(1).click();
    await expect(this.modal).toBeVisible();
  }
}
