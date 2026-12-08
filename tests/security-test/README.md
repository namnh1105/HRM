# OWASP Security tests A01-A10

Bộ test độc lập, không cần cài package ngoài, chạy bằng Node.js 20+. Đa số request chỉ đọc; một số test gọi login sai hoặc gửi body không hợp lệ để xác nhận input bị từ chối, không chủ ý tạo/xóa dữ liệu.

## Tạo tài khoản kiểm thử một lần

Seeder backend chỉ chạy khi bật profile riêng và xác nhận rõ ràng. Nó từ chối mọi DB không loopback; profile mặc định không tạo tài khoản:

```powershell
cd D:\GitRepo\HRM\HRM_BE
$env:SPRING_PROFILES_ACTIVE = "development,security-test"
$env:APP_SECURITY_TEST_SEED_ENABLED = "true"
.\gradlew.bat bootRun
```

Khởi động backend trên DB local `localhost`, đợi seeder báo tài khoản A01 sẵn sàng. Sau đó, ở một PowerShell khác:

```powershell
cd D:\GitRepo\HRM\tests\security-test
npm run setup
npm test
```

`npm run setup` chỉ hỏi target và yêu cầu gõ `YES` để xác nhận. Nó đăng nhập tự động bằng năm tài khoản đã seed, không cần nhập email/mật khẩu từng role. Tài khoản kiểm thử và mật khẩu ngẫu nhiên được lưu ngoài repository tại `%USERPROFILE%\.hrm-security-test\a01-accounts.json`; token được lưu riêng trong `a01-config.json`. Khi chạy `npm test`, bước `pretest` dùng chung các tài khoản/token cho mọi bộ test: token còn hạn được giữ, token sắp hết hạn được refresh, còn token thiếu/hết hạn sẽ đăng nhập lại bằng thông tin xác thực local. Cần backend đang chạy và target đã được xác nhận. Các file chứa thông tin xác thực, không chia sẻ hoặc đưa vào source control. Trên Windows, quyền file kế thừa từ thư mục hồ sơ người dùng.

Các testcase mới dùng chung loader, không tự đăng nhập hoặc tự giữ token riêng:

```js
import { loadSecurityConfig } from './security-test-config.mjs';

const security = loadSecurityConfig();
const adminToken = security.roles.ADMIN;
const adminEmail = security.roleDetails.ADMIN.email;
```

`npm test` chạy `pretest` trước nên token đã được nạp/refresh/lấy lại rồi mới chạy các file test.

Seeder chỉ hoạt động với profile `security-test`, cần `APP_SECURITY_TEST_SEED_ENABLED=true` và chỉ chấp nhận H2 in-memory hoặc PostgreSQL loopback. Nó không dùng tài khoản ADMIN hiện có và không thay đổi role/permission `ADMIN` hoặc `USER`. Nếu role HR chưa có, seeder tạo HR với các quyền đọc tương ứng ma trận; role MANAGER được tạo nếu chưa có. Nếu đã có HR/HR_MANAGER hoặc MANAGER, seeder dùng role hiện tại và không sửa quyền của role đó. Tài khoản cố định đã tồn tại nhưng thiếu file credentials thì seeder dừng, không reset mật khẩu hay ghi đè tài khoản.

Các bản ghi được giữ trong DB local cả sau khi tắt profile. Chỉ bật profile trên DB dùng riêng cho kiểm thử. Nếu app dùng Gradle, lưu ý dự án hiện yêu cầu JDK 17 toolchain.

## Fixture ID

Setup tự lấy ID tài khoản và employee cho USER B/A, store đầu tiên nếu HR được phép xem, và leave request đầu tiên của USER B nếu có. Nó hỏi một lần các fixture không thể xác định an toàn: employee ID lân cận cho A01.2.6, store/employee ngoài phạm vi MANAGER. Có thể bỏ trống; ca tương ứng sẽ skip, không tính là pass.

`npm test` tự làm mới access token khi còn dưới 5 phút; nếu refresh token hết hạn/bị thu hồi (backend cấu hình khoảng 10,4 ngày), chạy lại `npm run setup`.

## Role và giới hạn ma trận

Backend runtime initializer tạo `SUPER_ADMIN`, `ADMIN`, `USER`; chưa tự tạo HR/MANAGER. File `HRM_BE/database-sample-data.sql` có role mẫu khác (`HR_MANAGER`, `MANAGER`, `EMPLOYEE`), nhưng không đảm bảo đã nạp. Seeder không sửa role sẵn có. Vì vậy, test có thể báo sai khác so với workbook, đặc biệt ADMIN hiện có thể được cấp nhiều quyền hơn ma trận workbook mong đợi; đó là kết quả cần xem xét, không phải lỗi seeder.

- Tự động: truy cập anonymous; ma trận role chỉ đọc F1-F4, F6-F11, F14, F16; IDOR read (A01.2.1, A01.2.3, A01.2.4, A01.2.6); manager scope (A01.7.1); role/header spoofing (A01.8.5); profile và user-account read (A01.11.1, A01.11.3).
- Setup gửi POST chỉ tới login và (khi cần) refresh token; fixture discovery dùng GET. Backend seeder tạo user/role trực tiếp trong DB local khi profile được bật.
- Backend dùng `stores` cho branches, `work-shifts` cho shifts và `leave-requests` cho leaves. Hiện chưa có route `/api/v1/reports` hoặc `/api/v1/schedules` như workbook.
- Nếu login trả HTTP 500, setup hiển thị `code`/`message`; kiểm tra console backend để xem stack trace. Không chia sẻ mật khẩu, token hoặc file credentials.

## A02-A10

`npm test` chạy A01-A10:

- **A02 Misconfiguration**: actuator nhạy cảm, H2 console, file cấu hình, security headers, CORS origin lạ, TRACE và lỗi production. HTTPS chỉ được kiểm tra trên staging.
- **A03 Supply Chain**: lockfile front-end khớp dependency manifest, pin phiên bản dependency face service, tag image không dùng `latest`, container chạy non-root. Scan CVE/SBOM, quyền CI và branch protection cần pipeline/quyền repository, chưa tự động hóa.
- **A04 Cryptographic Failures**: TLS trên staging, API profile không trả password/token/secret; unit test AES-GCM và BCrypt tại `HRM_BE/src/test/java/com/hainam/worksphere/securitytest/A04CryptographicFailuresTest.java`.
- **A05 Injection**: login/search/sort với input SQL-like, chỉ request đọc hoặc login sai; kiểm tra lỗi DB và mức dữ liệu trả về.
- **A06 Insecure Design**: USER/MANAGER bị từ chối khi duyệt UUID không tồn tại; kiểm tra header rate limit bằng một lần login sai. Quy trình cần tạo/duyệt bản ghi thật không tự chạy.
- **A07 Authentication**: so sánh lỗi login tài khoản có/không tồn tại, header/token sai, query/cookie giả và JWT payload/alg bị sửa.
- **A08 Integrity**: body leave request enum sai kèm các trường server-owned phải bị validation chặn trước khi lưu.
- **A09 Logging**: kiểm tra USER/MANAGER/HR không đọc được audit log. Nội dung log, cảnh báo, audit của thao tác ghi cần quyền truy cập log/hệ thống nên để kiểm tra thủ công.
- **A10 Exceptional Conditions**: UUID sai/không tồn tại, body rỗng/JSON sai phải trả lỗi kiểm soát, không lộ stack trace.

Các testcase cần tạo/sửa/xóa bản ghi hợp lệ, upload video, thử nhiều lần đăng nhập để khóa tài khoản, giả lập outage PostgreSQL/Redis/face service, kiểm tra production infrastructure, browser cache hoặc log pipeline được đánh dấu thủ công và không nằm trong vòng `npm test` để tránh side effect.
