import { remote, type Browser } from 'webdriverio';
import { buildAndroidCapabilities, MOBILE_CONFIG } from '../config/appium.config';
import { clearAppData, pressCameraKey } from './adb.helper';

export async function createMobileDriver(): Promise<Browser> {
  return remote({
    hostname: MOBILE_CONFIG.appiumHost,
    port: MOBILE_CONFIG.appiumPort,
    path: '/',
    logLevel: 'warn',
    capabilities: buildAndroidCapabilities(),
  });
}

export function byText(driver: Browser, text: string) {
  return driver.$(`//*[@text="${text}"]`);
}

export function byTextContains(driver: Browser, text: string) {
  return driver.$(`//*[contains(@text, "${text}")]`);
}

export async function waitVisible(driver: Browser, text: string, timeout = 15000) {
  const el = await byText(driver, text);
  await el.waitForDisplayed({ timeout });
  return el;
}

export async function waitVisibleContains(driver: Browser, text: string, timeout = 15000) {
  const el = await byTextContains(driver, text);
  await el.waitForDisplayed({ timeout });
  return el;
}

export async function clickAlertConfirm(driver: Browser, timeout = 10000) {
  const btn = await driver.$('id=android:id/button1');
  if (await btn.waitForDisplayed({ timeout }).catch(() => false)) {
    await btn.click();
    return;
  }
  const fallback = await driver.$('//*[@text="Tiếp tục" or @text="TIẾP TỤC"]');
  await fallback.waitForDisplayed({ timeout: 5000 });
  await fallback.click();
}

export async function clickAlertCancel(driver: Browser, timeout = 10000) {
  const btn = await driver.$('id=android:id/button2');
  if (await btn.waitForDisplayed({ timeout }).catch(() => false)) {
    await btn.click();
    return;
  }
  const fallback = await driver.$('//*[@text="Hủy" or @text="HỦY"]');
  await fallback.waitForDisplayed({ timeout: 5000 });
  await fallback.click();
}

export async function waitForAlertResult(driver: Browser, timeout = 25000) {
  const titleEl = await driver.$('//*[@text="Thành công" or @text="Lỗi"]');
  await titleEl.waitForDisplayed({ timeout });
  const title = await titleEl.getText().catch(() => '');
  const message = await (await driver.$('id=android:id/message')).getText().catch(() => '');
  return { title, message };
}

export async function dismissAlertIfPresent(driver: Browser) {
  for (let round = 0; round < 3; round++) {
    let clicked = false;
    for (const label of ['Sau', 'Không phải bây giờ', 'Not now', 'OK', 'Đóng', 'Hủy', 'HỦY']) {
      const btn = await byText(driver, label);
      if (await btn.isDisplayed().catch(() => false)) {
        await btn.click();
        await driver.pause(600);
        clicked = true;
        break;
      }
    }
    if (!clicked) break;
  }
}

export async function logoutViaUI(driver: Browser) {
  await dismissAlertIfPresent(driver);
  const onLogin = await (await byText(driver, 'Đăng nhập HRM')).isDisplayed().catch(() => false);
  if (onLogin) return;

  const profileTab = await byText(driver, 'Cá nhân');
  if (await profileTab.isDisplayed().catch(() => false)) {
    await profileTab.click();
    await driver.pause(1000);
  }

  // Cuộn xuống tối đa 3 lần cho đến khi thấy nút Đăng xuất nằm cao hơn thanh BottomNavbar
  const { width, height } = await driver.getWindowRect();
  for (let i = 0; i < 3; i++) {
    await driver.performActions([
      {
        type: 'pointer',
        id: 'finger1',
        parameters: { pointerType: 'touch' },
        actions: [
          { type: 'pointerMove', duration: 0, x: Math.floor(width / 2), y: Math.floor(height * 0.72) },
          { type: 'pointerDown', button: 0 },
          { type: 'pointerMove', duration: 350, x: Math.floor(width / 2), y: Math.floor(height * 0.22) },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ]);
    await driver.releaseActions();
    await driver.pause(400);
    if (await (await byText(driver, 'Đăng xuất')).isDisplayed().catch(() => false)) {
      break;
    }
  }

  const logoutBtn = await byText(driver, 'Đăng xuất');
  await logoutBtn.waitForDisplayed({ timeout: 10000 });
  await logoutBtn.click();
  await driver.pause(1000);

  // Bấm nút xác nhận trên AlertDialog (button1 hoặc button chứa "Đăng xuất")
  const textBtn = await driver.$('//android.widget.Button[@text="Đăng xuất" or @text="ĐĂNG XUẤT"]');
  if (await textBtn.isDisplayed().catch(() => false)) {
    await textBtn.click();
  } else {
    const btn1 = await driver.$('id=android:id/button1');
    if (await btn1.isDisplayed().catch(() => false)) {
      await btn1.click();
    }
  }
  await waitVisible(driver, 'Đăng nhập HRM', 15000);
}

export async function loginAsEmployee(
  driver: Browser,
  email = MOBILE_CONFIG.accounts.employee.email,
  password = MOBILE_CONFIG.accounts.employee.password,
  forceRelogin = false
) {
  // Đóng alert cũ nếu đang che màn hình (ví dụ "Đăng nhập thất bại")
  await dismissAlertIfPresent(driver);

  if (forceRelogin) {
    await logoutViaUI(driver);
  }

  // Chờ qua màn hình splash: đợi "Đăng nhập HRM" hoặc "Chấm công" xuất hiện
  await driver.$('//*[@text="Đăng nhập HRM" or @text="Chấm công"]').waitForDisplayed({ timeout: 20000 });
  const isOnLogin = await (await byText(driver, 'Đăng nhập HRM')).isDisplayed().catch(() => false);
  if (!isOnLogin) return;

  const emailInput = await driver.$('(//android.widget.EditText)[1]');
  const passInput = await driver.$('(//android.widget.EditText)[2]');

  await emailInput.waitForDisplayed({ timeout: 10000 });
  await emailInput.clearValue().catch(() => {});
  await emailInput.setValue(email);
  await passInput.clearValue().catch(() => {});
  await passInput.setValue(password);

  const loginBtn = await byText(driver, 'Đăng nhập');
  await loginBtn.click();

  // Đóng popup "Lưu mật khẩu..." / "Đăng nhập thành công" (chờ tối đa 8 giây cho đến khi thấy tab Chấm công)
  for (let i = 0; i < 8; i++) {
    await driver.pause(1000);
    await dismissAlertIfPresent(driver);
    if (await (await byText(driver, 'Chấm công')).isDisplayed().catch(() => false)) {
      break;
    }
  }

  // Chờ vào màn hình chính (tab Chấm công xuất hiện)
  await waitVisible(driver, 'Chấm công', 20000);
}

export async function openAttendanceScreen(driver: Browser) {
  const tab = await byText(driver, 'Chấm công');
  if (await tab.isDisplayed().catch(() => false)) {
    await tab.click();
  }
  await waitVisible(driver, 'Hôm nay', 15000);
}

export async function pullToRefresh(driver: Browser) {
  const { width, height } = await driver.getWindowRect();
  const x = Math.floor(width / 2);
  const startY = Math.floor(height * 0.25);
  const endY = Math.floor(height * 0.72);

  await driver.performActions([
    {
      type: 'pointer',
      id: 'finger1',
      parameters: { pointerType: 'touch' },
      actions: [
        { type: 'pointerMove', duration: 0, x, y: startY },
        { type: 'pointerDown', button: 0 },
        { type: 'pause', duration: 150 },
        { type: 'pointerMove', duration: 500, x, y: endY },
        { type: 'pointerUp', button: 0 },
      ],
    },
  ]);
  await driver.releaseActions();
}

export async function handleSystemPermissionDialog(driver: Browser, action: 'allow' | 'deny') {
  const allowIds = [
    'com.android.permissioncontroller:id/permission_allow_foreground_only_button',
    'com.android.permissioncontroller:id/permission_allow_button',
    'com.android.packageinstaller:id/permission_allow_button',
  ];
  const denyIds = [
    'com.android.permissioncontroller:id/permission_deny_button',
    'com.android.permissioncontroller:id/permission_deny_and_dont_ask_again_button',
    'com.android.packageinstaller:id/permission_deny_button',
  ];

  const targetIds = action === 'allow' ? allowIds : denyIds;
  for (const id of targetIds) {
    const btn = await driver.$(`id=${id}`);
    if (await btn.waitForDisplayed({ timeout: 3000 }).catch(() => false)) {
      await btn.click();
      return true;
    }
  }

  // Fallback theo nhãn tiếng Việt/Anh
  const labels =
    action === 'allow'
      ? ['Trong khi dùng ứng dụng', 'Cho phép', 'While using the app', 'Allow']
      : ['Không cho phép', 'Từ chối', "Don't allow", 'Deny'];

  for (const label of labels) {
    const btn = await byTextContains(driver, label);
    if (await btn.isDisplayed().catch(() => false)) {
      await btn.click();
      return true;
    }
  }
  return false;
}

/**
 * Chụp ảnh bằng ứng dụng Camera hệ thống Android sau khi Expo ImagePicker mở Camera.
 */
export async function capturePhotoWithSystemCamera(driver: Browser) {
  await driver.pause(2000);

  // Thử nhấn nút chụp phổ biến trên các dòng máy Android (Realme/OPPO, AOSP, Pixel, Samsung, Xiaomi)
  const shutterSelectors = [
    'id=com.oplus.camera:id/shutter_button',
    'id=com.oppo.camera:id/shutter_button',
    'id=com.android.camera2:id/shutter_button',
    'id=com.google.android.GoogleCamera:id/shutter_button',
    'id=com.sec.android.app.camera:id/normal_center_button',
    'id=com.android.camera:id/v9_shutter_button_internal',
    '~Chụp ảnh',
    '~Chụp',
    '~Take photo',
    '~Shutter',
  ];

  let clickedShutter = false;
  for (const sel of shutterSelectors) {
    const el = await driver.$(sel);
    if (await el.isDisplayed().catch(() => false)) {
      await el.click();
      clickedShutter = true;
      break;
    }
  }

  if (!clickedShutter) {
    pressCameraKey();
  }

  await driver.pause(2000);

  // Nhấn nút xác nhận ảnh (OK / ✓ / Xong) nếu ứng dụng Camera yêu cầu confirm
  const confirmSelectors = [
    'id=com.oplus.camera:id/done_button',
    'id=com.oppo.camera:id/done_button',
    'id=com.android.camera2:id/done_button',
    'id=com.google.android.GoogleCamera:id/shutter_button',
    'id=com.sec.android.app.camera:id/okay',
    'id=com.android.camera:id/inten_done_apply',
    '//*[@text="OK" or @text="Xong"]',
    '~Xong',
    '~Done',
  ];

  for (const sel of confirmSelectors) {
    const el = await driver.$(sel);
    if (await el.isDisplayed().catch(() => false)) {
      await el.click();
      break;
    }
  }
}
