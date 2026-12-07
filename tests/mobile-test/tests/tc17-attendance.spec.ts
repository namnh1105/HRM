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
  setNetworkOffline,
} from '../helpers/adb.helper';
import {
  byText,
  byTextContains,
  capturePhotoWithSystemCamera,
  clickAlertCancel,
  clickAlertConfirm,
  createMobileDriver,
  dismissAlertIfPresent,
  handleSystemPermissionDialog,
  loginAsEmployee,
  openAttendanceScreen,
  pullToRefresh,
  waitForAlertResult,
  waitVisible,
  waitVisibleContains,
} from '../helpers/mobile.helper';

describe('TC17 - Chức năng chấm công (Mobile App APK)', function () {
  this.timeout(120000);

  let driver: Browser;

  before(async () => {
    forceStopApp();
    grantAllAttendancePermissions();
    driver = await createMobileDriver();
    await loginAsEmployee(driver);
    await openAttendanceScreen(driver);
  });

  afterEach(async () => {
    await dismissAlertIfPresent(driver).catch(() => {});
  });

  after(async () => {
    setNetworkOffline(false);
    grantAllAttendancePermissions();
    if (driver) {
      await driver.deleteSession();
    }
  });

  // ─── TC17.1: Giao diện ───────────────────────────────────────────────────────

  it('TC17.1.1 @auto - Kiểm tra giao diện hiển thị tổng quan của màn hình Chấm công', async () => {
    await openAttendanceScreen(driver);

    await waitVisible(driver, 'Chấm công');
    await waitVisible(driver, 'Hôm nay');
    await waitVisible(driver, 'Giờ vào');
    await waitVisible(driver, 'Giờ ra');
    await waitVisible(driver, 'Tổng giờ');
    await waitVisible(driver, 'Lịch sử gần đây');

    // Đồng hồ thời gian thực dạng HH:mm:ss (có thể kèm SA/CH tùy locale máy)
    const clockEl = await driver.$('//android.widget.TextView[contains(@text, ":") and string-length(@text) >= 7 and string-length(@text) <= 12]');
    expect(await clockEl.isDisplayed()).to.be.true;

    // Nút chính hiển thị 1 trong các trạng thái hợp lệ
    const hasCheckIn = await (await byText(driver, 'CHẤM CÔNG VÀO')).isDisplayed().catch(() => false);
    const hasCheckOut = await (await byText(driver, 'CHẤM CÔNG RA')).isDisplayed().catch(() => false);
    const hasDone = await (await byText(driver, 'ĐÃ HOÀN THÀNH')).isDisplayed().catch(() => false);
    const hasRegister = await (await byText(driver, 'ĐĂNG KÝ')).isDisplayed().catch(() => false);
    expect(hasCheckIn || hasCheckOut || hasDone || hasRegister).to.be.true;
  });

  it('TC17.1.2 @auto - Kiểm tra đồng hồ thời gian thực cập nhật từng giây', async () => {
    await openAttendanceScreen(driver);

    const clockEl = await driver.$('//android.widget.TextView[contains(@text, ":") and string-length(@text) >= 7 and string-length(@text) <= 12]');
    await clockEl.waitForDisplayed({ timeout: 10000 });
    const timeBefore = await clockEl.getText();

    await driver.pause(5000);

    const timeAfter = await clockEl.getText();
    expect(timeAfter).to.not.equal(timeBefore);
  });

  it('TC17.1.3 @auto - Kéo xuống để làm mới dữ liệu (Pull to Refresh)', async () => {
    await openAttendanceScreen(driver);
    await pullToRefresh(driver);
    await driver.pause(2000);

    // Sau khi refresh, màn hình vẫn hiển thị đầy đủ dữ liệu ổn định
    await waitVisible(driver, 'Hôm nay');
    await waitVisible(driver, 'Lịch sử gần đây');
  });

  // ─── TC17.2: Chấm công vào / ra ──────────────────────────────────────────────

  it('TC17.2.1 @auto - Hiển thị nút Đăng ký khuôn mặt khi nhân viên chưa có dữ liệu khuôn mặt', async function () {
    const { email, password } = MOBILE_CONFIG.accounts.unregisteredFace;
    if (!email || !password) {
      this.skip();
    }

    await openAttendanceScreen(driver);
    const alreadyUnregistered = await (await byText(driver, 'ĐĂNG KÝ')).isDisplayed().catch(() => false);
    if (!alreadyUnregistered) {
      await loginAsEmployee(driver, email, password, true);
      await openAttendanceScreen(driver);
      await pullToRefresh(driver);
      await driver.pause(2000);
    }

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

  it('TC17.2.2 @device - Chấm công vào (Check-in) đúng giờ thành công', async () => {
    grantAllAttendancePermissions();
    await openAttendanceScreen(driver);

    await (await waitVisible(driver, 'CHẤM CÔNG VÀO')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC17.2.2 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Thành công');
    expect(message).to.include('Check-in thành công');
    await dismissAlertIfPresent(driver);

    await waitVisible(driver, 'CHẤM CÔNG RA', 10000);
  });

  it('TC17.2.3 @device - Chấm công vào (Check-in) đi muộn thành công', async () => {
    grantAllAttendancePermissions();
    await openAttendanceScreen(driver);

    await (await waitVisible(driver, 'CHẤM CÔNG VÀO')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC17.2.3 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Thành công');
    await dismissAlertIfPresent(driver);

    await pullToRefresh(driver);
    await driver.pause(1500);
    // Cuộn xuống khối Lịch sử gần đây để thấy badge "Muộn Xp"
    const { width, height } = await driver.getWindowRect();
    await driver.performActions([
      {
        type: 'pointer',
        id: 'finger1',
        parameters: { pointerType: 'touch' },
        actions: [
          { type: 'pointerMove', duration: 0, x: Math.floor(width / 2), y: Math.floor(height * 0.78) },
          { type: 'pointerDown', button: 0 },
          { type: 'pointerMove', duration: 400, x: Math.floor(width / 2), y: Math.floor(height * 0.25) },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ]);
    await driver.releaseActions();
    await waitVisibleContains(driver, 'Muộn ', 10000);
  });

  it('TC17.2.4 @device - Chấm công ra (Check-out) đúng giờ thành công', async () => {
    grantAllAttendancePermissions();
    await openAttendanceScreen(driver);

    await (await waitVisible(driver, 'CHẤM CÔNG RA')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    await waitVisible(driver, 'Thành công', 25000);
    await waitVisibleContains(driver, 'Check-out thành công', 5000);
    await dismissAlertIfPresent(driver);

    const hasDone = await (await byText(driver, 'ĐÃ HOÀN THÀNH')).isDisplayed().catch(() => false);
    const hasNextShift = await (await byText(driver, 'CHẤM CÔNG VÀO')).isDisplayed().catch(() => false);
    expect(hasDone || hasNextShift).to.be.true;
  });

  it('TC17.2.5 @device - Chấm công ra (Check-out) về sớm', async () => {
    grantAllAttendancePermissions();
    await openAttendanceScreen(driver);

    await (await waitVisible(driver, 'CHẤM CÔNG RA')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC17.2.3 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Thành công');
    await dismissAlertIfPresent(driver);
  });

  it('TC17.2.6 @auto - Hủy thao tác tại hộp thoại xác nhận Chấm công', async () => {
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

    await clickAlertCancel(driver);

    await driver.pause(1000);
    const confirmStillVisible = await (await driver.$('id=android:id/button1')).isDisplayed().catch(() => false);
    expect(confirmStillVisible).to.be.false;
  });

  it('TC17.2.7 @auto - Hủy chụp ảnh khi đang mở Camera', async () => {
    grantAllAttendancePermissions();
    await openAttendanceScreen(driver);

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else {
      await checkOutBtn.click();
    }

    await clickAlertConfirm(driver);
    await driver.pause(2000);

    // Nhấn nút Back hệ thống để hủy chụp ảnh (photo.canceled = true)
    pressAndroidBack();
    await driver.pause(1500);

    // Quay về màn hình Chấm công mà không hiện hộp thoại Thành công/Lỗi
    await waitVisible(driver, 'Hôm nay', 10000);
    const hasSuccess = await (await byText(driver, 'Thành công')).isDisplayed().catch(() => false);
    expect(hasSuccess).to.be.false;
  });

  it('TC17.2.8 @auto - Chấm công thất bại khi từ chối quyền truy cập Camera', async () => {
    revokeCameraPermission();
    await openAttendanceScreen(driver);

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else {
      await checkOutBtn.click();
    }

    await clickAlertConfirm(driver);
    await handleSystemPermissionDialog(driver, 'deny');

    await waitVisible(driver, 'Quyền truy cập', 10000);
    const alertMsg = await (await driver.$('id=android:id/message')).getText().catch(() => '');
    console.log('      [TC17.2.8 Alert]:', alertMsg);
    expect(alertMsg).to.include('Cần quyền truy cập camera để chấm công bằng khuôn mặt.');
    await dismissAlertIfPresent(driver);
    grantAllAttendancePermissions();
  });

  it('TC17.2.9 @auto - Chấm công thất bại khi từ chối quyền truy cập Vị trí (GPS)', async () => {
    grantAllAttendancePermissions();
    revokeLocationPermission();
    await openAttendanceScreen(driver);

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else {
      await checkOutBtn.click();
    }

    await clickAlertConfirm(driver);
    // Nếu máy hỏi lại quyền Camera trước (chế độ "Hỏi mỗi lần"), cho phép Camera rồi mới từ chối Vị trí
    const permMsgEl = await driver.$('id=com.android.permissioncontroller:id/permission_message');
    const firstPermText = await permMsgEl.getText().catch(() => '');
    if (/camera|máy ảnh|chụp ảnh|video/i.test(firstPermText)) {
      await handleSystemPermissionDialog(driver, 'allow');
      await driver.pause(800);
    }
    await handleSystemPermissionDialog(driver, 'deny');

    await waitVisible(driver, 'Quyền truy cập', 10000);
    const alertMsg = await (await driver.$('id=android:id/message')).getText().catch(() => '');
    console.log('      [TC17.2.9 Alert]:', alertMsg);
    expect(alertMsg).to.include('Cần quyền truy cập vị trí để chấm công.');
    await dismissAlertIfPresent(driver);
    grantAllAttendancePermissions();
  });

  it('TC17.2.10 @device - Chấm công thất bại khi khuôn mặt không khớp hoặc dùng ảnh giả mạo', async () => {
    grantAllAttendancePermissions();
    await openAttendanceScreen(driver);

    await (await waitVisible(driver, 'CHẤM CÔNG VÀO')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    await waitVisible(driver, 'Lỗi', 25000);
    const alertMsg = await (await driver.$('id=android:id/message')).getText().catch(() => '');
    console.log('      [TC17.2.10 Alert]:', alertMsg);
    expect(alertMsg).to.match(/Khuôn mặt không khớp|không phát hiện khuôn mặt|face|khuôn mặt/i);
    await dismissAlertIfPresent(driver);
  });

  it('TC17.2.11 @device - Chấm công thất bại khi vị trí GPS nằm ngoài bán kính 50m (51m)', async () => {
    grantAllAttendancePermissions();
    const outOfRange = offsetCoordinatesMeters(MOBILE_CONFIG.storeLocation.lat, MOBILE_CONFIG.storeLocation.lng, 51);
    await driver.setGeoLocation({ latitude: outOfRange.latitude, longitude: outOfRange.longitude, altitude: 10 });

    await openAttendanceScreen(driver);
    await (await waitVisible(driver, 'CHẤM CÔNG VÀO')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    await waitVisible(driver, 'Lỗi', 25000);
    await dismissAlertIfPresent(driver);
  });

  it('TC17.2.12 @device - Chấm công thành công tại đúng biên khoảng cách GPS = 50m', async () => {
    grantAllAttendancePermissions();
    const boundary50m = offsetCoordinatesMeters(MOBILE_CONFIG.storeLocation.lat, MOBILE_CONFIG.storeLocation.lng, 50);
    await driver.setGeoLocation({ latitude: boundary50m.latitude, longitude: boundary50m.longitude, altitude: 10 });

    await openAttendanceScreen(driver);
    await (await waitVisible(driver, 'CHẤM CÔNG VÀO')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    const { title, message } = await waitForAlertResult(driver, 25000);
    console.log(`      [TC17.2.3 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Thành công');
    await dismissAlertIfPresent(driver);
  });

  it('TC17.2.13 @device - Chấm công thất bại khi nhân viên chưa được phân ca làm việc hôm nay', async function () {
    const { email, password } = MOBILE_CONFIG.accounts.noShift;
    if (!email || !password) {
      this.skip();
    }

    grantAllAttendancePermissions();
    await openAttendanceScreen(driver);
    const hasCheckIn = await (await byText(driver, 'CHẤM CÔNG VÀO')).isDisplayed().catch(() => false);
    if (!hasCheckIn) {
      await loginAsEmployee(driver, email, password, true);
      await openAttendanceScreen(driver);
      await pullToRefresh(driver);
      await driver.pause(2000);
    }

    await (await waitVisible(driver, 'CHẤM CÔNG VÀO')).click();
    await clickAlertConfirm(driver);
    await capturePhotoWithSystemCamera(driver);

    await waitVisible(driver, 'Lỗi', 25000);
    const alertMsg = await (await driver.$('id=android:id/message')).getText().catch(() => '');
    console.log('      [TC17.2.13 Alert]:', alertMsg);
    expect(alertMsg.toLowerCase()).to.include('không có ca làm việc');
    await dismissAlertIfPresent(driver);
  });

  it('TC17.2.14 @device - Ngăn chặn check-in trùng 2 lần cho cùng một ca trong ngày', async () => {
    await openAttendanceScreen(driver);

    // Khi đã check-out ca duy nhất trong ngày, UI hiển thị ĐÃ HOÀN THÀNH (không cho bấm check-in lại)
    const doneEl = await byText(driver, 'ĐÃ HOÀN THÀNH');
    const isDone = await doneEl.isDisplayed().catch(() => false);
    if (isDone) {
      const checkInVisible = await (await byText(driver, 'CHẤM CÔNG VÀO')).isDisplayed().catch(() => false);
      expect(checkInVisible).to.be.false;
    } else {
      // Nếu đang ở trạng thái đã check-in, chỉ hiển thị CHẤM CÔNG RA
      await waitVisible(driver, 'CHẤM CÔNG RA');
      const checkInVisible = await (await byText(driver, 'CHẤM CÔNG VÀO')).isDisplayed().catch(() => false);
      expect(checkInVisible).to.be.false;
    }
  });

  it('TC17.2.15 @device - Chấm công nhiều ca liên tiếp trong cùng một ngày', async () => {
    await openAttendanceScreen(driver);
    await pullToRefresh(driver);

    // Sau khi check-out ca sáng, nếu còn ca chiều (upcomingShift != null), nút hiển thị lại CHẤM CÔNG VÀO
    await waitVisible(driver, 'CHẤM CÔNG VÀO', 10000);
    const doneVisible = await (await byText(driver, 'ĐÃ HOÀN THÀNH')).isDisplayed().catch(() => false);
    expect(doneVisible).to.be.false;
  });

  it('TC17.2.16 @auto - Kiểm tra trạng thái đang xử lý (Loading) khi gửi dữ liệu chấm công', async () => {
    grantAllAttendancePermissions();
    await openAttendanceScreen(driver);

    const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
    const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
    if (await checkInBtn.isDisplayed().catch(() => false)) {
      await checkInBtn.click();
    } else {
      await checkOutBtn.click();
    }

    await clickAlertConfirm(driver);
    // Ngay sau khi nhấn Tiếp tục, isProcessing = true nên ProgressBar (ActivityIndicator) xuất hiện trước khi mở Camera
    const spinner = await driver.$('android.widget.ProgressBar');
    const sawSpinner = await spinner.waitForDisplayed({ timeout: 3000 }).catch(() => false);

    // Hủy camera để không làm bẩn dữ liệu
    await driver.pause(1500);
    pressAndroidBack();
    await waitVisible(driver, 'Hôm nay', 10000);

    expect(sawSpinner).to.be.true;
  });

  it('TC17.2.17 @auto - Chấm công thất bại khi thiết bị mất kết nối mạng', async () => {
    grantAllAttendancePermissions();
    await openAttendanceScreen(driver);

    try {
      setNetworkOffline(true);
      await driver.pause(2000);

      const checkInBtn = await byText(driver, 'CHẤM CÔNG VÀO');
      const checkOutBtn = await byText(driver, 'CHẤM CÔNG RA');
      if (await checkInBtn.isDisplayed().catch(() => false)) {
        await checkInBtn.click();
      } else {
        await checkOutBtn.click();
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
});
