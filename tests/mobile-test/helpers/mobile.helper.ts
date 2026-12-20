import { remote, type Browser } from 'webdriverio';
import { buildAndroidCapabilities, MOBILE_CONFIG } from '../config/appium.config';
import {
  clearAppData,
  grantAllAttendancePermissions,
  pressAndroidBack,
  pressCameraKey,
  runAdb,
} from './adb.helper';

export async function createMobileDriver(): Promise<Browser> {
  const driver = await remote({
    hostname: MOBILE_CONFIG.appiumHost,
    port: MOBILE_CONFIG.appiumPort,
    path: '/',
    logLevel: 'warn',
    connectionRetryTimeout: 45000,
    connectionRetryCount: 1,
    capabilities: buildAndroidCapabilities(),
  });
  await driver
    .updateSettings({
      waitForIdleTimeout: 0,
      waitForSelectorTimeout: 0,
      actionAcknowledgmentTimeout: 500,
      scrollAcknowledgmentTimeout: 200,
    })
    .catch(() => {});
  return driver;
}

/**
 * Gán trực tiếp giá trị vào EditText bằng `mobile: replaceElementValue`
 * (tránh gọi `/clear` của WebdriverIO vốn dễ treo/crash UiAutomator2 trên máy OPPO/Realme Android 13).
 */
export async function setInputText(driver: Browser, el: any, text: string) {
  await el.waitForDisplayed({ timeout: 10000 });
  const elementId = await el.elementId;
  try {
    await driver.execute('mobile: replaceElementValue', { elementId, text });
  } catch {
    if (text) {
      await el.addValue(text);
    }
  }
}

function escapeUiSelector(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function byText(driver: Browser, text: string) {
  return driver.$(`android=new UiSelector().text("${escapeUiSelector(text)}")`);
}

export function byTextContains(driver: Browser, text: string) {
  return driver.$(`android=new UiSelector().textContains("${escapeUiSelector(text)}")`);
}

export function byTextMatches(driver: Browser, regex: string) {
  return driver.$(`android=new UiSelector().textMatches("${escapeUiSelector(regex)}")`);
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
  const fallback = await byTextMatches(driver, '^(Tiếp tục|TIẾP TỤC)$');
  await fallback.waitForDisplayed({ timeout: 5000 });
  await fallback.click();
}

export async function clickAlertCancel(driver: Browser, timeout = 10000) {
  const btn = await driver.$('id=android:id/button2');
  if (await btn.waitForDisplayed({ timeout }).catch(() => false)) {
    await btn.click();
    return;
  }
  const fallback = await byTextMatches(driver, '^(Hủy|HỦY)$');
  await fallback.waitForDisplayed({ timeout: 5000 });
  await fallback.click();
}

export async function waitForAlertResult(driver: Browser, timeout = 25000) {
  const titleEl = await byTextMatches(driver, '^(Thành công|Lỗi)$');
  await titleEl.waitForDisplayed({ timeout });
  const title = await titleEl.getText().catch(() => '');
  const message = await (await driver.$('id=android:id/message')).getText().catch(() => '');
  return { title, message };
}

export async function dismissAlertIfPresent(driver: Browser) {
  for (let round = 0; round < 3; round++) {
    // Ưu tiên kiểm tra AlertDialog gốc của Android qua resource-id (nhanh ~5ms, tránh quét regex toàn cây UI)
    const btn1 = await driver.$('id=android:id/button1');
    if (await btn1.isDisplayed().catch(() => false)) {
      const txt = (await btn1.getText().catch(() => '')).trim().toLowerCase();
      if (!txt || ['ok', 'đóng', 'sau', 'hủy', 'không phải bây giờ', 'not now'].includes(txt)) {
        await btn1.click().catch(() => {});
        await driver.pause(400);
        continue;
      }
    }
    const btn2 = await driver.$('id=android:id/button2');
    if (await btn2.isDisplayed().catch(() => false)) {
      await btn2.click().catch(() => {});
      await driver.pause(400);
      continue;
    }
    // Fallback cho hộp thoại lưu mật khẩu Google/OEM
    const notNow = await driver.$('id=android:id/autofill_save_no');
    if (await notNow.isDisplayed().catch(() => false)) {
      await notNow.click().catch(() => {});
      await driver.pause(400);
      continue;
    }
    break;
  }
}

export async function logoutViaUI(driver: Browser) {
  await dismissAlertIfPresent(driver);

  // Đợi app qua splash nếu mới khởi động
  await byTextMatches(driver, '^(Đăng nhập HRM|Chấm công|Cá nhân)$')
    .waitForDisplayed({ timeout: 10000 })
    .catch(() => {});

  if (await (await byText(driver, 'Đăng nhập HRM')).isDisplayed().catch(() => false)) {
    return;
  }

  // Nếu đang ở màn hình con (FaceRegistration, Camera, ForgotPassword...) thì Back về MainTabs hoặc Login
  for (let backTry = 0; backTry < 4; backTry++) {
    const onLogin = await (await byText(driver, 'Đăng nhập HRM')).isDisplayed().catch(() => false);
    if (onLogin) return;
    const hasProfileTab = await (await byText(driver, 'Cá nhân')).isDisplayed().catch(() => false);
    if (hasProfileTab) break;
    pressAndroidBack();
    await driver.pause(800);
    await dismissAlertIfPresent(driver);
  }

  if (await (await byText(driver, 'Đăng nhập HRM')).isDisplayed().catch(() => false)) {
    return;
  }

  // Mở tab Cá nhân
  const profileTab = await byText(driver, 'Cá nhân');
  if (await profileTab.isDisplayed().catch(() => false)) {
    await profileTab.click();
    await driver.pause(800);
  }

  // Đợi màn hình Profile tải xong (không còn "Đang tải thông tin...")
  await byTextMatches(driver, '^(Thông tin công việc|Đăng xuất|Thử lại)$')
    .waitForDisplayed({ timeout: 12000 })
    .catch(() => {});

  const retryBtn = await byText(driver, 'Thử lại');
  if (await retryBtn.isDisplayed().catch(() => false)) {
    await retryBtn.click();
    await byTextMatches(driver, '^(Thông tin công việc|Đăng xuất)$')
      .waitForDisplayed({ timeout: 10000 })
      .catch(() => {});
  }

  // Cuộn xuống nút Đăng xuất bằng ADB swipe (tránh UiScrollable treo 30s trên Android 13)
  if (!(await (await byText(driver, 'Đăng xuất')).isDisplayed().catch(() => false))) {
    const { width, height } = await driver.getWindowRect();
    const cx = Math.floor(width / 2);
    const startY = Math.floor(height * 0.75);
    const endY = Math.floor(height * 0.2);
    for (let i = 0; i < 4; i++) {
      runAdb(['shell', 'input', 'swipe', String(cx), String(startY), String(cx), String(endY), '300']);
      await driver.pause(500);
      if (await (await byText(driver, 'Đăng xuất')).isDisplayed().catch(() => false)) {
        break;
      }
    }
  }

  const logoutBtn = await byText(driver, 'Đăng xuất');
  await logoutBtn.waitForDisplayed({ timeout: 10000 });
  await logoutBtn.click();
  await driver.pause(800);

  // Bấm nút xác nhận trên AlertDialog (button1 hoặc button chứa "Đăng xuất")
  const textBtn = await driver.$(
    'android=new UiSelector().className("android.widget.Button").textMatches("^(Đăng xuất|ĐĂNG XUẤT)$")'
  );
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
  await byTextMatches(driver, '^(Đăng nhập HRM|Chấm công)$').waitForDisplayed({ timeout: 20000 });
  const isOnLogin = await (await byText(driver, 'Đăng nhập HRM')).isDisplayed().catch(() => false);
  if (!isOnLogin) return;

  const emailInput = await driver.$('android=new UiSelector().className("android.widget.EditText").instance(0)');
  await setInputText(driver, emailInput, email);
  await driver.pause(300);

  const passInput = await driver.$('android=new UiSelector().className("android.widget.EditText").instance(1)');
  await setInputText(driver, passInput, password);

  const loginBtn = await byText(driver, 'Đăng nhập');
  if (!(await loginBtn.isDisplayed().catch(() => false))) {
    await driver.hideKeyboard().catch(() => {});
  }
  await loginBtn.click();

  // Đóng popup "Lưu mật khẩu..." / "Đăng nhập thành công" (chờ tối đa 10 giây cho đến khi thấy tab Chấm công)
  for (let i = 0; i < 10; i++) {
    await driver.pause(1000);
    await dismissAlertIfPresent(driver);
    if (await (await byText(driver, 'Chấm công')).isDisplayed().catch(() => false)) {
      break;
    }
  }

  // Chờ vào màn hình chính (tab Chấm công xuất hiện)
  await waitVisible(driver, 'Chấm công', 20000);
}

/**
 * Xóa sạch phiên đăng nhập cũ (ưu tiên `pm clear` qua ADB cho nhanh & sạch 100%, fallback về logoutViaUI),
 * cấp lại quyền chấm công (nếu cần), mở lại app và đăng nhập đúng tài khoản yêu cầu.
 */
export async function switchAccount(
  driver: Browser,
  email: string,
  password: string,
  grantPermissions = true
) {
  let clearedViaAdb = false;
  try {
    await driver.terminateApp(MOBILE_CONFIG.appPackage).catch(() => {});
    await driver.pause(500);
    runAdb(['shell', 'pm', 'clear', MOBILE_CONFIG.appPackage]);
    clearedViaAdb = true;
  } catch {
    clearedViaAdb = false;
  }

  if (clearedViaAdb) {
    if (grantPermissions) {
      grantAllAttendancePermissions();
    }
    await driver.activateApp(MOBILE_CONFIG.appPackage);
    await driver.pause(2500);
    await loginAsEmployee(driver, email, password, false);
  } else {
    await loginAsEmployee(driver, email, password, true);
  }
}

export async function openAttendanceScreen(driver: Browser) {
  const tab = await byText(driver, 'Chấm công');
  if (await tab.isDisplayed().catch(() => false)) {
    await tab.click();
  }
  await waitVisible(driver, 'Hôm nay', 15000);
}

let lastMockCoords: { latitude: number; longitude: number } | null = null;

function broadcastMockLocation(latitude: number, longitude: number) {
  try {
    runAdb([
      'shell',
      'am',
      'start-foreground-service',
      '--user',
      '0',
      '-n',
      'io.appium.settings/.LocationService',
      '--es',
      'longitude',
      String(longitude),
      '--es',
      'latitude',
      String(latitude),
      '--es',
      'altitude',
      '10',
    ]);
  } catch {
    // ignore
  }
}

export async function setDeviceMockLocation(driver: Browser, latitude: number, longitude: number) {
  lastMockCoords = { latitude, longitude };
  broadcastMockLocation(latitude, longitude);
  await driver.pause(1500);
}

export async function pullToRefresh(driver: Browser) {
  const { width, height } = await driver.getWindowRect();
  const x = Math.floor(width / 2);
  const startY = Math.floor(height * 0.28);
  const endY = Math.floor(height * 0.72);
  runAdb(['shell', 'input', 'swipe', String(x), String(startY), String(x), String(endY), '400']);
}

function isPermissionPackage(pkg: string): boolean {
  return /permissioncontroller|packageinstaller/i.test(pkg);
}

function isCameraPackage(pkg: string): boolean {
  return Boolean(pkg) && pkg !== MOBILE_CONFIG.appPackage && !isPermissionPackage(pkg);
}

export async function handleSystemPermissionDialog(driver: Browser, action: 'allow' | 'deny', timeoutMs = 1500) {
  // Chỉ tìm nút trên hộp thoại quyền hệ thống — TUYỆT ĐỐI không gọi findElement khi đang ở màn Camera (gây treo 30s)
  const pkg = await driver.getCurrentPackage().catch(() => '');
  if (!isPermissionPackage(pkg)) {
    return false;
  }

  const allowIds = [
    'com.android.permissioncontroller:id/permission_allow_foreground_only_button',
    'com.android.permissioncontroller:id/permission_allow_one_time_button',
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
    if (await btn.waitForDisplayed({ timeout: timeoutMs }).catch(() => false)) {
      await btn.click();
      return true;
    }
  }

  // Fallback theo nhãn tiếng Việt/Anh
  const labels =
    action === 'allow'
      ? ['Trong khi dùng ứng dụng', 'Chỉ lần này', 'Cho phép', 'While using the app', 'Only this time', 'Allow']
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
 * Chờ hộp thoại xin quyền hệ thống (nếu có) và tự động nhấn Cho phép.
 * Dừng ngay lập tức khi app Camera đã mở (tránh gọi findElement trên live viewfinder gây timeout 30s).
 */
export async function acceptPendingPermissionDialogs(driver: Browser, maxWaitMs = 8000) {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    const pkg = await driver.getCurrentPackage().catch(() => '');
    if (isCameraPackage(pkg)) {
      return;
    }
    if (isPermissionPackage(pkg)) {
      await handleSystemPermissionDialog(driver, 'allow', 1500);
      await driver.pause(500);
      continue;
    }
    await driver.pause(400);
  }
}

/**
 * Chụp ảnh bằng ứng dụng Camera hệ thống Android sau khi Expo ImagePicker mở Camera.
 * Dùng phím Camera ADB (keyevent 27) để không bị UiAutomator2 treo 30s trên live viewfinder OPPO/Realme.
 */
export async function capturePhotoWithSystemCamera(driver: Browser) {
  // 1. Chấp nhận mọi hộp thoại xin quyền Camera / Vị trí cho đến khi Camera mở
  await acceptPendingPermissionDialogs(driver, 10000);

  // Chờ thêm 2.5s để người dùng căn khung hình và Camera lấy nét rõ khuôn mặt
  await driver.pause(2500);

  // 2. Nhấn phím chụp ảnh qua ADB (không gọi findElement trên viewfinder đang chạy 60fps!)
  pressCameraKey();
  await driver.pause(3000);

  // 3. Xác nhận ảnh trên màn xem lại (nếu Camera vẫn đang mở)
  let pkg = await driver.getCurrentPackage().catch(() => '');
  if (pkg !== MOBILE_CONFIG.appPackage) {
    const doneBtn = await driver.$('id=com.oplus.camera:id/done_button');
    if (await doneBtn.waitForDisplayed({ timeout: 4000 }).catch(() => false)) {
      await doneBtn.click().catch(() => {});
    } else {
      try {
        const wmOut = runAdb(['shell', 'wm', 'size']);
        const match = wmOut.match(/(\d+)x(\d+)/);
        const width = match ? Number(match[1]) : 1080;
        const height = match ? Number(match[2]) : 2400;
        runAdb(['shell', 'input', 'tap', String(Math.floor(width * 0.78)), String(Math.floor(height * 0.87))]);
      } catch {
        // ignore
      }
    }
  }

  // 4. Chờ tối đa 8s cho đến khi app chính (com.scrolla.fe) quay về foreground trước khi gọi findElement
  const returnDeadline = Date.now() + 8000;
  while (Date.now() < returnDeadline) {
    pkg = await driver.getCurrentPackage().catch(() => '');
    if (pkg === MOBILE_CONFIG.appPackage) {
      await driver.pause(500);
      return;
    }
    await driver.pause(400);
  }
}
