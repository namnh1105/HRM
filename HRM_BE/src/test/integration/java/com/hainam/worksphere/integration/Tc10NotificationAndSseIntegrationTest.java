package com.hainam.worksphere.integration;

import com.hainam.worksphere.attendance.domain.Attendance;
import com.hainam.worksphere.attendance.domain.AttendanceStatus;
import com.hainam.worksphere.contract.domain.Contract;
import com.hainam.worksphere.contract.domain.ContractStatus;
import com.hainam.worksphere.contract.domain.ContractType;
import com.hainam.worksphere.leave.domain.LeaveRequest;
import com.hainam.worksphere.leave.domain.LeaveRequestStatus;
import com.hainam.worksphere.leave.domain.LeaveType;
import com.hainam.worksphere.notification.domain.Notification;
import com.hainam.worksphere.notification.domain.NotificationType;
import com.hainam.worksphere.payroll.domain.Payroll;
import com.hainam.worksphere.payroll.domain.PayrollStatus;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Tag("integration-tc08-tc13")
@DisplayName("TC10 - Tích hợp Dịch vụ Thông báo & SSE (Notification & SSE Service)")
class Tc10NotificationAndSseIntegrationTest extends BaseBackendIntegrationTest {

    private AuthContext managerAuth;
    private AuthContext employeeAuth;

    @BeforeEach
    void setUp() {
        cleanDomainData();
        String suffix = UUID.randomUUID().toString().substring(0, 6);
        managerAuth = createAuthenticatedHrAdmin("mgr10_" + suffix);
        employeeAuth = createAuthenticatedEmployee("emp10_" + suffix);
    }

    @Test
    @DisplayName("TC10.1.1 - Tự động phát thông báo khi đơn nghỉ phép được phê duyệt")
    void tc10_1_1_autoCreateNotificationWhenLeaveRequestApproved() throws Exception {
        LeaveRequest pending = leaveRequestRepository.save(LeaveRequest.builder()
                .employee(employeeAuth.employee())
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.of(2026, 10, 15))
                .endDate(LocalDate.of(2026, 10, 16))
                .totalDays(2.0)
                .reason("Nghi phep gia dinh")
                .status(LeaveRequestStatus.PENDING)
                .isDeleted(false)
                .build());

        mockMvc.perform(put("/api/v1/leave-requests/" + pending.getId() + "/approve")
                        .header("Authorization", managerAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approved", true))))
                .andExpect(status().isOk());

        List<Notification> notifs = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(employeeAuth.user().getId(), PageRequest.of(0, 10))
                .getContent();

        assertThat(notifs).hasSize(1);
        Notification notif = notifs.get(0);
        assertThat(notif.getType()).isEqualTo(NotificationType.LEAVE_APPROVED);
        assertThat(notif.getTitle()).isEqualTo("Leave Request Approved");
        assertThat(notif.getMessage())
                .contains("2026-10-15")
                .contains("2026-10-16")
                .contains(managerAuth.employee().getFullName());
        assertThat(notif.getIsRead()).isFalse();
    }

    @Test
    @DisplayName("TC10.1.2 - Tự động phát thông báo khi đơn nghỉ phép bị từ chối")
    void tc10_1_2_autoCreateNotificationWhenLeaveRequestRejected() throws Exception {
        LeaveRequest pending = leaveRequestRepository.save(LeaveRequest.builder()
                .employee(employeeAuth.employee())
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.of(2026, 10, 20))
                .endDate(LocalDate.of(2026, 10, 20))
                .totalDays(1.0)
                .reason("Nghi ca nhan")
                .status(LeaveRequestStatus.PENDING)
                .isDeleted(false)
                .build());

        mockMvc.perform(put("/api/v1/leave-requests/" + pending.getId() + "/approve")
                        .header("Authorization", managerAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approved", false))))
                .andExpect(status().isOk());

        // Kiểm tra trên API danh sách thông báo của nhân viên
        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", employeeAuth.bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].type").value("LEAVE_REJECTED"))
                .andExpect(jsonPath("$.data.content[0].title").value("Leave Request Rejected"));
    }

    @Test
    @DisplayName("TC10.2.1 - Tự động gửi thông báo khi có phiếu lương tháng mới được tạo qua auto-generate")
    void tc10_2_1_autoSendSalaryNotificationWhenAutoGeneratePayrollsExecuted() throws Exception {
        contractRepository.save(Contract.builder()
                .employee(employeeAuth.employee())
                .contractType(ContractType.MONTHLY)
                .startDate(LocalDate.of(2026, 1, 1))
                .baseSalary(16_000_000.0)
                .status(ContractStatus.ACTIVE)
                .isDeleted(false)
                .build());
        attendanceRepository.save(Attendance.builder()
                .employee(employeeAuth.employee())
                .workDate(LocalDate.of(2026, 10, 5))
                .checkInTime(LocalTime.of(8, 0))
                .checkOutTime(LocalTime.of(17, 0))
                .workingHours(8.0)
                .status(AttendanceStatus.PRESENT)
                .isDeleted(false)
                .build());

        mockMvc.perform(post("/api/v1/payrolls/auto-generate")
                        .header("Authorization", managerAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "month", 10,
                                "year", 2026,
                                "overwriteExisting", true
                        ))))
                .andExpect(status().isOk());

        List<Notification> notifs = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(employeeAuth.user().getId(), PageRequest.of(0, 10))
                .getContent();

        // Kỳ vọng TC10.2.1: tạo thông báo SALARY với tiêu đề "New Salary Slip" cho tháng 10/2026
        assertThat(notifs)
                .as("TC10.2.1 kỳ vọng POST /api/v1/payrolls/auto-generate gửi thông báo 'New Salary Slip' tới nhân viên")
                .isNotEmpty();
        assertThat(notifs.get(0).getType()).isEqualTo(NotificationType.SALARY);
        assertThat(notifs.get(0).getTitle()).isEqualTo("New Salary Slip");
        assertThat(notifs.get(0).getMessage()).isEqualTo("Your salary slip for 10/2026 has been generated.");
    }

    @Test
    @DisplayName("TC10.2.2 - Tự động gửi thông báo cập nhật khi phiếu lương bị điều chỉnh")
    void tc10_2_2_autoSendUpdatedNotificationWhenPayrollAdjusted() throws Exception {
        Payroll existing = payrollRepository.save(Payroll.builder()
                .employee(employeeAuth.employee())
                .month(10)
                .year(2026)
                .baseSalary(15_000_000.0)
                .workingDays(22)
                .actualWorkingDays(22)
                .status(PayrollStatus.DRAFT)
                .isDeleted(false)
                .build());

        mockMvc.perform(put("/api/v1/payrolls/" + existing.getId())
                        .header("Authorization", managerAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("bonus", 1500000.0))))
                .andExpect(status().isOk());

        List<Notification> notifs = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(employeeAuth.user().getId(), PageRequest.of(0, 10))
                .getContent();

        assertThat(notifs).hasSize(1);
        assertThat(notifs.get(0).getType()).isEqualTo(NotificationType.SALARY);
        assertThat(notifs.get(0).getTitle()).isEqualTo("Salary Slip Updated");
        assertThat(notifs.get(0).getMessage()).isEqualTo("Your salary slip for 10/2026 has been updated.");
    }

    @Test
    @DisplayName("TC10.3.1 - Thiết lập kết nối luồng thông báo thời gian thực SSE (Server-Sent Events)")
    void tc10_3_1_establishSseStreamAndReceiveInitConnectedEvent() throws Exception {
        MvcResult sseResult = mockMvc.perform(get("/api/v1/notifications/stream")
                        .header("Authorization", employeeAuth.bearerToken())
                        .accept(MediaType.TEXT_EVENT_STREAM))
                .andExpect(status().isOk())
                .andExpect(request().asyncStarted())
                .andReturn();

        String streamOutput = sseResult.getResponse().getContentAsString();
        assertThat(streamOutput)
                .contains("event:INIT")
                .contains("data:Connected");
    }

    @Test
    @DisplayName("TC10.3.2 - Bắn thông báo đẩy thời gian thực qua luồng SSE đang hoạt động")
    void tc10_3_2_pushRealtimeNotificationEventOverActiveSseStream() throws Exception {
        // 1. Nhân viên mở luồng SSE
        MvcResult sseResult = mockMvc.perform(get("/api/v1/notifications/stream")
                        .header("Authorization", employeeAuth.bearerToken())
                        .accept(MediaType.TEXT_EVENT_STREAM))
                .andExpect(status().isOk())
                .andExpect(request().asyncStarted())
                .andReturn();

        // 2. Tại phiên khác, Quản lý duyệt đơn nghỉ phép của nhân viên
        LeaveRequest pending = leaveRequestRepository.save(LeaveRequest.builder()
                .employee(employeeAuth.employee())
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.of(2026, 11, 1))
                .endDate(LocalDate.of(2026, 11, 2))
                .totalDays(2.0)
                .status(LeaveRequestStatus.PENDING)
                .isDeleted(false)
                .build());

        mockMvc.perform(put("/api/v1/leave-requests/" + pending.getId() + "/approve")
                        .header("Authorization", managerAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approved", true))))
                .andExpect(status().isOk());

        // 3. Luồng SSE đang mở nhận tức thì gói tin event:NOTIFICATION chứa NotificationResponse JSON
        String streamOutput = sseResult.getResponse().getContentAsString();
        assertThat(streamOutput)
                .contains("event:INIT")
                .contains("event:NOTIFICATION")
                .contains("\"type\":\"LEAVE_APPROVED\"")
                .contains("\"title\":\"Leave Request Approved\"");
    }

    @Test
    @DisplayName("TC10.4.3 - Đánh dấu thông báo là đã đọc và cập nhật số lượng chưa đọc")
    void tc10_4_3_markNotificationAsReadAndDecrementUnreadCount() throws Exception {
        Notification unread1 = notificationRepository.save(Notification.builder()
                .user(employeeAuth.user())
                .type(NotificationType.LEAVE_APPROVED)
                .title("Leave Request Approved")
                .message("Approved 1")
                .isRead(false)
                .build());
        notificationRepository.save(Notification.builder()
                .user(employeeAuth.user())
                .type(NotificationType.SALARY)
                .title("Salary Slip Updated")
                .message("Updated 2")
                .isRead(false)
                .build());

        mockMvc.perform(get("/api/v1/notifications/unread-count")
                        .header("Authorization", employeeAuth.bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(2));

        mockMvc.perform(patch("/api/v1/notifications/" + unread1.getId() + "/read")
                        .header("Authorization", employeeAuth.bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Marked as read"));

        Notification updatedInDb = notificationRepository.findById(unread1.getId()).orElseThrow();
        assertThat(updatedInDb.getIsRead()).isTrue();

        mockMvc.perform(get("/api/v1/notifications/unread-count")
                        .header("Authorization", employeeAuth.bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(1));
    }
}
