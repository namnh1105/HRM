import { Page, expect } from '@playwright/test';

export class Toast {
  constructor(private readonly page: Page) {}

  async expectVisible(text: string | RegExp) {
    await expect(this.page.getByText(text).first()).toBeVisible();
  }

  async expectErrorVisible() {
    await expect(this.page.locator('.toast.toast-error').first()).toBeVisible();
  }
}
