import { test as setup } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { loginAs } from '../helpers/auth.helper';

const adminFile = path.join(__dirname, '../.auth/admin.json');
const hrFile = path.join(__dirname, '../.auth/hr.json');

interface StorageState {
  origins?: Array<{
    origin: string;
    localStorage?: Array<{ name: string; value: string }>;
  }>;
}

/**
 * Kiểm tra JWT `ws_access_token` trong file storageState còn hạn sử dụng hay không.
 * Nếu thiếu file, lỗi JSON, thiếu token/user_info, hoặc sắp hết hạn (trong vòng bufferSeconds) -> trả về false để login lại.
 */
function isTokenValid(filePath: string, bufferSeconds = 300): boolean {
  if (!fs.existsSync(filePath)) return false;

  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const state: StorageState = JSON.parse(raw);

    const allItems = (state.origins ?? []).flatMap((o) => o.localStorage ?? []);
    const accessToken = allItems.find((item) => item.name === 'ws_access_token')?.value;
    const userInfo = allItems.find((item) => item.name === 'ws_user_info')?.value;

    if (!accessToken || !userInfo) return false;

    const parts = accessToken.split('.');
    if (parts.length !== 3) return false;

    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
    const payload = JSON.parse(payloadJson) as { exp?: unknown };

    if (typeof payload.exp !== 'number') return false;

    return payload.exp * 1000 > Date.now() + bufferSeconds * 1000;
  } catch {
    return false;
  }
}

setup('Đăng nhập Admin 1 lần để lưu session', async ({ page }) => {
  // Dùng lại session nếu JWT access token còn hạn (> 5 phút) để tránh bị backend rate-limit
  if (isTokenValid(adminFile)) {
    return;
  }

  await loginAs(page, 'admin');
  await page.context().storageState({ path: adminFile });
});

setup('Đăng nhập HR 1 lần để lưu session', async ({ page }) => {
  if (isTokenValid(hrFile)) {
    return;
  }

  await loginAs(page, 'hr');
  await page.context().storageState({ path: hrFile });
});
