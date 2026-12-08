import { Locator, Page, expect } from '@playwright/test';

export class ConfirmDialog {
  readonly modal: Locator;

  constructor(private readonly page: Page) {
    this.modal = page.locator('.modal');
  }

  async confirmDelete() {
    await expect(this.modal).toContainText('Xác nhận xóa');
    await this.modal.getByRole('button', { name: /^Xóa$/ }).click();
  }
}
