import { expect } from 'chai';
import type { Browser } from 'webdriverio';
import { MOBILE_CONFIG } from '../config/appium.config';
import {
  forceStopApp,
  grantAllAttendancePermissions,
  offsetCoordinatesMeters,
  pressAndroidBack,
  revokeCameraPermission,
  revokeLocationPermission,
  runAdb,
  setNetworkOffline,
} from '../helpers/adb.helper';
import { assignFreshUser2Shift, clearUser2ShiftsToday } from '../helpers/api.helper';
import {
  acceptPendingPermissionDialogs,
  byText,
  byTextContains,
  capturePhotoWithSystemCamera,
  clickAlertCancel,
  clickAlertConfirm,
  createMobileDriver,
  dismissAlertIfPresent,
  handleSystemPermissionDialog,
  openAttendanceScreen,
  pullToRefresh,
  setDeviceMockLocation,
  switchAccount,
  waitForAlertResult,
  waitVisible,
  waitVisibleContains,
} from '../helpers/mobile.helper';

describe('TC15 - Chức năng chấm công (Mobile App APK)', function () {
  this.timeout(120000);

  let driver: Browser;
  let activeEmail: string | null = null;

  async function prepareEmployeeAccount(
    email = MOBILE_CONFIG.accounts.employee.email,
    password = MOBILE_CONFIG.accounts.employee.password,
    grantPermissions = true
  ) {
    const onMainTabs = await (await byText(driver, 'Chấm công')).isDisplayed().catch(() => false);
    const expectsRegistered = email === MOBILE_CONFIG.accounts.employee.email;
    const seesRegisterBtn = expectsRegistered
      ? await (await byText(driver, 'ĐĂNG KÝ')).isDisplayed().catch(() => false)
      : false;

    if (activeEmail !== email || !onMainTabs || seesRegisterBtn) {
      activeEmail = null;
      await switchAccount(driver, email, password, grantPermissions);
      activeEmail = email;
    }
    await openAttendanceScreen(driver);
    await pullToRefresh(driver);
    await driver.pause(1500);
  }

  before(async () => {
    forceStopApp();
    grantAllAttendancePermissions();
    driver = await createMobileDriver();
  });

  beforeEach(async () => {
    // Tự động phục hồi phiên UiAutomator2 nếu ca trước bị crash instrumentation (dùng lệnh UiAutomator2 thật, không dùng ADB)
    let healthy = false;
    if (driver) {
      try {
        await driver.$('id=android:id/content').isExisting();
        healthy = true;
      } catch {
        healthy = false;
      }
    }
    if (!healthy) {
      if (driver) {
        await driver.deleteSession().catch(() => {});
      }
      try {
        runAdb(['shell', 'am', 'force-stop', 'io.appium.uiautomator2.server']);
        runAdb(['shell', 'am', 'force-stop', 'io.appium.uiautomator2.server.test']);
        runAdb(['forward', '--remove-all']);
      } catch {
        // ignore
      }
      activeEmail = null;
      driver = await createMobileDriver();
    }
  });

  afterEach(async () => {
    const pkg = await driver.getCurrentPackage().catch(() => '');
    if (pkg && pkg !== MOBILE_CONFIG.appPackage) {
      pressAndroidBack();
      await driver.pause(800);
    }
    const afterPkg = await driver.getCurrentPackage().catch(() => '');
    if (afterPkg === MOBILE_CONFIG.appPackage) {
      await dismissAlertIfPresent(driver).catch(() => {});
    }
  });

  after(async () => {
    setNetworkOffline(false);
    grantAllAttendancePermissions();
    if (driver) {
      await driver.deleteSession();
    }
  });

  // ─── TC15.1: Giao diện ───────────────────────────────────────────────────────

  it('TC15.1.1 @auto - Kiểm tra giao diện hiển thị tổng quan của màn hình Chấm công', async () => {
    await prepareEmployeeAccount();

    await waitVisible(driver, 'Chấm công');
    await waitVisible(driver, 'Hôm nay');
    await waitVisible(driver, 'Giờ vào');
    await waitVisible(driver, 'Giờ ra');
    await waitVisible(driver, 'Tổng giờ');

    // Đồng hồ thời gian thực dạng HH:mm:ss (có thể kèm SA/CH tùy locale máy)
    const clockEl = await driver.$('android=new UiSelector().className("android.widget.TextView").textMatches(".*[0-9]{2}:[0-9]{2}:[0-9]{2}.*")');
    expect(await clockEl.isDisplayed()).to.be.true;

    // Nút chính hiển thị 1 trong các trạng thái hợp lệ
    const hasCheckIn = await (await byText(driver, 'CHẤM CÔNG VÀO')).isDisplayed().catch(() => false);
    const hasCheckOut = await (await byText(driver, 'CHẤM CÔNG RA')).isDisplayed().catch(() => false);
    const hasDone = await (await byText(driver, 'ĐÃ HOÀN THÀNH')).isDisplayed().catch(() => false);
    const hasRegister = await (await byText(driver, 'ĐĂNG KÝ')).isDisplayed().catch(() => false);
    expect(hasCheckIn || hasCheckOut || hasDone || hasRegister).to.be.true;

    // Cuộn nhẹ xuống nếu "Lịch sử gần đây" nằm dưới màn hình (khi có thẻ ca sắp tới)
    if (!(await (await byText(driver, 'Lịch sử gần đây')).isDisplayed().catch(() => false))) {
      const { width, height } = await driver.getWindowRect();
      runAdb(['shell', 'input', 'swipe', String(Math.floor(width / 2)), String(Math.floor(height * 0.72)), String(Math.floor(width / 2)), String(Math.floor(height * 0.35)), '300']);
      await driver.pause(500);
    }
    await waitVisible(driver, 'Lịch sử gần đây');
  });

  it('TC15.1.2 @auto - Kiểm tra đồng hồ thời gian thực cập nhật từng giây', async () => {
    await prepareEmployeeAccount();

    const clockEl = await driver.$('android=new UiSelector().className("android.widget.TextView").textMatches(".*[0-9]{2}:[0-9]{2}:[0-9]{2}.*")');
    await clockEl.waitForDisplayed({ timeout: 10000 });
    const timeBefore = await clockEl.getText();

    await driver.pause(5000);

    const timeAfter = await clockEl.getText();
    expect(timeAfter).to.not.equal(timeBefore);
  });

  it('TC15.1.3 @auto - Kéo xuống để làm mới dữ liệu (Pull to Refresh)', async () => {
    await prepareEmployeeAccount();
    await pullToRefresh(driver);
    await driver.pause(2000);

    // Sau khi refresh, màn hình vẫn hiển thị đầy đủ dữ liệu ổn định
    await waitVisible(driver, 'Hôm nay');
    await waitVisible(driver, 'Giờ vào');
  });

  // ─── TC15.2: Chấm công vào / ra ──────────────────────────────────────────────

  it('TC15.2.14 @device - Ngăn chặn check-in trùng 2 lần cho cùng một ca trong ngày', async () => {
    await prepareEmployeeAccount();

    // Khi đang ở trạng thái đã check-in (hoặc đã hoàn thành ca duy nhất), UI không hiển thị nút CHẤM CÔNG VÀO
    const doneEl = await byText(driver, 'ĐÃ HOÀN THÀNH');
    const isDone = await doneEl.isDisplayed().catch(() => false);
    if (isDone) {
      const checkInVisible = await (await byText(driver, 'CHẤM CÔNG VÀO')).isDisplayed().catch(() => false);
      expect(checkInVisible).to.be.false;
    } else {
      await waitVisible(driver, 'CHẤM CÔNG RA');
      const checkInVisible = await (await byText(driver, 'CHẤM CÔNG VÀO')).isDisplayed().catch(() => false);
      expect(checkInVisible).to.be.false;
    }
  });

  it('TC15.2.4 @device - Chấm công ra (Check-out) đúng giờ thành công', async () => {
    grantAllAttendancePermissions();
    await prepareEmployeeAccount();
    await setDeviceMockLocation(driver, MOBILE_CONFIG.storeLocation.lat, MOBILE_CONFIG.storeLocation.lng);

    await (await waitVisible(driver, 'CHẤM CÔNG RA')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC15.2.4 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Thành công');
    expect(message).to.include('Check-out thành công');
    await dismissAlertIfPresent(driver);

    await clearUser2ShiftsToday();
    await pullToRefresh(driver);
    await driver.pause(1500);

    const hasDone = await (await byText(driver, 'ĐÃ HOÀN THÀNH')).isDisplayed().catch(() => false);
    const hasNextShift = await (await byText(driver, 'CHẤM CÔNG VÀO')).isDisplayed().catch(() => false);
    expect(hasDone || hasNextShift).to.be.true;
  });

  it('TC15.2.15 @device - Chấm công nhiều ca liên tiếp trong cùng một ngày', async () => {
    await assignFreshUser2Shift('on_time');
    await prepareEmployeeAccount();

    // Sau khi check-out ca trước, khi còn ca tiếp theo (upcomingShift != null), nút hiển thị lại CHẤM CÔNG VÀO
    await waitVisible(driver, 'CHẤM CÔNG VÀO', 10000);
    const doneVisible = await (await byText(driver, 'ĐÃ HOÀN THÀNH')).isDisplayed().catch(() => false);
    expect(doneVisible).to.be.false;
  });

  it('TC15.2.2 @device - Chấm công vào (Check-in) đúng giờ thành công', async () => {
    grantAllAttendancePermissions();
    await assignFreshUser2Shift('on_time');
    await prepareEmployeeAccount();
    await setDeviceMockLocation(driver, MOBILE_CONFIG.storeLocation.lat, MOBILE_CONFIG.storeLocation.lng);

    await (await waitVisible(driver, 'CHẤM CÔNG VÀO')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC15.2.2 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Thành công');
    expect(message).to.include('Check-in thành công');
    await dismissAlertIfPresent(driver);

    await waitVisible(driver, 'CHẤM CÔNG RA', 10000);
  });

  it('TC15.2.5 @device - Chấm công ra (Check-out) về sớm', async () => {
    grantAllAttendancePermissions();
    await prepareEmployeeAccount();
    await setDeviceMockLocation(driver, MOBILE_CONFIG.storeLocation.lat, MOBILE_CONFIG.storeLocation.lng);

    await (await waitVisible(driver, 'CHẤM CÔNG RA')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC15.2.5 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Thành công');
    await dismissAlertIfPresent(driver);
  });

  it('TC15.2.3 @device - Chấm công vào (Check-in) đi muộn thành công', async () => {
    grantAllAttendancePermissions();
    await assignFreshUser2Shift('late');
    await prepareEmployeeAccount();
    await setDeviceMockLocation(driver, MOBILE_CONFIG.storeLocation.lat, MOBILE_CONFIG.storeLocation.lng);

    await (await waitVisible(driver, 'CHẤM CÔNG VÀO')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC15.2.3 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Thành công');
    await dismissAlertIfPresent(driver);

    await pullToRefresh(driver);
    await driver.pause(1500);
    // Cuộn xuống khối Lịch sử gần đây bằng ADB swipe để thấy badge "Muộn Xp"
    const { width, height } = await driver.getWindowRect();
    runAdb([
      'shell',
      'input',
      'swipe',
      String(Math.floor(width / 2)),
      String(Math.floor(height * 0.78)),
      String(Math.floor(width / 2)),
      String(Math.floor(height * 0.25)),
      '350',
    ]);
    await driver.pause(800);
    await waitVisibleContains(driver, 'Muộn ', 10000);

    // Cuộn ngược lên đầu màn hình cho ca tiếp theo
    runAdb([
      'shell',
      'input',
      'swipe',
      String(Math.floor(width / 2)),
      String(Math.floor(height * 0.28)),
      String(Math.floor(width / 2)),
      String(Math.floor(height * 0.78)),
      '350',
    ]);
    await driver.pause(800);
  });

  it('TC15.2.6 @auto - Hủy thao tác tại hộp thoại xác nhận Chấm công', async () => {
    await prepareEmployeeAccount();

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else if (await checkOutBtn.isDisplayed().catch(() => false)) {
      await checkOutBtn.click();
    } else {
      throw new Error('Không tìm thấy nút CHẤM CÔNG VÀO hoặc CHẤM CÔNG RA');
    }

    await clickAlertCancel(driver);

    await driver.pause(1000);
    const confirmStillVisible = await (await driver.$('id=android:id/button1')).isDisplayed().catch(() => false);
    expect(confirmStillVisible).to.be.false;
  });

  it('TC15.2.7 @auto - Hủy chụp ảnh khi đang mở Camera', async () => {
    grantAllAttendancePermissions();
    await prepareEmployeeAccount();

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else if (await checkOutBtn.isDisplayed().catch(() => false)) {
      await checkOutBtn.click();
    } else {
      throw new Error('Không tìm thấy nút CHẤM CÔNG VÀO hoặc CHẤM CÔNG RA');
    }

    await clickAlertConfirm(driver);
    // Chấp nhận hộp thoại xin quyền Camera/Vị trí nếu máy hỏi trước khi mở Camera
    await acceptPendingPermissionDialogs(driver, 8000);
    await driver.pause(1500);

    // Nhấn nút Back hệ thống để hủy chụp ảnh (photo.canceled = true)
    pressAndroidBack();
    await driver.pause(1500);

    // Quay về màn hình Chấm công mà không hiện hộp thoại Thành công/Lỗi
    await waitVisible(driver, 'Hôm nay', 10000);
    const hasSuccess = await (await byText(driver, 'Thành công')).isDisplayed().catch(() => false);
    expect(hasSuccess).to.be.false;
  });

  it('TC15.2.8 @auto - Chấm công thất bại khi từ chối quyền truy cập Camera', async () => {
    await prepareEmployeeAccount();
    revokeCameraPermission();
    await driver.activateApp(MOBILE_CONFIG.appPackage);
    await driver.pause(1500);
    await openAttendanceScreen(driver);

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else if (await checkOutBtn.isDisplayed().catch(() => false)) {
      await checkOutBtn.click();
    } else {
      throw new Error('Không tìm thấy nút CHẤM CÔNG VÀO hoặc CHẤM CÔNG RA');
    }

    await clickAlertConfirm(driver);
    await driver.pause(1000);
    await handleSystemPermissionDialog(driver, 'deny', 3000);

    await waitVisible(driver, 'Quyền truy cập', 10000);
    const alertMsg = await (await driver.$('id=android:id/message')).getText().catch(() => '');
    console.log('      [TC15.2.8 Alert]:', alertMsg);
    expect(alertMsg).to.include('Cần quyền truy cập camera để chấm công bằng khuôn mặt.');
    await dismissAlertIfPresent(driver);
    grantAllAttendancePermissions();
  });

  it('TC15.2.9 @auto - Chấm công thất bại khi từ chối quyền truy cập Vị trí (GPS)', async () => {
    await prepareEmployeeAccount();
    grantAllAttendancePermissions();
    revokeLocationPermission();
    await driver.activateApp(MOBILE_CONFIG.appPackage);
    await driver.pause(1500);
    await openAttendanceScreen(driver);

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else if (await checkOutBtn.isDisplayed().catch(() => false)) {
      await checkOutBtn.click();
    } else {
      throw new Error('Không tìm thấy nút CHẤM CÔNG VÀO hoặc CHẤM CÔNG RA');
    }

    await clickAlertConfirm(driver);
    await driver.pause(1000);
    // Nếu máy hỏi quyền Camera trước, cho phép Camera rồi mới từ chối Vị trí
    const permPkg = await driver.getCurrentPackage().catch(() => '');
    if (/permissioncontroller|packageinstaller/i.test(permPkg)) {
      const permMsgEl = await driver.$('id=com.android.permissioncontroller:id/permission_message');
      const firstPermText = await permMsgEl.getText().catch(() => '');
      if (/camera|máy ảnh|chụp ảnh|video/i.test(firstPermText)) {
        await handleSystemPermissionDialog(driver, 'allow', 2000);
        await driver.pause(800);
      }
      await handleSystemPermissionDialog(driver, 'deny', 3000);
    }

    await waitVisible(driver, 'Quyền truy cập', 10000);
    const alertMsg = await (await driver.$('id=android:id/message')).getText().catch(() => '');
    console.log('      [TC15.2.9 Alert]:', alertMsg);
    expect(alertMsg).to.include('Cần quyền truy cập vị trí để chấm công.');
    await dismissAlertIfPresent(driver);
    grantAllAttendancePermissions();
  });

  it('TC15.2.11 @device - Chấm công thất bại khi vị trí GPS nằm ngoài bán kính 50m (51m)', async () => {
    grantAllAttendancePermissions();
    await assignFreshUser2Shift('on_time');
    await prepareEmployeeAccount();
    const outOfRange = offsetCoordinatesMeters(MOBILE_CONFIG.storeLocation.lat, MOBILE_CONFIG.storeLocation.lng, 51);
    await setDeviceMockLocation(driver, outOfRange.latitude, outOfRange.longitude);

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else {
      await (await waitVisible(driver, 'CHẤM CÔNG RA')).click();
    }
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC15.2.11 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Lỗi');
    await dismissAlertIfPresent(driver);
  });

  it('TC15.2.12 @device - Chấm công thành công tại đúng biên khoảng cách GPS = 50m', async () => {
    grantAllAttendancePermissions();
    await prepareEmployeeAccount();
    const boundary50m = offsetCoordinatesMeters(MOBILE_CONFIG.storeLocation.lat, MOBILE_CONFIG.storeLocation.lng, 50);
    await setDeviceMockLocation(driver, boundary50m.latitude, boundary50m.longitude);

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else {
      await (await waitVisible(driver, 'CHẤM CÔNG RA')).click();
    }
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC15.2.12 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Thành công');
    await dismissAlertIfPresent(driver);
  });

  it('TC15.2.10 @device - Chấm công thất bại khi khuôn mặt không khớp hoặc dùng ảnh giả mạo', async () => {
    grantAllAttendancePermissions();
    await assignFreshUser2Shift('on_time');
    await prepareEmployeeAccount();
    await setDeviceMockLocation(driver, MOBILE_CONFIG.storeLocation.lat, MOBILE_CONFIG.storeLocation.lng);

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else {
      await (await waitVisible(driver, 'CHẤM CÔNG RA')).click();
    }
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC15.2.10 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Lỗi');
    expect(message).to.match(/Khuôn mặt không khớp|không phát hiện khuôn mặt|không nhận diện được khuôn mặt|face|khuôn mặt/i);
    await dismissAlertIfPresent(driver);
  });

  it('TC15.2.13 @device - Chấm công thất bại khi nhân viên chưa được phân ca làm việc hôm nay', async function () {
    const { email, password } = MOBILE_CONFIG.accounts.noShift;
    if (!email || !password) {
      this.skip();
    }

    grantAllAttendancePermissions();
    await prepareEmployeeAccount(email, password);
    await setDeviceMockLocation(driver, MOBILE_CONFIG.storeLocation.lat, MOBILE_CONFIG.storeLocation.lng);

    await (await waitVisible(driver, 'CHẤM CÔNG VÀO')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC15.2.13 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Lỗi');
    expect(message.toLowerCase()).to.include('không có ca làm việc');
    await dismissAlertIfPresent(driver);
  });

  it('TC15.2.16 @auto - Kiểm tra trạng thái đang xử lý (Loading) khi gửi dữ liệu chấm công', async () => {
    grantAllAttendancePermissions();
    await prepareEmployeeAccount();

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else if (await checkOutBtn.isDisplayed().catch(() => false)) {
      await checkOutBtn.click();
    } else {
      throw new Error('Không tìm thấy nút CHẤM CÔNG VÀO hoặc CHẤM CÔNG RA');
    }

    await clickAlertConfirm(driver);
    // Ngay sau khi nhấn Tiếp tục, isProcessing = true nên ProgressBar (ActivityIndicator) xuất hiện trước khi mở Camera
    const spinner = await driver.$('android.widget.ProgressBar');
    const sawSpinner = await spinner.waitForDisplayed({ timeout: 3000 }).catch(() => false);

    // Chấp nhận hộp thoại xin quyền (nếu có) rồi hủy camera để không làm bẩn dữ liệu
    await acceptPendingPermissionDialogs(driver, 6000);
    await driver.pause(1500);
    pressAndroidBack();
    await waitVisible(driver, 'Hôm nay', 10000);

    expect(sawSpinner).to.be.true;
  });

  it('TC15.2.17 @auto - Chấm công thất bại khi thiết bị mất kết nối mạng', async () => {
    grantAllAttendancePermissions();
    await prepareEmployeeAccount();

    try {
      setNetworkOffline(true);
      await driver.pause(2000);

      const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
      const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
      if (await checkInBtn.isDisplayed().catch(() => false)) {
        await checkInBtn.click();
      } else if (await checkOutBtn.isDisplayed().catch(() => false)) {
        await checkOutBtn.click();
      } else {
        throw new Error('Không tìm thấy nút CHẤM CÔNG VÀO hoặc CHẤM CÔNG RA');
      }

      await clickAlertConfirm(driver);
      await capturePhotoWithSystemCamera(driver);

      await waitVisible(driver, 'Lỗi', 25000);
      await dismissAlertIfPresent(driver);
    } finally {
      setNetworkOffline(false);
      await driver.pause(3000);
    }
  });

  it('TC15.2.1 @auto - Hiển thị nút Đăng ký khuôn mặt khi nhân viên chưa có dữ liệu khuôn mặt', async function () {
    const { email, password } = MOBILE_CONFIG.accounts.unregisteredFace;
    if (!email || !password) {
      this.skip();
    }

    // Không cấp sẵn quyền Camera để màn Đăng ký khuôn mặt không mở live viewfinder 60fps gây treo UiAutomator2
    await prepareEmployeeAccount(email, password, false);

    await waitVisible(driver, 'ĐĂNG KÝ');
    await waitVisible(driver, 'Khuôn mặt');
    await waitVisible(driver, 'Bạn cần đăng ký khuôn mặt trước khi chấm công');

    const checkInVisible = await (await byText(driver, 'CHẤM CÔNG VÀO')).isDisplayed().catch(() => false);
    expect(checkInVisible).to.be.false;

    await (await byText(driver, 'ĐĂNG KÝ')).click();
    await waitVisibleContains(driver, 'Đăng ký khuôn mặt', 10000);

    // Quay lại màn hình Chấm công
    pressAndroidBack();
    await driver.pause(1000);
  });
});
