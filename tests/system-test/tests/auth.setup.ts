import { test as setup } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { loginAs } from '../helpers/auth.helper';

const AUTH_DIR = path.join(__dirname, '../.auth');
const ADMIN_STATE_PATH = path.join(AUTH_DIR, 'admin.json');
const HR_STATE_PATH = path.join(AUTH_DIR, 'hr.json');

setup('Authenticate as Admin', async ({ page }) => {
  if (!fs.existsSync(AUTH_DIR)) {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
  }

  await loginAs(page, 'admin');
  await page.context().storageState({ path: ADMIN_STATE_PATH });
});

setup('Authenticate as HR', async ({ page }) => {
  if (!fs.existsSync(AUTH_DIR)) {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
  }

  await loginAs(page, 'hr');
  await page.context().storageState({ path: HR_STATE_PATH });
});
