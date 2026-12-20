import { Locator, Page, expect } from '@playwright/test';
import { DataTable } from '../components/DataTable';
import { Toast } from '../components/Toast';
import { ROUTES } from '../constants/roles';
import { MultipartFilePayload } from '../utils/file-helper';

export class ContractPage {
  readonly table: DataTable;
  readonly toast: Toast;
  readonly modal: Locator;

  constructor(private readonly page: Page) {
    this.table = new DataTable(page);
    this.toast = new Toast(page);
    this.modal = page.locator('.modal');
  }

  async goto() {
    await this.page.goto(ROUTES.hrContracts);
  }

  async openCreateModal() {
    await this.page.getByRole('button', { name: /Thêm hợp đồng/i }).click();
    await expect(this.modal).toBeVisible();
  }

  async openFirstRowEdit() {
    await this.table.firstRow().locator('button').last().click();
    await expect(this.modal).toBeVisible();
  }

  async fillCreateForm(data: {
    employeeId?: string;
    contractType?: string;
    startDate?: string;
    baseSalary?: string;
    file?: MultipartFilePayload;
  }) {
    if (data.employeeId !== undefined) {
      await this.modal.getByPlaceholder('Nhập UUID nhân viên').fill(data.employeeId);
    }
    if (data.contractType !== undefined) {
      await this.modal.locator('select.field-input').first().selectOption(data.contractType);
    }
    if (data.startDate !== undefined) {
      await this.modal.locator('input[type="date"]').first().fill(data.startDate);
    }
    if (data.baseSalary !== undefined) {
      await this.modal.locator('input[type="number"]').first().fill(data.baseSalary);
    }
    if (data.file !== undefined) {
      await this.modal.locator('input[type="file"]').setInputFiles(data.file);
    }
  }

  async submitForm() {
    await this.modal.getByRole('button', { name: /^Lưu$/ }).click();
  }
}
