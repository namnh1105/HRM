import { expect } from 'chai';
import type { Browser } from 'webdriverio';
import { MOBILE_CONFIG } from '../config/appium.config';
import { forceStopApp, pressAndroidBack, setNetworkOffline } from '../helpers/adb.helper';
import {
  byText,
  byTextContains,
  createMobileDriver,
  dismissAlertIfPresent,
  logoutViaUI,
  waitForAlertResult,
  waitVisible,
  waitVisibleContains,
} from '../helpers/mobile.helper';

async function ensureOnLoginScreen(driver: Browser) {
  await dismissAlertIfPresent(driver);

  // Chờ qua màn hình splash trước khi kiểm tra trạng thái hiện tại
  await driver
    .$('//*[@text="Đăng nhập HRM" or @text="Chấm công" or @text="Quên mật khẩu?" or @text="Quay lại đăng nhập"]')
    .waitForDisplayed({ timeout: 20000 })
    .catch(() => {});

  // Nếu đang ở màn Quên mật khẩu thì quay lại Login
  const onForgot = await (await byText(driver, 'Quên mật khẩu?')).isDisplayed().catch(() => false);
  const onLoginTitle = await (await byText(driver, 'Đăng nhập HRM')).isDisplayed().catch(() => false);
  if (onForgot && !onLoginTitle) {
    const backToLoginBtn = await byText(driver, 'Quay lại đăng nhập');
    if (await backToLoginBtn.isDisplayed().catch(() => false)) {
      await backToLoginBtn.click();
    } else {
      pressAndroidBack();
    }
    await driver.pause(800);
  }

  // Nếu đang đăng nhập sẵn (thấy tab Chấm công hoặc Cá nhân) thì đăng xuất về màn Login
  const alreadyLoggedIn = await (await byText(driver, 'Chấm công')).isDisplayed().catch(() => false);
  if (alreadyLoggedIn) {
    await logoutViaUI(driver);
  }

  await waitVisible(driver, 'Đăng nhập HRM', 20000);
}

async function getForgotPasswordInput(driver: Browser) {
  const byHint = await driver.$('//android.widget.EditText[@text="Email hoặc số điện thoại"]');
  if (await byHint.isDisplayed().catch(() => false)) {
    return byHint;
  }
  return driver.$('(//android.widget.EditText)[last()]');
}

async function fillLoginForm(driver: Browser, email: string, password: string) {
  const emailInput = await driver.$('(//android.widget.EditText)[1]');
  const passInput = await driver.$('(//android.widget.EditText)[2]');

  await emailInput.waitForDisplayed({ timeout: 10000 });
  await emailInput.clearValue().catch(() => {});
  if (email) {
    await emailInput.setValue(email);
  }

  await passInput.clearValue().catch(() => {});
  if (password) {
    await passInput.setValue(password);
  }
}

async function waitForAnyAlert(driver: Browser, timeout = 20000) {
  const titleEl = await driver.$(
    '//*[@text="Đăng nhập thành công" or @text="Đăng nhập thất bại" or @text="Lỗi" or @text="Thành công"]'
  );
  await titleEl.waitForDisplayed({ timeout });
  const title = await titleEl.getText().catch(() => '');
  const message = await (await driver.$('id=android:id/message')).getText().catch(() => '');
  return { title, message };
}

describe('TC14 - Đăng nhập tài khoản & Quên mật khẩu (Mobile App APK)', function () {
  this.timeout(120000);

  let driver: Browser;

  before(async () => {
    forceStopApp();
    driver = await createMobileDriver();
    await ensureOnLoginScreen(driver);
  });

  afterEach(async () => {
    await dismissAlertIfPresent(driver).catch(() => {});
  });

  after(async () => {
    setNetworkOffline(false);
    if (driver) {
      await driver.deleteSession();
    }
  });

  // ─── TC14.1: Giao diện ───────────────────────────────────────────────────────

  it('TC14.1.1 - Kiểm tra giao diện hiển thị tổng quan của màn hình Đăng nhập', async () => {
    await ensureOnLoginScreen(driver);

    await waitVisible(driver, 'Đăng nhập HRM');
    const emailInput = await driver.$('(//android.widget.EditText)[1]');
    const passInput = await driver.$('(//android.widget.EditText)[2]');
    expect(await emailInput.isDisplayed()).to.be.true;
    expect(await passInput.isDisplayed()).to.be.true;

    await waitVisible(driver, 'Quên mật khẩu?');
    await waitVisible(driver, 'Đăng nhập');
  });

  it('TC14.1.2 - Kiểm tra trạng thái che giấu ký tự mặc định của ô Mật khẩu', async () => {
    await ensureOnLoginScreen(driver);

    const passInput = await driver.$('(//android.widget.EditText)[2]');
    await passInput.waitForDisplayed({ timeout: 10000 });
    await passInput.clearValue().catch(() => {});
    await passInput.setValue('123456789');

    // Trên Android, TextInput secureTextEntry có thuộc tính password="true"
    const isPasswordField = await passInput.getAttribute('password');
    expect(isPasswordField).to.equal('true');
  });

  // ─── TC14.2: Đăng nhập tài khoản ─────────────────────────────────────────────

  it('TC14.2.1 - Đăng nhập thành công với tài khoản Nhân viên hợp lệ', async () => {
    await ensureOnLoginScreen(driver);

    const { email, password } = MOBILE_CONFIG.accounts.employee;
    await fillLoginForm(driver, email, password);
    await (await byText(driver, 'Đăng nhập')).click();

    const { title, message } = await waitForAnyAlert(driver, 25000);
    console.log(`      [TC14.2.1 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Đăng nhập thành công');
    expect(message).to.include('Chào mừng bạn đã quay trở lại');
    await dismissAlertIfPresent(driver);

    // Chuyển hướng vào trang chính (MainTabs)
    await waitVisible(driver, 'Chấm công', 20000);

    // Đăng xuất lại về màn Login cho các ca kiểm thử tiếp theo
    await logoutViaUI(driver);
  });

  it('TC14.2.2 - Đăng nhập thất bại khi Email đúng nhưng sai Mật khẩu', async () => {
    await ensureOnLoginScreen(driver);

    await fillLoginForm(driver, MOBILE_CONFIG.accounts.employee.email, 'SaiMatKhau123');
    await (await byText(driver, 'Đăng nhập')).click();

    const { title, message } = await waitForAnyAlert(driver, 20000);
    console.log(`      [TC14.2.2 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Đăng nhập thất bại');
    await dismissAlertIfPresent(driver);

    // Vẫn giữ nguyên ở màn Đăng nhập
    await waitVisible(driver, 'Đăng nhập HRM');
  });

  it('TC14.2.3 - Đăng nhập thất bại với Email không tồn tại trong hệ thống', async () => {
    await ensureOnLoginScreen(driver);

    await fillLoginForm(driver, 'khongtontai@worksphere.com', '123456789');
    await (await byText(driver, 'Đăng nhập')).click();

    const { title, message } = await waitForAnyAlert(driver, 20000);
    console.log(`      [TC14.2.3 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Đăng nhập thất bại');
    await dismissAlertIfPresent(driver);
  });

  it('TC14.2.4 - Đăng nhập thất bại khi để trống cả Email và Mật khẩu', async () => {
    await ensureOnLoginScreen(driver);

    await fillLoginForm(driver, '', '');
    await (await byText(driver, 'Đăng nhập')).click();

    const { title, message } = await waitForAlertResult(driver, 10000);
    console.log(`      [TC14.2.4 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Lỗi');
    expect(message).to.include('Email không được bỏ trống');
    await dismissAlertIfPresent(driver);
  });

  it('TC14.2.5 - Đăng nhập thất bại khi có Email nhưng để trống Mật khẩu', async () => {
    await ensureOnLoginScreen(driver);

    await fillLoginForm(driver, MOBILE_CONFIG.accounts.employee.email, '');
    await (await byText(driver, 'Đăng nhập')).click();

    const { title, message } = await waitForAlertResult(driver, 10000);
    console.log(`      [TC14.2.5 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Lỗi');
    expect(message).to.include('Mật khẩu không được bỏ trống');
    await dismissAlertIfPresent(driver);
  });

  it('TC14.2.6 - Đăng nhập thất bại khi để trống Email và có nhập Mật khẩu', async () => {
    await ensureOnLoginScreen(driver);

    await fillLoginForm(driver, '', '123456789');
    await (await byText(driver, 'Đăng nhập')).click();

    const { title, message } = await waitForAlertResult(driver, 10000);
    console.log(`      [TC14.2.6 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Lỗi');
    expect(message).to.include('Email không được bỏ trống');
    await dismissAlertIfPresent(driver);
  });

  it('TC14.2.7 - Đăng nhập thất bại khi Email sai định dạng hoặc chỉ chứa khoảng trắng', async () => {
    await ensureOnLoginScreen(driver);

    await fillLoginForm(driver, 'tester2', '123456789');
    await (await byText(driver, 'Đăng nhập')).click();

    const { title, message } = await waitForAnyAlert(driver, 20000);
    console.log(`      [TC14.2.7 Alert]: ${title} - ${message}`);
    expect(title).to.be.oneOf(['Đăng nhập thất bại', 'Lỗi']);
    await dismissAlertIfPresent(driver);
  });

  it('TC14.2.8 - Đăng nhập thất bại khi tài khoản đang bị khóa hoặc đã nghỉ việc', async function () {
    const { email, password } = MOBILE_CONFIG.accounts.locked;
    if (!email || !password) {
      this.skip();
    }

    await ensureOnLoginScreen(driver);
    await fillLoginForm(driver, email, password);
    await (await byText(driver, 'Đăng nhập')).click();

    const { title, message } = await waitForAnyAlert(driver, 20000);
    console.log(`      [TC14.2.8 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Đăng nhập thất bại');
    await dismissAlertIfPresent(driver);
    await waitVisible(driver, 'Đăng nhập HRM');
  });

  it('TC14.2.9 - Kiểm tra trạng thái Loading và vô hiệu hóa nút khi đang gửi yêu cầu', async () => {
    await ensureOnLoginScreen(driver);

    await fillLoginForm(driver, MOBILE_CONFIG.accounts.employee.email, 'SaiMatKhauLoading');
    await (await byText(driver, 'Đăng nhập')).click();

    // Khi đang gọi API, nút Đăng nhập chuyển sang ProgressBar (LoadingIndicator) và ẩn chữ "Đăng nhập"
    const spinner = await driver.$('android.widget.ProgressBar');
    const sawSpinner = await spinner.waitForDisplayed({ timeout: 5000 }).catch(() => false);

    // Chờ API trả kết quả và đóng alert
    await waitForAnyAlert(driver, 20000);
    await dismissAlertIfPresent(driver);

    expect(sawSpinner).to.be.true;
  });

  it('TC14.2.10 - Đăng nhập thất bại khi thiết bị mất kết nối mạng', async () => {
    await ensureOnLoginScreen(driver);

    try {
      setNetworkOffline(true);
      await driver.pause(2000);

      await fillLoginForm(driver, MOBILE_CONFIG.accounts.employee.email, MOBILE_CONFIG.accounts.employee.password);
      await (await byText(driver, 'Đăng nhập')).click();

      const { title, message } = await waitForAnyAlert(driver, 25000);
      console.log(`      [TC14.2.10 Alert]: ${title} - ${message}`);
      expect(title).to.equal('Đăng nhập thất bại');
      await dismissAlertIfPresent(driver);
    } finally {
      setNetworkOffline(false);
      await driver.pause(3000);
    }
  });

  // ─── TC14.3: Quên mật khẩu ───────────────────────────────────────────────────

  it('TC14.3.1 - Điều hướng sang màn hình Quên mật khẩu và kiểm tra giao diện', async () => {
    await ensureOnLoginScreen(driver);

    await (await byText(driver, 'Quên mật khẩu?')).click();

    await waitVisible(driver, 'Quên mật khẩu?');
    await waitVisibleContains(driver, 'Nhập email hoặc số điện thoại để nhận hướng dẫn đặt lại mật khẩu.');
    const input = await driver.$('(//android.widget.EditText)[1]');
    expect(await input.isDisplayed()).to.be.true;
    await waitVisible(driver, 'Gửi yêu cầu');

    pressAndroidBack();
    await waitVisible(driver, 'Đăng nhập HRM');
  });

  it('TC14.3.2 - Gửi yêu cầu đặt lại mật khẩu thành công với Email hợp lệ', async () => {
    await ensureOnLoginScreen(driver);

    await (await byText(driver, 'Quên mật khẩu?')).click();
    const input = await getForgotPasswordInput(driver);
    await input.waitForDisplayed({ timeout: 10000 });
    await input.setValue(MOBILE_CONFIG.accounts.employee.email);
    await driver.hideKeyboard().catch(() => {});
    await (await byText(driver, 'Gửi yêu cầu')).click();

    await waitVisible(driver, 'Đã gửi!');
    await waitVisibleContains(driver, 'Vui lòng kiểm tra hộp thư email của bạn');
    await waitVisible(driver, 'Quay lại đăng nhập');

    await (await byText(driver, 'Quay lại đăng nhập')).click();
    await waitVisible(driver, 'Đăng nhập HRM');
  });

  it('TC14.3.3 - Gửi yêu cầu đặt lại mật khẩu thành công với Số điện thoại hợp lệ', async () => {
    await ensureOnLoginScreen(driver);

    await (await byText(driver, 'Quên mật khẩu?')).click();
    const input = await getForgotPasswordInput(driver);
    await input.waitForDisplayed({ timeout: 10000 });
    await input.setValue('0987654321');
    await driver.hideKeyboard().catch(() => {});
    await (await byText(driver, 'Gửi yêu cầu')).click();

    await waitVisible(driver, 'Đã gửi!');
    await waitVisible(driver, 'Quay lại đăng nhập');

    await (await byText(driver, 'Quay lại đăng nhập')).click();
    await waitVisible(driver, 'Đăng nhập HRM');
  });

  it('TC14.3.4 - Gửi yêu cầu thất bại khi bỏ trống ô Email hoặc số điện thoại', async () => {
    await ensureOnLoginScreen(driver);

    await (await byText(driver, 'Quên mật khẩu?')).click();
    await waitVisible(driver, 'Gửi yêu cầu');
    await (await byText(driver, 'Gửi yêu cầu')).click();

    const { title, message } = await waitForAlertResult(driver, 10000);
    console.log(`      [TC14.3.4 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Lỗi');
    expect(message).to.include('Vui lòng nhập email hoặc số điện thoại.');
    await dismissAlertIfPresent(driver);

    pressAndroidBack();
    await waitVisible(driver, 'Đăng nhập HRM');
  });

  it('TC14.3.5 - Gửi yêu cầu thất bại khi chỉ nhập khoảng trắng', async () => {
    await ensureOnLoginScreen(driver);

    await (await byText(driver, 'Quên mật khẩu?')).click();
    const input = await getForgotPasswordInput(driver);
    await input.waitForDisplayed({ timeout: 10000 });
    await input.setValue('   ');
    await driver.hideKeyboard().catch(() => {});
    await (await byText(driver, 'Gửi yêu cầu')).click();

    const { title, message } = await waitForAlertResult(driver, 10000);
    console.log(`      [TC14.3.5 Alert]: ${title} - ${message}`);
    expect(title).to.equal('Lỗi');
    expect(message).to.include('Vui lòng nhập email hoặc số điện thoại.');
    await dismissAlertIfPresent(driver);

    pressAndroidBack();
    await waitVisible(driver, 'Đăng nhập HRM');
  });

  it('TC14.3.6 - Gửi yêu cầu thất bại khi Email/SĐT sai định dạng hoặc không tồn tại', async () => {
    await ensureOnLoginScreen(driver);

    await (await byText(driver, 'Quên mật khẩu?')).click();
    const input = await getForgotPasswordInput(driver);
    await input.waitForDisplayed({ timeout: 10000 });
    await input.setValue('abc_sai_dinh_dang');
    await driver.hideKeyboard().catch(() => {});
    await (await byText(driver, 'Gửi yêu cầu')).click();
    await driver.pause(1500);

    // Kỳ vọng hệ thống từ chối và KHÔNG chuyển sang màn "Đã gửi!"
    // (Lưu ý: hiện tại useForgotPassword.ts chưa validate định dạng email/SĐT nên ca này sẽ phát hiện bug thật!)
    const sentVisible = await (await byText(driver, 'Đã gửi!')).isDisplayed().catch(() => false);
    if (sentVisible) {
      await (await byText(driver, 'Quay lại đăng nhập')).click().catch(() => {});
    }
    expect(sentVisible, 'Bug: ForgotPassword không kiểm tra định dạng email/SĐT mà vẫn báo Đã gửi!').to.be.false;
  });

  it('TC14.3.7 - Quay lại màn hình Đăng nhập từ màn hình Quên mật khẩu', async () => {
    await ensureOnLoginScreen(driver);

    await (await byText(driver, 'Quên mật khẩu?')).click();
    await waitVisible(driver, 'Gửi yêu cầu');

    // Nhấn nút mũi tên quay lại (hoặc nút Back)
    pressAndroidBack();
    await waitVisible(driver, 'Đăng nhập HRM', 10000);
  });
});
