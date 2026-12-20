import { Page } from '@playwright/test';

export class Sidebar {
  constructor(private readonly page: Page) {}

  async clickLogout() {
    await this.page.click('button.logout-btn');
  }
}
