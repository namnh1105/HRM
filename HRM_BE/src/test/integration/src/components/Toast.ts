import { Page, expect } from '@playwright/test';

export class Toast {
  constructor(private readonly page: Page) {}

  async expectVisible(text: string | RegExp) {
    await expect(this.page.getByText(text).first()).toBeVisible();
  }
}
