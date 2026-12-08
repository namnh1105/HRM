import { Locator, Page, expect } from '@playwright/test';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { Toast } from '../components/Toast';
import { ROUTES } from '../constants/roles';

export class ShiftPage {
  readonly table: DataTable;
  readonly toast: Toast;
  readonly confirmDialog: ConfirmDialog;
  readonly modal: Locator;

  constructor(private readonly page: Page) {
    this.table = new DataTable(page);
    this.toast = new Toast(page);
    this.confirmDialog = new ConfirmDialog(page);
    this.modal = page.locator('.modal');
  }

  async goto() {
    await this.page.goto(ROUTES.hrWorkShifts);
  }

  async openCreateModal() {
    await this.page.getByRole('button', { name: /Thêm ca/i }).click();
    await expect(this.modal).toBeVisible();
  }

  async fillCreateForm(data: {
    name?: string;
    code?: string;
    startTime?: string;
    endTime?: string;
    breakDuration?: string;
  }) {
    const inputs = this.modal.locator('input.field-input');
    if (data.name !== undefined) await inputs.nth(0).fill(data.name);
    if (data.code !== undefined) await inputs.nth(1).fill(data.code);
    if (data.startTime !== undefined) await this.modal.locator('input[type="time"]').nth(0).fill(data.startTime);
    if (data.endTime !== undefined) await this.modal.locator('input[type="time"]').nth(1).fill(data.endTime);
    if (data.breakDuration !== undefined) await this.modal.locator('input[type="number"]').fill(data.breakDuration);
  }

  async openFirstRowEdit() {
    await this.table.firstRow().locator('button').first().click();
    await expect(this.modal).toBeVisible();
  }

  async openFirstRowDelete() {
    await this.table.firstRow().locator('button').nth(1).click();
  }

  async submitForm() {
    await this.modal.getByRole('button', { name: /^Lưu$/ }).click();
  }
}
