# HRM Integration Tests

Bộ kiểm thử tích hợp tự động bằng **Playwright + TypeScript**, tổ chức theo kiến trúc phân lớp (`src/` dùng chung + `tests/` chia 3 nhóm tích hợp).

## Cấu trúc thư mục

```text
tests/integration-test/
├── src/
│   ├── api/            # 7 API Clients (Auth, Attendance, Employee, Contract, Shift, Leave, Payroll)
│   ├── pages/          # 7 Page Objects cho các màn hình Web
│   ├── components/     # DataTable, ConfirmDialog, Toast, Sidebar
│   ├── fixtures/       # test.fixture.ts (test, hrTest), auth.fixture.ts
│   ├── data/           # Dữ liệu kiểm thử (auth.data.ts, payroll.data.ts)
│   ├── types/          # Kiểu dữ liệu TypeScript dùng chung
│   ├── utils/          # generate-data, date-helper, file-helper, location-helper
│   └── constants/      # endpoints.ts, roles.ts, messages.ts
├── test-assets/        # File mẫu (contracts/sample-contract.pdf, faces/)
└── tests/
    ├── auth.setup.ts   # Đăng nhập 1 lần lưu .auth/ tránh rate-limit
    ├── client-server/  # Nhóm 1: Tích hợp API Client & Server (TC01 - TC07, 28 file, 82 TC)
    ├── backend-db/     # Nhóm 2: Tích hợp nội bộ Backend & CSDL (TC08 - ...)
    └── third-party/    # Nhóm 3: Tích hợp dịch vụ bên thứ 3 (... - TC13)
```

## Chạy test

```powershell
cd HRM_BE\src\test\integration

# Chạy theo từng nhóm tích hợp
npm run test:client-server
npm run test:backend-db
npm run test:third-party

# Chạy theo từng module trong client-server
npm run test:auth
npm run test:attendance
npm run test:employees
npm run test:contracts
npm run test:shifts
npm run test:leaves
npm run test:payroll

# Xem báo cáo HTML
npm run report
```
