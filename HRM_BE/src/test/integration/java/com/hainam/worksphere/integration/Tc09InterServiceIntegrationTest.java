package com.hainam.worksphere.integration;

import com.hainam.worksphere.attendance.domain.Attendance;
import com.hainam.worksphere.attendance.domain.AttendanceStatus;
import com.hainam.worksphere.contract.domain.Contract;
import com.hainam.worksphere.contract.domain.ContractStatus;
import com.hainam.worksphere.contract.domain.ContractType;
import com.hainam.worksphere.department.domain.Department;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.leave.domain.LeaveRequest;
import com.hainam.worksphere.leave.domain.LeaveRequestStatus;
import com.hainam.worksphere.leave.domain.LeaveType;
import com.hainam.worksphere.notification.domain.Notification;
import com.hainam.worksphere.notification.domain.NotificationType;
import com.hainam.worksphere.payroll.domain.Payroll;
import com.hainam.worksphere.store.domain.Store;
import com.hainam.worksphere.user.domain.User;
import com.hainam.worksphere.workshift.domain.EmployeeWorkShift;
import com.hainam.worksphere.workshift.domain.WorkShift;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Tag("integration-tc08-tc13")
@DisplayName("TC09 - Tích hợp Giao tiếp Liên Service (Inter-Service Integration)")
class Tc09InterServiceIntegrationTest extends BaseBackendIntegrationTest {

    private AuthContext hrAuth;
    private Store store;
    private Department dept;
    private WorkShift standardShift;

    @BeforeEach
    void setUp() {
        cleanDomainData();
        hrAuth = createAuthenticatedHrAdmin("tc09_" + UUID.randomUUID().toString().substring(0, 6));
        store = createStore("ST_TC09", "Chi nhanh TC09");
        dept = createDepartment("DEP_TC09", "Phong Kinh Doanh", store);
        standardShift = workShiftRepository.save(WorkShift.builder()
                .code("WS_TC09")
                .name("Ca Chuan TC09")
                .startTime(LocalTime.of(8, 0))
                .endTime(LocalTime.of(17, 0))
                .store(store)
                .isActive(true)
                .isDeleted(false)
                .build());
    }

    @Test
    @DisplayName("TC09.1.1 - Tích hợp số ngày công thực tế (22 ca PRESENT) từ Attendance sang tính lương trong Payroll")
    void tc09_1_1_attendancePresentShiftsIntegratedIntoPayrollActualWorkingDays() throws Exception {
        Employee empA = createStandaloneEmployee("EMP_0911", "empa0911@hrm.com", dept, store);
        contractRepository.save(Contract.builder()
                .employee(empA)
                .contractType(ContractType.MONTHLY)
                .startDate(LocalDate.of(2026, 1, 1))
                .baseSalary(22_000_000.0)
                .status(ContractStatus.ACTIVE)
                .isDeleted(false)
                .build());

        for (int day = 1; day <= 22; day++) {
            LocalDate workDate = LocalDate.of(2026, 10, day);
            employeeWorkShiftRepository.save(EmployeeWorkShift.builder()
                    .employee(empA)
                    .workShift(standardShift)
                    .date(workDate)
                    .isDeleted(false)
                    .build());
            attendanceRepository.save(Attendance.builder()
                    .employee(empA)
                    .workDate(workDate)
                    .checkInTime(LocalTime.of(8, 0))
                    .checkOutTime(LocalTime.of(17, 0))
                    .workingHours(8.0)
                    .status(AttendanceStatus.PRESENT)
                    .workShift(standardShift)
                    .store(store)
                    .isDeleted(false)
                    .build());
        }

        String payload = objectMapper.writeValueAsString(Map.of(
                "month", 10,
                "year", 2026,
                "overwriteExisting", true
        ));

        mockMvc.perform(post("/api/v1/payrolls/auto-generate")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        Payroll saved = payrollRepository.findActiveByEmployeeIdAndMonthAndYear(empA.getId(), 10, 2026).orElseThrow();
        assertThat(saved.getActualWorkingDays()).isEqualTo(22);
        assertThat(saved.getNetSalary()).isCloseTo(22_000_000.0, within(0.01));
    }

    @Test
    @DisplayName("TC09.1.2 - Tích hợp tổng số phút (45p) và số lần đi muộn (3 lần) từ Attendance sang tiền phạt lương")
    void tc09_1_2_lateCountAndLateMinutesIntegratedIntoPayrollLatePenalty() throws Exception {
        Employee empB = createStandaloneEmployee("EMP_0912", "empb0912@hrm.com", dept, store);
        contractRepository.save(Contract.builder()
                .employee(empB)
                .contractType(ContractType.DEFINITE_TERM)
                .startDate(LocalDate.of(2026, 1, 1))
                .baseSalary(500_000.0)
                .status(ContractStatus.ACTIVE)
                .isDeleted(false)
                .build());

        int[] lateMinutesPerDay = {15, 15, 15}; // Tổng 45 phút trên 3 ca muộn
        for (int i = 0; i < 3; i++) {
            LocalDate workDate = LocalDate.of(2026, 10, i + 1);
            attendanceRepository.save(Attendance.builder()
                    .employee(empB)
                    .workDate(workDate)
                    .checkInTime(LocalTime.of(8, 15))
                    .checkOutTime(LocalTime.of(17, 0))
                    .workingHours(7.75)
                    .lateMinutes(lateMinutesPerDay[i])
                    .status(AttendanceStatus.LATE)
                    .workShift(standardShift)
                    .store(store)
                    .isDeleted(false)
                    .build());
        }

        long sumLateMinutes = attendanceRepository.sumLateMinutesByEmployeeIdAndWorkDateBetween(
                empB.getId(), LocalDate.of(2026, 10, 1), LocalDate.of(2026, 10, 31)
        );
        assertThat(sumLateMinutes).isEqualTo(45L);

        String payload = objectMapper.writeValueAsString(Map.of(
                "month", 10,
                "year", 2026,
                "latePenaltyPerShift", 50000.0,
                "overwriteExisting", true
        ));

        mockMvc.perform(post("/api/v1/payrolls/auto-generate")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk());

        Payroll saved = payrollRepository.findActiveByEmployeeIdAndMonthAndYear(empB.getId(), 10, 2026).orElseThrow();
        assertThat(saved.getLateCount()).isEqualTo(3);
        assertThat(saved.getLatePenalty()).isCloseTo(150_000.0, within(0.01));
    }

    @Test
    @DisplayName("TC09.1.3 - Tự động bỏ qua nhân viên không có lịch phân ca và không có lượt chấm công nào")
    void tc09_1_3_skipEmployeeWithZeroScheduledShiftsAndZeroAttendances() throws Exception {
        // Nhân viên A có công để batch không rỗng
        Employee empActive = createStandaloneEmployee("EMP_0913_A", "empa0913@hrm.com", dept, store);
        contractRepository.save(Contract.builder()
                .employee(empActive)
                .contractType(ContractType.MONTHLY)
                .startDate(LocalDate.of(2026, 1, 1))
                .baseSalary(15_000_000.0)
                .status(ContractStatus.ACTIVE)
                .isDeleted(false)
                .build());
        attendanceRepository.save(Attendance.builder()
                .employee(empActive)
                .workDate(LocalDate.of(2026, 10, 2))
                .checkInTime(LocalTime.of(8, 0))
                .checkOutTime(LocalTime.of(17, 0))
                .workingHours(8.0)
                .status(AttendanceStatus.PRESENT)
                .isDeleted(false)
                .build());

        // Nhân viên C có hợp đồng ACTIVE nhưng 0 lịch ca & 0 chấm công trong tháng 10/2026
        Employee empC = createStandaloneEmployee("EMP_0913_C", "empc0913@hrm.com", dept, store);
        contractRepository.save(Contract.builder()
                .employee(empC)
                .contractType(ContractType.MONTHLY)
                .startDate(LocalDate.of(2026, 1, 1))
                .baseSalary(15_000_000.0)
                .status(ContractStatus.ACTIVE)
                .isDeleted(false)
                .build());

        String payload = objectMapper.writeValueAsString(Map.of(
                "month", 10,
                "year", 2026,
                "overwriteExisting", true
        ));

        mockMvc.perform(post("/api/v1/payrolls/auto-generate")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk());

        assertThat(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(empActive.getId(), 10, 2026)).isPresent();
        assertThat(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(empC.getId(), 10, 2026)).isEmpty();
    }

    @Test
    @DisplayName("TC09.2.1 - Tích hợp đơn nghỉ phép APPROVED (2 ngày) cộng dồn vào 20 ngày đi làm nhận đủ lương 22 ngày công chuẩn")
    void tc09_2_1_approvedLeaveDaysAddedToPresentDaysForFull22DaySalary() throws Exception {
        Employee emp = createStandaloneEmployee("EMP_0921", "emp0921@hrm.com", dept, store);
        contractRepository.save(Contract.builder()
                .employee(emp)
                .contractType(ContractType.MONTHLY)
                .startDate(LocalDate.of(2026, 1, 1))
                .baseSalary(22_000_000.0)
                .status(ContractStatus.ACTIVE)
                .isDeleted(false)
                .build());

        // 22 ca phân công chuẩn trong tháng 10/2026, đi làm thực tế 20 ngày (1..20)
        for (int day = 1; day <= 22; day++) {
            LocalDate date = LocalDate.of(2026, 10, day);
            employeeWorkShiftRepository.save(EmployeeWorkShift.builder()
                    .employee(emp)
                    .workShift(standardShift)
                    .date(date)
                    .isDeleted(false)
                    .build());
            if (day <= 20) {
                attendanceRepository.save(Attendance.builder()
                        .employee(emp)
                        .workDate(date)
                        .checkInTime(LocalTime.of(8, 0))
                        .checkOutTime(LocalTime.of(17, 0))
                        .workingHours(8.0)
                        .status(AttendanceStatus.PRESENT)
                        .isDeleted(false)
                        .build());
            }
        }

        // 2 ngày nghỉ phép năm đã được duyệt (21..22/10/2026)
        leaveRequestRepository.save(LeaveRequest.builder()
                .employee(emp)
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.of(2026, 10, 21))
                .endDate(LocalDate.of(2026, 10, 22))
                .totalDays(2.0)
                .reason("Nghi phep nam")
                .status(LeaveRequestStatus.APPROVED)
                .isDeleted(false)
                .build());

        String payload = objectMapper.writeValueAsString(Map.of(
                "month", 10,
                "year", 2026,
                "overwriteExisting", true
        ));

        mockMvc.perform(post("/api/v1/payrolls/auto-generate")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk());

        Payroll saved = payrollRepository.findActiveByEmployeeIdAndMonthAndYear(emp.getId(), 10, 2026).orElseThrow();
        // Kỳ vọng TC09.2.1: presentDays = 20 + 2 = 22 -> nhận trọn vẹn lương 22,000,000 của 22 ngày công chuẩn
        assertThat(saved.getBaseSalary()).isCloseTo(22_000_000.0, within(0.01));
        assertThat(saved.getNetSalary())
                .as("TC09.2.1 kỳ vọng nhân viên nhận trọn vẹn lương 22 ngày công chuẩn (22,000,000) khi có 20 công + 2 ngày phép APPROVED")
                .isCloseTo(22_000_000.0, within(0.01));
    }

    @Test
    @DisplayName("TC09.2.2 - Đơn nghỉ phép ở trạng thái PENDING hoặc REJECTED không được tính lương")
    void tc09_2_2_pendingOrRejectedLeaveNotCountedIntoPaidSalary() throws Exception {
        Employee emp = createStandaloneEmployee("EMP_0922", "emp0922@hrm.com", dept, store);
        contractRepository.save(Contract.builder()
                .employee(emp)
                .contractType(ContractType.MONTHLY)
                .startDate(LocalDate.of(2026, 1, 1))
                .baseSalary(22_000_000.0)
                .status(ContractStatus.ACTIVE)
                .isDeleted(false)
                .build());

        for (int day = 1; day <= 22; day++) {
            LocalDate date = LocalDate.of(2026, 10, day);
            employeeWorkShiftRepository.save(EmployeeWorkShift.builder()
                    .employee(emp)
                    .workShift(standardShift)
                    .date(date)
                    .isDeleted(false)
                    .build());
            if (day <= 20) {
                attendanceRepository.save(Attendance.builder()
                        .employee(emp)
                        .workDate(date)
                        .checkInTime(LocalTime.of(8, 0))
                        .checkOutTime(LocalTime.of(17, 0))
                        .workingHours(8.0)
                        .status(AttendanceStatus.PRESENT)
                        .isDeleted(false)
                        .build());
            }
        }

        leaveRequestRepository.save(LeaveRequest.builder()
                .employee(emp)
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.of(2026, 10, 21))
                .endDate(LocalDate.of(2026, 10, 21))
                .totalDays(1.0)
                .status(LeaveRequestStatus.PENDING)
                .isDeleted(false)
                .build());
        leaveRequestRepository.save(LeaveRequest.builder()
                .employee(emp)
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.of(2026, 10, 22))
                .endDate(LocalDate.of(2026, 10, 22))
                .totalDays(1.0)
                .status(LeaveRequestStatus.REJECTED)
                .isDeleted(false)
                .build());

        String payload = objectMapper.writeValueAsString(Map.of(
                "month", 10,
                "year", 2026,
                "overwriteExisting", true
        ));

        mockMvc.perform(post("/api/v1/payrolls/auto-generate")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk());

        Payroll saved = payrollRepository.findActiveByEmployeeIdAndMonthAndYear(emp.getId(), 10, 2026).orElseThrow();
        // approvedLeavesCount = 0 -> baseSalaryForMonth = 22,000,000 * 20 / 22 = 20,000,000 (< 22,000,000)
        assertThat(saved.getBaseSalary()).isCloseTo(20_000_000.0, within(0.01));
        assertThat(saved.getNetSalary()).isLessThan(22_000_000.0);
    }

    @Test
    @DisplayName("TC09.3.1 - Tích hợp liên kết tài khoản người dùng (User) với hồ sơ nhân sự (Employee)")
    void tc09_3_1_linkUserAccountWithEmployeeProfileOneToOne() throws Exception {
        User unlinkedUser = userRepository.save(User.builder()
                .email("user_admin_0931@hrm.com")
                .password(passwordEncoder.encode("Password123@"))
                .isEnabled(true)
                .isDeleted(false)
                .build());

        String payload = objectMapper.writeValueAsString(Map.of(
                "userId", unlinkedUser.getId().toString(),
                "employeeCode", "EMP_0931",
                "firstName", "An",
                "lastName", "Nguyen",
                "email", "user_admin_0931@hrm.com",
                "departmentId", dept.getId().toString(),
                "position", "Backend Developer"
        ));

        MvcResult res = mockMvc.perform(post("/api/v1/employees")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.userId").value(unlinkedUser.getId().toString()))
                .andReturn();

        UUID empId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("id").asText());

        Employee linkedEmployee = employeeRepository.findActiveByUserId(unlinkedUser.getId()).orElseThrow();
        assertThat(linkedEmployee.getId()).isEqualTo(empId);
    }

    @Test
    @DisplayName("TC09.3.2 - AuthService tự động truy vấn và trả kèm thông tin Employee khi User đăng nhập")
    void tc09_3_2_loginAutomaticallyReturnsLinkedEmployeeDepartmentPositionRolesAndPermissions() throws Exception {
        AuthContext linkedAccount = createUserWithRole(
                "login.0932@worksphere.com", "Password123@", "ADMIN", "EMP_0932", "Nguyen Van An"
        );
        Employee emp = linkedAccount.employee();
        emp.setDepartment(dept);
        emp.setPosition("Senior QA Engineer");
        employeeRepository.save(emp);

        String loginPayload = objectMapper.writeValueAsString(Map.of(
                "email", "login.0932@worksphere.com",
                "password", "Password123@"
        ));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.data.user.employee.id").value(emp.getId().toString()))
                .andExpect(jsonPath("$.data.user.employee.fullName").value("Nguyen Van An"))
                .andExpect(jsonPath("$.data.user.employee.departmentName").value(dept.getName()))
                .andExpect(jsonPath("$.data.user.employee.position").value("Senior QA Engineer"))
                .andExpect(jsonPath("$.data.user.roles").isArray())
                .andExpect(jsonPath("$.data.user.permissions").isArray());
    }

    @Test
    @DisplayName("TC09.3.3 - PayrollService tự động kích hoạt NotificationService gửi thông báo SALARY tới User")
    void tc09_3_3_payrollCreateAndUpdateTriggerSalaryNotificationsToLinkedUser() throws Exception {
        AuthContext empAuth = createAuthenticatedEmployee("0933");

        String createPayload = objectMapper.writeValueAsString(Map.of(
                "employeeId", empAuth.employee().getId().toString(),
                "month", 10,
                "year", 2026,
                "baseSalary", 15000000.0,
                "workingDays", 22,
                "actualWorkingDays", 22
        ));

        MvcResult createRes = mockMvc.perform(post("/api/v1/payrolls")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isOk())
                .andReturn();

        String payrollId = objectMapper.readTree(createRes.getResponse().getContentAsString())
                .path("data").path("id").asText();

        // Cập nhật bảng lương
        mockMvc.perform(put("/api/v1/payrolls/" + payrollId)
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("bonus", 2000000.0))))
                .andExpect(status().isOk());

        List<Notification> notifs = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(empAuth.user().getId(), PageRequest.of(0, 10))
                .getContent();

        assertThat(notifs).hasSize(2);
        assertThat(notifs).extracting(Notification::getType).containsOnly(NotificationType.SALARY);
        assertThat(notifs).extracting(Notification::getTitle)
                .containsExactlyInAnyOrder("New Salary Slip", "Salary Slip Updated");
    }
}
