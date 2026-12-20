package com.hainam.worksphere.integration;

import com.hainam.worksphere.leave.domain.LeaveRequest;
import com.hainam.worksphere.leave.domain.LeaveRequestStatus;
import com.hainam.worksphere.leave.domain.LeaveType;
import com.hainam.worksphere.notification.domain.Notification;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Tag("integration-tc08-tc13")
@DisplayName("TC12 (BE Layer) - Kiểm thử Backend cho Thông báo đẩy & Đồng bộ Offline Mobile")
class Tc12PushNotificationBackendIntegrationTest extends BaseBackendIntegrationTest {

    private AuthContext managerAuth;
    private AuthContext mobileEmpAuth;

    @BeforeEach
    void setUp() {
        cleanDomainData();
        String suffix = UUID.randomUUID().toString().substring(0, 6);
        managerAuth = createAuthenticatedHrAdmin("mgr12_" + suffix);
        mobileEmpAuth = createAuthenticatedEmployee("emp12_" + suffix);
    }

    @Test
    @DisplayName("TC12.1.2 (BE) - Từ chối đơn nghỉ phép kèm lý do 'Trùng lịch họp' hiển thị lý do trong nội dung thông báo")
    void tc12_1_2_rejectLeaveWithCommentIncludesReasonInNotificationMessage() throws Exception {
        LeaveRequest pending = leaveRequestRepository.save(LeaveRequest.builder()
                .employee(mobileEmpAuth.employee())
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.of(2026, 10, 25))
                .endDate(LocalDate.of(2026, 10, 25))
                .totalDays(1.0)
                .reason("Xin nghi")
                .status(LeaveRequestStatus.PENDING)
                .isDeleted(false)
                .build());

        mockMvc.perform(put("/api/v1/leave-requests/" + pending.getId() + "/approve")
                        .header("Authorization", managerAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "approved", false,
                                "comment", "Trùng lịch họp"
                        ))))
                .andExpect(status().isOk());

        List<Notification> notifs = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(mobileEmpAuth.user().getId(), PageRequest.of(0, 5))
                .getContent();

        assertThat(notifs).hasSize(1);
        assertThat(notifs.get(0).getTitle()).isEqualTo("Leave Request Rejected");
        // Kỳ vọng TC12.1.2: Nội dung thông báo hiển thị lý do từ chối ("Trùng lịch họp")
        assertThat(notifs.get(0).getMessage())
                .as("TC12.1.2 kỳ vọng nội dung thông báo chứa lý do từ chối 'Trùng lịch họp'")
                .contains("Trùng lịch họp");
    }

    @Test
    @DisplayName("TC12.2.3 (BE) - Khi thiết bị Mobile offline (không có kết nối SSE), thông báo được lưu an toàn trong CSDL và đồng bộ lại khi online")
    void tc12_2_3_offlineDevicePersistsNotificationInDbAndSyncsWhenBackOnline() throws Exception {
        // Nhân viên offline: không mở kết nối /api/v1/notifications/stream
        LeaveRequest pending = leaveRequestRepository.save(LeaveRequest.builder()
                .employee(mobileEmpAuth.employee())
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.of(2026, 11, 5))
                .endDate(LocalDate.of(2026, 11, 6))
                .totalDays(2.0)
                .status(LeaveRequestStatus.PENDING)
                .isDeleted(false)
                .build());

        // Quản lý phê duyệt đơn khi nhân viên đang ở chế độ Máy bay (Offline)
        mockMvc.perform(put("/api/v1/leave-requests/" + pending.getId() + "/approve")
                        .header("Authorization", managerAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("approved", true))))
                .andExpect(status().isOk());

        // Bảng notifications ở CSDL lưu trữ an toàn
        List<Notification> persisted = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(mobileEmpAuth.user().getId(), PageRequest.of(0, 5))
                .getContent();
        assertThat(persisted).hasSize(1);

        // Khi thiết bị Online trở lại, hook useNotifications gọi GET /api/v1/notifications đồng bộ không mất dữ liệu
        mockMvc.perform(get("/api/v1/notifications")
                        .header("Authorization", mobileEmpAuth.bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].title").value("Leave Request Approved"))
                .andExpect(jsonPath("$.data.content[0].type").value("LEAVE_APPROVED"));
    }
}
