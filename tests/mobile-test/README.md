# HRM Mobile Automation Test (Appium + Android APK) — TC17

Thư mục này chứa bộ kiểm thử tự động trên thiết bị Android thật cho file APK (`com.scrolla.fe`), kết nối server backend `http://136.85.82.55`.

## 1. Chuẩn bị trên điện thoại Android
1. Cài file APK HRM lên điện thoại.
2. Bật **Tùy chọn nhà phát triển (Developer Options)** → bật **Gỡ lỗi USB (USB Debugging)**.
3. Cắm cáp USB nối điện thoại với máy tính và chọn **Cho phép (Allow)** trên hộp thoại *Allow USB debugging*.
4. Kiểm tra thiết bị đã nhận ADB:
   ```powershell
   & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices
   ```
   *(Phải thấy mã thiết bị kèm trạng thái `device`)*

## 2. Cấu hình môi trường
1. Tạo file `.env` từ mẫu:
   ```powershell
   copy .env.example .env
   ```
2. Điền đúng tài khoản nhân viên (`EMP_EMAIL`, `EMP_PASSWORD`) và tùy chọn tài khoản chưa đăng ký khuôn mặt (`UNREGISTERED_EMP_EMAIL`) / chưa có ca (`NO_SHIFT_EMP_EMAIL`) nếu muốn chạy đầy đủ.

## 3. Chạy kiểm thử TC17
Mở **Terminal 1** khởi động Appium Server:
```powershell
cd tests/mobile-test
npm run appium
```

Mở **Terminal 2** chạy test:
- Chạy **10 ca tự động hoàn toàn** (giao diện, đồng hồ, refresh, hủy, quyền Camera/GPS, loading, offline):
  ```powershell
  cd tests/mobile-test
  npm run test:tc17:auto
  ```
- Chạy **10 ca có Camera/Face AI/GPS biên/Ca làm việc** (cần hướng camera vào mặt thật & phân ca sát giờ hiện tại trên Web HR `http://136.85.82.55`):
  ```powershell
  npm run test:tc17:device
  ```
- Chạy **toàn bộ 20 ca TC17**:
  ```powershell
  npm run test:tc17
  ```
- Chạy riêng 1 ca cụ thể (ví dụ `TC17.1.1`):
  ```powershell
  npx mocha --require ts-node/register --timeout 120000 --grep "TC17.1.1" tests/tc17-attendance.spec.ts
  ```
