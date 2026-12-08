import { test as setup } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { LoginPage } from '../src/pages/LoginPage';

const authDir = path.join(__dirname, '../.auth');
const adminFile = path.join(authDir, 'admin.json');
const hrFile = path.join(authDir, 'hr.json');

function isFreshSession(filePath: string): boolean {
  if (!fs.existsSync(filePath)) return false;
  return Date.now() - fs.statSync(filePath).mtimeMs < 30 * 60 * 1000;
}

setup('Đăng nhập Admin 1 lần để lưu session', async ({ page }) => {
  fs.mkdirSync(authDir, { recursive: true });
  if (isFreshSession(adminFile)) return;

  const loginPage = new LoginPage(page);
  await loginPage.loginAs('admin');
  await page.context().storageState({ path: adminFile });
});

setup('Đăng nhập HR 1 lần để lưu session', async ({ page }) => {
  fs.mkdirSync(authDir, { recursive: true });
  if (isFreshSession(hrFile)) return;

  const loginPage = new LoginPage(page);
  await loginPage.loginAs('hr');
  await page.context().storageState({ path: hrFile });
});
