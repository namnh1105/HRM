import { Page, expect } from '@playwright/test';
import { ROUTES, STORAGE_KEYS, UserRole } from '../constants/roles';
import { TEST_ACCOUNTS } from '../data/auth.data';

export class LoginPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto(ROUTES.login);
  }

  async fillCredentials(email: string, password: string) {
    await this.page.fill('#login-email', email);
    await this.page.fill('#login-password', password);
  }

  async submit() {
    await this.page.click('#login-submit');
  }

  async submitAndWaitLoginResponse() {
    const [res] = await Promise.all([
      this.page.waitForResponse(
        (r) => r.url().includes('/api/v1/auth/login') && r.request().method() === 'POST'
      ),
      this.submit(),
    ]);
    return res;
  }

  async loginAs(role: Extract<UserRole, 'admin' | 'hr'>) {
    const { email, password } = TEST_ACCOUNTS[role];
    await this.goto();
    await this.fillCredentials(email, password);
    const res = await this.submitAndWaitLoginResponse();
    expect(res.status()).toBe(200);
    await expect(this.page).toHaveURL(
      role === 'admin' ? /\/admin\/dashboard/ : /\/hr\/dashboard/
    );
    return res;
  }

  async getTokens() {
    return this.page.evaluate((keys) => ({
      accessToken: localStorage.getItem(keys.accessToken),
      refreshToken: localStorage.getItem(keys.refreshToken),
      user: localStorage.getItem(keys.user),
    }), STORAGE_KEYS);
  }

  async setTokens(accessToken: string, refreshToken?: string) {
    await this.page.evaluate(
      ({ keys, access, refresh }) => {
        localStorage.setItem(keys.accessToken, access);
        if (refresh !== undefined) localStorage.setItem(keys.refreshToken, refresh);
      },
      { keys: STORAGE_KEYS, access: accessToken, refresh: refreshToken }
    );
  }

  async isEmailInvalid(): Promise<boolean> {
    return this.page
      .locator('#login-email')
      .evaluate((el: HTMLInputElement) => !el.checkValidity());
  }

  errorBanner() {
    return this.page.locator('.text-red-600');
  }
}
