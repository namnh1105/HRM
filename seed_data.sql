-- ==============================================================================
-- WORKSPEHERE HRM - SEED DATA CHO CÁC TÀI KHOẢN ĐÃ CÓ SẴN TRONG DATABASE
--
-- Đặc điểm:
-- 1. TUYỆT ĐỐI KHÔNG thêm tài khoản mới vào bảng `users` hay `user_roles`.
-- 2. Tự động tìm tất cả tài khoản ĐANG CÓ SẴN trong bảng `users`:
--    - Nếu user đã có bản ghi trong `employees`: cập nhật thông tin phòng ban, chức vụ, chi nhánh.
--    - Nếu user chưa có trong `employees`: tự động tạo bản ghi `employees` gắn với `user_id` đó.
-- 3. Tạo toàn bộ dữ liệu mẫu liên quan cho các nhân viên này:
--    - Chi nhánh (stores) & Phòng ban (departments)
--    - Bổ nhiệm Trưởng phòng (departments.manager_id)
--    - Hợp đồng lao động (contracts)
--    - Bằng cấp & Chứng chỉ (degrees)
--    - Thông tin người thân / Liên hệ khẩn cấp (relatives)
--    - Danh mục Bảo hiểm & Đăng ký bảo hiểm (insurances & insurance_registrations)
--    - Ca làm việc & Phân ca (work_shifts & employee_work_shifts)
--    - Lịch sử chấm công thực tế (attendances)
--    - Đơn xin nghỉ phép đã duyệt & chờ duyệt (leave_requests)
--    - Bảng lương tháng gần nhất (payrolls)
--    - Thông báo hệ thống (notifications)
-- ==============================================================================

DO $$
DECLARE
    -- ID các Store
    v_store_hn UUID := 'a1000000-0000-0000-0000-000000000001';
    v_store_hcm UUID := 'a1000000-0000-0000-0000-000000000002';

    -- ID các Phòng ban
    v_dep_bgd UUID := 'b1000000-0000-0000-0000-000000000001';
    v_dep_hr UUID := 'b1000000-0000-0000-0000-000000000002';
    v_dep_tech UUID := 'b1000000-0000-0000-0000-000000000003';
    v_dep_sales UUID := 'b1000000-0000-0000-0000-000000000004';

    -- ID các Ca làm việc
    v_shift_hc UUID := 'f1000000-0000-0000-0000-000000000001';
    v_shift_sang UUID := 'f1000000-0000-0000-0000-000000000002';
    v_shift_chieu UUID := 'f1000000-0000-0000-0000-000000000003';

    -- ID các Bảo hiểm
    v_ins_bhxh UUID := 'e1000000-0000-0000-0000-000000000001';
    v_ins_bhyt UUID := 'e1000000-0000-0000-0000-000000000002';
    v_ins_bhtn UUID := 'e1000000-0000-0000-0000-000000000003';

    -- Biến con trỏ duyệt user
    r_user RECORD;
    v_emp_id UUID;
    v_manager_emp_id UUID := NULL;
    v_idx INT := 0;

    v_target_dep UUID;
    v_target_store UUID;
    v_position VARCHAR(100);
    v_base_salary DOUBLE PRECISION;
    v_allowance DOUBLE PRECISION;
    v_contract_type VARCHAR(20);
    v_user_count INT;
BEGIN

    -- --------------------------------------------------------------------------
    -- BƯỚC 1: TẠO STORES (NẾU CHƯA CÓ)
    -- --------------------------------------------------------------------------
    INSERT INTO stores (id, name, code, address, phone, email, is_active, is_deleted, created_at, updated_at)
    VALUES
      (v_store_hn, 'Trụ sở chính Hà Nội', 'STR_HN_HQ', 'Tòa nhà Worksphere, 102 Cầu Giấy, Q. Cầu Giấy, Hà Nội', '02438889999', 'hanoi@worksphere.com', true, false, NOW(), NOW()),
      (v_store_hcm, 'Chi nhánh TP. Hồ Chí Minh', 'STR_HCM_BR', 'Tầng 5, Tòa nhà Bitexco, 45 Lê Duẩn, Quận 1, TP. HCM', '02839998888', 'hcm@worksphere.com', true, false, NOW(), NOW())
    ON CONFLICT (code) DO NOTHING;

    -- --------------------------------------------------------------------------
    -- BƯỚC 2: TẠO DEPARTMENTS (NẾU CHƯA CÓ)
    -- --------------------------------------------------------------------------
    INSERT INTO departments (id, name, code, description, phone, email, store_id, is_active, is_deleted, created_at, updated_at)
    VALUES
      (v_dep_bgd, 'Ban Giám Đốc', 'DEP_BGD', 'Ban lãnh đạo điều hành chiến lược', '02438880001', 'bgd@worksphere.com', v_store_hn, true, false, NOW(), NOW()),
      (v_dep_hr, 'Phòng Nhân Sự (HR)', 'DEP_HR', 'Quản lý tuyển dụng, chế độ, tiền lương', '02438880002', 'hr.dept@worksphere.com', v_store_hn, true, false, NOW(), NOW()),
      (v_dep_tech, 'Phòng Kỹ Thuật & Công Nghệ', 'DEP_TECH', 'Phát triển phần mềm & vận hành IT', '02438880003', 'tech.dept@worksphere.com', v_store_hn, true, false, NOW(), NOW()),
      (v_dep_sales, 'Phòng Kinh Doanh & Tiếp Thị', 'DEP_SALES', 'Phát triển thị trường và bán hàng', '02839990004', 'sales.dept@worksphere.com', v_store_hcm, true, false, NOW(), NOW())
    ON CONFLICT (code) DO NOTHING;

    -- --------------------------------------------------------------------------
    -- BƯỚC 3: TẠO DANH MỤC BẢO HIỂM (INSURANCES)
    -- --------------------------------------------------------------------------
    INSERT INTO insurances (id, code, name, insurance_type, provider, employee_rate, employer_rate, description, is_active, is_deleted, created_at, updated_at)
    VALUES
      (v_ins_bhxh, 'BHXH', 'Bảo hiểm xã hội bắt buộc', 'SOCIAL', 'BHXH TP. Hà Nội', 0.08, 0.175, 'Chế độ hưu trí, thai sản, ốm đau', true, false, NOW(), NOW()),
      (v_ins_bhyt, 'BHYT', 'Bảo hiểm y tế', 'HEALTH', 'BHXH TP. Hà Nội', 0.015, 0.03, 'Khám chữa bệnh thẻ BHYT toàn quốc', true, false, NOW(), NOW()),
      (v_ins_bhtn, 'BHTN', 'Bảo hiểm thất nghiệp', 'UNEMPLOYMENT', 'BHXH TP. Hà Nội', 0.01, 0.01, 'Trợ cấp thất nghiệp', true, false, NOW(), NOW())
    ON CONFLICT (code) DO NOTHING;

    -- --------------------------------------------------------------------------
    -- BƯỚC 4: TẠO CA LÀM VIỆC (WORK_SHIFTS)
    -- --------------------------------------------------------------------------
    INSERT INTO work_shifts (id, name, code, start_time, end_time, break_duration, total_hours, description, is_active, is_night_shift, store_id, is_deleted, created_at, updated_at)
    VALUES
      (v_shift_hc, 'Ca Hành Chính', 'SHIFT_HC', '08:00:00', '17:30:00', 1.5, 8.0, 'Ca văn phòng tiêu chuẩn từ Thứ 2 đến Thứ 6', true, false, v_store_hn, false, NOW(), NOW()),
      (v_shift_sang, 'Ca Sáng', 'SHIFT_SANG', '08:00:00', '12:00:00', 0.0, 4.0, 'Ca làm việc buổi sáng', true, false, v_store_hn, false, NOW(), NOW()),
      (v_shift_chieu, 'Ca Chiều', 'SHIFT_CHIEU', '13:30:00', '17:30:00', 0.0, 4.0, 'Ca làm việc buổi chiều', true, false, v_store_hn, false, NOW(), NOW())
    ON CONFLICT (code) DO NOTHING;

    -- --------------------------------------------------------------------------
    -- BƯỚC 5: DUYỆT TỪNG TÀI KHOẢN TRONG BẢNG `users` ĐỂ LIÊN KẾT DATA
    -- --------------------------------------------------------------------------
    SELECT COUNT(*) INTO v_user_count FROM users WHERE is_deleted = false;
    RAISE NOTICE 'Bắt đầu nạp dữ liệu liên kết cho % tài khoản hiện có trong database...', v_user_count;

    FOR r_user IN
        SELECT id, email, created_at FROM users
        WHERE is_deleted = false
        ORDER BY created_at ASC
    LOOP
        v_idx := v_idx + 1;

        -- Phân phối chức vụ & phòng ban theo thứ tự tài khoản
        IF v_idx = 1 THEN
            v_target_dep := v_dep_bgd;
            v_target_store := v_store_hn;
            v_position := 'Tổng Giám Đốc / Điều Hành';
            v_base_salary := 40000000;
            v_allowance := 8000000;
            v_contract_type := 'INDEFINITE_TERM';
        ELSIF v_idx = 2 THEN
            v_target_dep := v_dep_hr;
            v_target_store := v_store_hn;
            v_position := 'Trưởng Phòng Nhân Sự';
            v_base_salary := 25000000;
            v_allowance := 3000000;
            v_contract_type := 'INDEFINITE_TERM';
        ELSIF v_idx = 3 THEN
            v_target_dep := v_dep_tech;
            v_target_store := v_store_hn;
            v_position := 'Trưởng Phòng Kỹ Thuật';
            v_base_salary := 30000000;
            v_allowance := 5000000;
            v_contract_type := 'INDEFINITE_TERM';
        ELSIF v_idx = 4 THEN
            v_target_dep := v_dep_tech;
            v_target_store := v_store_hn;
            v_position := 'Kỹ Sư Phần Mềm Senior';
            v_base_salary := 22000000;
            v_allowance := 2000000;
            v_contract_type := 'DEFINITE_TERM';
        ELSIF v_idx = 5 THEN
            v_target_dep := v_dep_sales;
            v_target_store := v_store_hcm;
            v_position := 'Chuyên Viên Kinh Doanh';
            v_base_salary := 15000000;
            v_allowance := 1500000;
            v_contract_type := 'PROBATION';
        ELSE
            v_target_dep := v_dep_tech;
            v_target_store := v_store_hn;
            v_position := 'Nhân Viên Kỹ Thuật';
            v_base_salary := 18000000;
            v_allowance := 1000000;
            v_contract_type := 'DEFINITE_TERM';
        END IF;

        -- 5.1. Tìm hoặc tạo bản ghi nhân viên (Employee) tương ứng với User này
        SELECT id INTO v_emp_id FROM employees WHERE user_id = r_user.id LIMIT 1;

        IF v_emp_id IS NULL THEN
            -- User chưa có employee -> Tạo mới
            v_emp_id := gen_random_uuid();
            INSERT INTO employees (
                id, employee_code, user_id, first_name, last_name, full_name, email, phone,
                date_of_birth, gender, permanent_address, current_address, department_id, store_id,
                position, join_date, employment_status, is_deleted, created_at, updated_at
            )
            VALUES (
                v_emp_id,
                'NV' || lpad(v_idx::text, 3, '0'),
                r_user.id,
                'User ' || v_idx,
                'Nhân viên',
                'Nhân viên ' || split_part(r_user.email, '@', 1),
                r_user.email,
                '09' || lpad((10000000 + v_idx)::text, 8, '0'),
                '1992-06-15'::date,
                CASE WHEN (v_idx % 2 = 0) THEN 'FEMALE' ELSE 'MALE' END,
                'Hà Nội, Việt Nam',
                'Hà Nội, Việt Nam',
                v_target_dep,
                v_target_store,
                v_position,
                '2022-01-15'::date,
                'ACTIVE',
                false,
                NOW(),
                NOW()
            );
        ELSE
            -- User đã có employee -> Cập nhật thông tin phòng ban, chi nhánh, chức danh còn thiếu
            UPDATE employees
            SET department_id = COALESCE(department_id, v_target_dep),
                store_id = COALESCE(store_id, v_target_store),
                position = COALESCE(position, v_position),
                employment_status = 'ACTIVE',
                join_date = COALESCE(join_date, '2022-01-15'::date),
                employee_code = COALESCE(employee_code, 'NV' || lpad(v_idx::text, 3, '0'))
            WHERE id = v_emp_id;
        END IF;

        -- Ghi nhớ employee đầu tiên làm Người duyệt / Trưởng phòng
        IF v_manager_emp_id IS NULL THEN
            v_manager_emp_id := v_emp_id;
        END IF;

        -- 5.2. HỢP ĐỒNG LAO ĐỘNG (CONTRACTS)
        IF NOT EXISTS (SELECT 1 FROM contracts WHERE employee_id = v_emp_id) THEN
            INSERT INTO contracts (
                id, employee_id, contract_type, start_date, end_date, signing_date,
                base_salary, salary_coefficient, allowance, status, note, is_deleted, created_at, updated_at
            )
            VALUES (
                gen_random_uuid(), v_emp_id, v_contract_type, '2024-01-01',
                CASE WHEN v_contract_type = 'DEFINITE_TERM' THEN '2026-01-01'::date ELSE NULL END,
                '2023-12-25', v_base_salary, 1.1, v_allowance, 'ACTIVE', 'Hợp đồng lao động chính thức',
                false, NOW(), NOW()
            );
        END IF;

        -- 5.3. BẰNG CẤP & CHỨNG CHỈ (DEGREES)
        IF NOT EXISTS (SELECT 1 FROM degrees WHERE employee_id = v_emp_id) THEN
            INSERT INTO degrees (
                id, employee_id, degree_name, degree_level, major, institution, graduation_date, gpa, is_deleted, created_at, updated_at
            )
            VALUES (
                gen_random_uuid(), v_emp_id, 'Cử Nhân Đại Học', 'BACHELOR', 'Công Nghệ Thông Tin / Quản Trị',
                'Đại Học Quốc Gia Hà Nội', '2016-06-30', 3.45, false, NOW(), NOW()
            );
        END IF;

        -- 5.4. NGƯỜI THÂN KHẨN CẤP (RELATIVES)
        IF NOT EXISTS (SELECT 1 FROM relatives WHERE employee_id = v_emp_id) THEN
            INSERT INTO relatives (
                id, employee_id, full_name, relationship, date_of_birth, phone, occupation, address, is_emergency_contact, is_deleted, created_at, updated_at
            )
            VALUES (
                gen_random_uuid(), v_emp_id, 'Người thân của NV ' || v_idx, 'MOTHER', '1968-05-10',
                '0988776655', 'Hưu trí', 'Hà Nội', true, false, NOW(), NOW()
            );
        END IF;

        -- 5.5. ĐĂNG KÝ BẢO HIỂM (INSURANCE_REGISTRATIONS)
        IF NOT EXISTS (SELECT 1 FROM insurance_registrations WHERE employee_id = v_emp_id) THEN
            INSERT INTO insurance_registrations (
                id, employee_id, insurance_id, registration_number, start_date, status, is_deleted, created_at, updated_at
            )
            VALUES (
                gen_random_uuid(), v_emp_id, v_ins_bhxh, 'BHXH-' || lpad(v_idx::text, 6, '0'),
                '2022-02-01', 'ACTIVE', false, NOW(), NOW()
            );
        END IF;

        -- 5.6. PHÂN CA LÀM VIỆC (EMPLOYEE_WORK_SHIFTS) CHO TUẦN GẦN NHẤT
        IF NOT EXISTS (SELECT 1 FROM employee_work_shifts WHERE employee_id = v_emp_id AND "date" = (CURRENT_DATE - INTERVAL '1 day')) THEN
            INSERT INTO employee_work_shifts (id, employee_id, work_shift_id, "date", is_deleted, created_at, updated_at)
            VALUES
                (gen_random_uuid(), v_emp_id, v_shift_hc, CURRENT_DATE - INTERVAL '3 days', false, NOW(), NOW()),
                (gen_random_uuid(), v_emp_id, v_shift_hc, CURRENT_DATE - INTERVAL '2 days', false, NOW(), NOW()),
                (gen_random_uuid(), v_emp_id, v_shift_hc, CURRENT_DATE - INTERVAL '1 day', false, NOW(), NOW()),
                (gen_random_uuid(), v_emp_id, v_shift_hc, CURRENT_DATE, false, NOW(), NOW());
        END IF;

        -- 5.7. LỊCH SỬ CHẤM CÔNG (ATTENDANCES)
        IF NOT EXISTS (SELECT 1 FROM attendances WHERE employee_id = v_emp_id AND work_date = (CURRENT_DATE - INTERVAL '1 day')) THEN
            -- Ngày hôm kia: Đi làm đúng giờ
            INSERT INTO attendances (
                id, employee_id, work_date, check_in_time, check_out_time, check_in_ip, check_out_ip,
                status, working_hours, overtime_hours, late_minutes, early_leave_minutes, note,
                work_shift_id, store_id, is_deleted, created_at, updated_at
            )
            VALUES (
                gen_random_uuid(), v_emp_id, CURRENT_DATE - INTERVAL '2 days', '07:55:00', '17:35:00',
                '192.168.1.100', '192.168.1.100', 'PRESENT', 8.0, 0.0, 0, 0, 'Chấm công Mobile App',
                v_shift_hc, v_target_store, false, NOW(), NOW()
            );

            -- Ngày hôm qua: Đi muộn 15 phút
            INSERT INTO attendances (
                id, employee_id, work_date, check_in_time, check_out_time, check_in_ip, check_out_ip,
                status, working_hours, overtime_hours, late_minutes, early_leave_minutes, note,
                work_shift_id, store_id, is_deleted, created_at, updated_at
            )
            VALUES (
                gen_random_uuid(), v_emp_id, CURRENT_DATE - INTERVAL '1 day', '08:15:00', '17:30:00',
                '192.168.1.100', '192.168.1.100', 'LATE', 7.75, 0.0, 15, 0, 'Đi muộn do kẹt xe',
                v_shift_hc, v_target_store, false, NOW(), NOW()
            );

            -- Ngày hôm nay: Đã Check-in buổi sáng
            INSERT INTO attendances (
                id, employee_id, work_date, check_in_time, check_out_time, check_in_ip, check_out_ip,
                status, working_hours, overtime_hours, late_minutes, early_leave_minutes, note,
                work_shift_id, store_id, is_deleted, created_at, updated_at
            )
            VALUES (
                gen_random_uuid(), v_emp_id, CURRENT_DATE, '07:58:00', NULL,
                '192.168.1.100', NULL, 'PRESENT', 4.0, 0.0, 0, 0, 'Đã check-in ca sáng',
                v_shift_hc, v_target_store, false, NOW(), NOW()
            );
        END IF;

        -- 5.8. ĐƠN NGHỈ PHÉP (LEAVE_REQUESTS)
        IF NOT EXISTS (SELECT 1 FROM leave_requests WHERE employee_id = v_emp_id) THEN
            -- 1 đơn đã được duyệt
            INSERT INTO leave_requests (
                id, employee_id, leave_type, start_date, end_date, total_days, reason,
                status, approver_id, approved_at, approver_comment, is_deleted, created_at, updated_at
            )
            VALUES (
                gen_random_uuid(), v_emp_id, 'ANNUAL_LEAVE', CURRENT_DATE - INTERVAL '10 days', CURRENT_DATE - INTERVAL '10 days', 1.0,
                'Nghỉ giải quyết việc gia đình cá nhân', 'APPROVED', COALESCE(v_manager_emp_id, v_emp_id),
                NOW() - INTERVAL '9 days', 'Đồng ý phê duyệt.', false, NOW() - INTERVAL '10 days', NOW() - INTERVAL '9 days'
            );

            -- 1 đơn đang chờ duyệt vào tuần tới
            INSERT INTO leave_requests (
                id, employee_id, leave_type, start_date, end_date, total_days, reason,
                status, approver_id, approved_at, approver_comment, is_deleted, created_at, updated_at
            )
            VALUES (
                gen_random_uuid(), v_emp_id, 'PERSONAL_LEAVE', CURRENT_DATE + INTERVAL '7 days', CURRENT_DATE + INTERVAL '7 days', 1.0,
                'Nghỉ việc riêng có kế hoạch', 'PENDING', COALESCE(v_manager_emp_id, v_emp_id),
                NULL, NULL, false, NOW(), NOW()
            );
        END IF;

        -- 5.9. BẢNG LƯƠNG (PAYROLLS) THÁNG 10/2026
        IF NOT EXISTS (SELECT 1 FROM payrolls WHERE employee_id = v_emp_id AND "month" = 10 AND "year" = 2026) THEN
            INSERT INTO payrolls (
                id, employee_id, "month", "year", base_salary, salary_coefficient, working_days, actual_working_days,
                working_hours, overtime_hours, overtime_pay, allowance, bonus,
                social_insurance, health_insurance, unemployment_insurance, personal_income_tax,
                late_penalty, late_count, total_deductions, total_income, net_salary,
                status, note, payment_date, is_deleted, created_at, updated_at
            )
            VALUES (
                gen_random_uuid(), v_emp_id, 10, 2026, v_base_salary, 1.1, 22, 21,
                168.0, 4.0, 600000, v_allowance, 1000000,
                ROUND((v_base_salary * 0.08)::numeric, 0),
                ROUND((v_base_salary * 0.015)::numeric, 0),
                ROUND((v_base_salary * 0.01)::numeric, 0),
                500000, 100000, 1,
                ROUND((v_base_salary * 0.105 + 600000)::numeric, 0),
                v_base_salary + v_allowance + 1600000,
                v_base_salary + v_allowance + 1600000 - ROUND((v_base_salary * 0.105 + 600000)::numeric, 0),
                'PAID', 'Đã thanh toán chuyển khoản lương Tháng 10/2026', CURRENT_DATE - INTERVAL '5 days',
                false, NOW(), NOW()
            );
        END IF;

        -- 5.10. THÔNG BÁO (NOTIFICATIONS) GỬI TỚI TÀI KHOẢN NÀY
        INSERT INTO notifications (id, user_id, type, title, message, is_read, created_at)
        VALUES
          (gen_random_uuid(), r_user.id, 'LEAVE_APPROVED', 'Đơn xin nghỉ phép đã được duyệt',
           'Đơn xin nghỉ phép của bạn đã được quản lý phê duyệt.', false, NOW() - INTERVAL '9 days'),
          (gen_random_uuid(), r_user.id, 'SALARY', 'Thông báo chi trả lương Tháng 10/2026',
           'Bảng lương tháng 10/2026 của bạn đã được quyết toán và chi trả thành công.', false, NOW() - INTERVAL '5 days'),
          (gen_random_uuid(), r_user.id, 'SYSTEM', 'Chào mừng thành viên hệ thống',
           'Chào mừng bạn đến với hệ sinh thái Worksphere HRM. Dữ liệu hồ sơ của bạn đã sẵn sàng.', true, NOW() - INTERVAL '20 days');

    END LOOP;

    -- --------------------------------------------------------------------------
    -- BƯỚC 6: CẬP NHẬT TRƯỞNG PHÒNG CHO CÁC PHÒNG BAN
    -- --------------------------------------------------------------------------
    IF v_manager_emp_id IS NOT NULL THEN
        UPDATE departments SET manager_id = v_manager_emp_id WHERE manager_id IS NULL;
    END IF;

    RAISE NOTICE 'Hoàn tất nạp dữ liệu mẫu! Tất cả % tài khoản hiện có đã được liên kết đầy đủ hồ sơ, chấm công, bảng lương, nghỉ phép.', v_idx;

END $$;
