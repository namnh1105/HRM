import { Locator, Page, expect } from '@playwright/test';

export class DataTable {
  readonly table: Locator;
  readonly rows: Locator;
  readonly headers: Locator;

  constructor(private readonly page: Page) {
    this.table = page.locator('table');
    this.rows = page.locator('table tbody tr');
    this.headers = page.locator('table thead th');
  }

  async waitLoaded() {
    await expect(this.table).toBeVisible();
    await expect(this.page.locator('table tbody .skeleton')).toHaveCount(0, { timeout: 15_000 });
  }

  async waitVisible() {
    await this.waitLoaded();
  }

  async waitFirstRowVisible() {
    await this.waitLoaded();
    await expect(this.rows.first()).toBeVisible();
  }

  firstRow(): Locator {
    return this.rows.first();
  }

  async clickFilterPill(label: string, exact = false) {
    await this.page.getByRole('button', { name: label, exact }).click();
  }

  async search(placeholder: string, keyword: string) {
    const input = this.page.getByPlaceholder(placeholder);
    await input.fill(keyword);
    return input;
  }
}
