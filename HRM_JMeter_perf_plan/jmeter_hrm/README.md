# Kiểm thử hiệu năng HRM bằng JMeter (theo mục 2 "Kịch bản tải")

Mỗi loại test (Smoke, Load, Stress, Spike) là một file `.jmx`, và **cả 4 file đều chứa đủ 7 giao dịch** theo tỷ lệ hỗn hợp trong kế hoạch.
Như vậy mỗi giao dịch đều được chạy ở cả 4 loại test.

## 1. Giao dịch và API được gọi

| Mã | Giao dịch | Tỷ lệ | Tài khoản | API (đều có tiền tố `/api/v1`) |
|---|---|---|---|---|
| LOGIN | Đăng nhập | 15% | nhân viên | `POST /auth/login` rồi `GET /employees/me` |
| ATT | Chấm công (**tra cứu**) | 25% | nhân viên | `GET /attendances/me/today`, `GET /attendances/me/history` (30 ngày gần nhất) |
| PAY | Xem phiếu lương / hồ sơ | 25% | nhân viên | `GET /payrolls/me`, `GET /employees/me` |
| LSUB | Gửi đơn nghỉ phép | 14% | nhân viên | `POST /leave-requests` (loại phép, ngày tương lai ngẫu nhiên) |
| LAPP | Duyệt đơn nghỉ phép | 6% | HR | `GET /leave-requests/pending` rồi `PUT /leave-requests/{id}/approve` (chọn ngẫu nhiên 1 đơn chờ duyệt) |
| SEARCH | Tìm kiếm nhân viên | 10% | HR | `GET /employees/search?keyword=...` (từ `data/keywords.csv`) |
| REPORT | Báo cáo tổng hợp | 5% | HR | `GET /payrolls/month/{m}/year/{y}`, `GET /attendances/stats`, `GET /employees/stats` |

Gửi + duyệt đơn cộng lại là 20% như kế hoạch. Think time ngẫu nhiên 3–10 giây trước mỗi thao tác (đổi bằng `-Jthink_min=3000 -Jthink_range=7000`).
Mỗi VU đăng nhập 1 lần (nhãn `SETUP.1`) rồi dùng lại token. Riêng LOGIN đăng nhập lặp lại ở mỗi vòng.

### Hai chỗ khác với kế hoạch (vì backend hiện tại)
1. **Chấm công**: `POST /attendances/check-in` và `check-out` bắt buộc ảnh khuôn mặt, mà bạn đã yêu cầu không đụng nhận diện khuôn mặt. Nên "Chấm công" ở đây là **tra cứu chấm công**, không phải ghi check-in/out.
2. **Xuất báo cáo (Excel/PDF)**: backend chưa có API xuất file. "Báo cáo" ở đây là 3 API tổng hợp nặng nhất (bảng lương cả tháng + thống kê). Khi có API xuất báo cáo, thêm vào `tx_body("REPORT")` trong `tools/generate_jmx.py`.

## 2. Mô hình tải của từng loại test

| Loại | File | Mô hình |
|---|---|---|
| Smoke | `HRM_1_smoke.jmx` | 9 VU (đủ 7 giao dịch), ramp 30 giây, chạy 5 phút |
| Load | `HRM_2_load.jmx` | tải đỉnh 752 VU: ramp-up 20 phút, giữ 60 phút (tổng ~80 phút) |
| Stress | `HRM_3_stress.jmx` | +250 VU mỗi 5 phút (250 → 1.500 VU = 2 × đỉnh), tổng 30 phút |
| Spike | `HRM_4_spike.jmx` | nền 52 VU; phút thứ 3 vọt lên 600 VU trong 90 giây, giữ 3 phút rồi rút về nền; tổng 10 phút |

Chỉnh nhanh khi chạy thử: Load `-Jramp=60 -Jsteady=120`; Stress `-Jstep=60 -Jstep_ramp=20`; Spike `-Jtotal=300 -Jspike_at=60 -Jspike_hold=60`.
Muốn đổi số VU hoặc tỷ lệ: sửa đầu file `tools/generate_jmx.py` rồi chạy lại `python tools/generate_jmx.py .`.

Giới hạn: JMeter gốc không có ramp-down từng bước. Khi hết thời gian, tất cả VU của nhóm dừng cùng lúc (ở Spike, đợt đột biến rút đột ngột, đúng bản chất spike).
Nếu cần ramp-down 5–10 phút ở Load, dùng plugin "Ultimate Thread Group".

## 3. Chuẩn bị trước khi chạy

1. **Cài** Java 17+ và JMeter 5.6+ (kiểm tra `jmeter -v`).
2. **Tạo tài khoản**: mỗi VU dùng tài khoản riêng theo quy ước
   - nhân viên: `perf.emp0001@hrm.test` … `perf.emp1185@hrm.test`
   - HR (duyệt đơn, tìm kiếm, báo cáo): `perf.hr0001@hrm.test` … `perf.hr0315@hrm.test`
   - mật khẩu mặc định `Perf@12345`.

   Danh sách đầy đủ ở `data/accounts_to_create.csv` (1.500 dòng, đủ cho Stress). Mỗi tài khoản cần gắn với 1 hồ sơ nhân viên, và tài khoản HR cần các quyền `VIEW_EMPLOYEE`, `VIEW_PAYROLL`, `APPROVE_LEAVE_REQUEST`, `VIEW_ATTENDANCE`.
   Đổi quy ước bằng `-Jemp_prefix=... -Jhr_prefix=... -Jacct_domain=... -Jacct_password=...`.
   Chạy Smoke chỉ cần các tài khoản đầu danh sách mỗi nhóm.
3. **Tắt rate limit khi test**: backend có bộ giới hạn (`RATE_LIMIT_ENABLED`). Mặc định trong `application.properties` là tắt (`false`). Nếu server bạn bật thì máy tải sẽ bị chặn/ban IP, nên đặt `RATE_LIMIT_ENABLED=false` trên môi trường test.
4. **Dữ liệu và môi trường**: nạp dữ liệu 5.000–10.000 nhân viên, lịch sử chấm công, 24+ kỳ lương như mục 3–4 của kế hoạch.
   Không chạy trên server dùng chung với test Playwright (136.85.82.55) nếu chưa được đồng ý, vì tải 1.500 VU có thể làm nghẽn.

## 4. Cách chạy (Windows)

```
cd jmeter_hrm
run_all.bat
```

`run_all.bat` mặc định chạy Smoke; các lệnh Load/Stress/Spike nằm sẵn ở dạng chú thích, bỏ `REM` để chạy.
Đổi server: sửa `HOST`, `PORT`, `PROTO` ở đầu file (mặc định `localhost:8080`). Chạy tay một file:

```
jmeter -n -t HRM_2_load.jmx -Jhost=localhost -Jport=8080 -l results\load.jtl -e -o results\load_report
```

Với tải cao, chạy phân tán nhiều máy JMeter, không chạy bằng GUI.

## 5. Chấm kết quả theo ngưỡng mục 5

```
python tools\check_thresholds.py results\load.jtl --throughput
python tools\check_thresholds.py results\stress.jtl --timeline results\stress_timeline.csv
```

Script so p95, tỷ lệ lỗi, thông lượng với bảng ngưỡng của kế hoạch (Đăng nhập ≤2 s / 20 req/s / <0,5%; Chấm công ≤1 s / 50 req/s / <0,1%; ...) và in PASS/FAIL cho từng giao dịch.
`--timeline` ghi p95 và lỗi theo từng phút để xác định **điểm gãy** của Stress. Báo cáo HTML nằm ở `results\*_report\index.html`.

**Lưu ý về thông lượng**: với think time 3–10 giây (trung bình ~6,5 giây), 752 VU chỉ tạo khoảng 17 req/s cho giao dịch đăng nhập và 29 req/s cho chấm công (tính tất cả request của giao dịch),
thấp hơn ngưỡng 20 và 50 req/s trong kế hoạch. Nên chỉ coi FAIL thông lượng là do mô hình tải khi p95 và lỗi vẫn đạt. Muốn kiểm đúng ngưỡng thông lượng, giảm think time hoặc tăng VU.
Tính "Tính lương batch 5.000 người ≤ 30 phút" chưa nằm trong các file này (kế hoạch xếp vào chỉ số riêng, không thuộc mục 2).

## 6. Trạng thái kiểm tra

JMeter không có trong môi trường tạo file nên các file `.jmx` **chưa được chạy thử**. Đã kiểm tra: XML hợp lệ, số VU từng giao dịch đúng tỷ lệ, `check_thresholds.py` chạy đúng trên dữ liệu giả.
Hãy chạy Smoke trước để xác nhận đăng nhập và các API trả 200/201 trước khi chạy Load.
