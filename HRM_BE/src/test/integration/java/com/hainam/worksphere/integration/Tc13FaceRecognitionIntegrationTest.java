package com.hainam.worksphere.integration;

import com.hainam.worksphere.attendance.domain.Attendance;
import com.hainam.worksphere.workshift.domain.EmployeeWorkShift;
import com.hainam.worksphere.workshift.domain.WorkShift;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MvcResult;

import java.io.IOException;
import java.net.ServerSocket;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Tag("integration-tc08-tc13")
@DisplayName("TC13 - Tích hợp Dịch vụ AI Nhận diện khuôn mặt (Face Recognition API Service)")
class Tc13FaceRecognitionIntegrationTest extends BaseBackendIntegrationTest {

    private AuthContext empAuth;
    private WorkShift todayShift;

    @BeforeEach
    void setUp() {
        cleanDomainData();
        empAuth = createAuthenticatedEmployee("tc13_" + UUID.randomUUID().toString().substring(0, 6));
        todayShift = workShiftRepository.save(WorkShift.builder()
                .code("WS_TC13")
                .name("Ca Ngay TC13")
                .startTime(LocalTime.of(0, 0))
                .endTime(LocalTime.of(23, 59))
                .isActive(true)
                .isDeleted(false)
                .build());
        employeeWorkShiftRepository.save(EmployeeWorkShift.builder()
                .employee(empAuth.employee())
                .workShift(todayShift)
                .date(LocalDate.now())
                .isDeleted(false)
                .build());
    }

    @Test
    @DisplayName("TC13.1.1 - Đối soát vector khuôn mặt thành công khi nhân viên chấm công (matched = true)")
    void tc13_1_1_faceVerificationMatchedTruePersistsAttendanceCheckIn() throws Exception {
        FACE_VERIFY_STATUS.set(200);
        FACE_VERIFY_BODY.set("{\"success\":true,\"data\":{\"matched\":true}}");

        MockMultipartFile facePhoto = new MockMultipartFile(
                "photo", "face_an_nguyen.jpg", "image/jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x01}
        );

        mockMvc.perform(multipart("/api/v1/attendances/check-in")
                        .file(facePhoto)
                        .param("latitude", "10.762622")
                        .param("longitude", "106.660172")
                        .header("Authorization", empAuth.bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.employeeId").value(empAuth.employee().getId().toString()));

        List<Attendance> attendances = attendanceRepository.findAll();
        assertThat(attendances).hasSize(1);
        assertThat(attendances.get(0).getEmployee().getId()).isEqualTo(empAuth.employee().getId());
        assertThat(attendances.get(0).getCheckInTime()).isNotNull();
    }

    @Test
    @DisplayName("TC13.1.2 - Đối soát khuôn mặt thất bại do người chấm công không khớp (matched = false)")
    void tc13_1_2_faceVerificationMatchedFalseRejectsCheckInWith400() throws Exception {
        FACE_VERIFY_STATUS.set(200);
        FACE_VERIFY_BODY.set("{\"success\":true,\"data\":{\"matched\":false}}");

        MockMultipartFile strangerPhoto = new MockMultipartFile(
                "photo", "face_stranger.jpg", "image/jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0x02}
        );

        mockMvc.perform(multipart("/api/v1/attendances/check-in")
                        .file(strangerPhoto)
                        .header("Authorization", empAuth.bearerToken()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Khuôn mặt không khớp với nhân viên đã đăng ký"));

        assertThat(attendanceRepository.findAll()).isEmpty();
    }

    @Test
    @DisplayName("TC13.1.3 - Đăng ký vector khuôn mặt mới cho nhân viên bằng Video qua API")
    void tc13_1_3_registerFaceVectorWithVideoReturnsJobIdAnd200() throws Exception {
        String empId = empAuth.employee().getId().toString();
        FACE_REGISTER_STATUS.set(200);
        FACE_REGISTER_BODY.set(String.format(
                "{\"success\":true,\"message\":\"Đăng ký khuôn mặt đang được xử lý\",\"data\":{\"jobId\":\"job-face-999\",\"employeeId\":\"%s\",\"message\":\"Queued\"}}",
                empId
        ));

        MockMultipartFile videoFile = new MockMultipartFile(
                "video", "face_record.mp4", "video/mp4", "MP4_VIDEO_STREAM_DATA".getBytes()
        );

        mockMvc.perform(multipart("/api/v1/face/register")
                        .file(videoFile)
                        .with(request -> {
                            request.setMethod("PUT");
                            return request;
                        })
                        .header("Authorization", empAuth.bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.message").value("Đăng ký khuôn mặt đang được xử lý"))
                .andExpect(jsonPath("$.data.jobId").value("job-face-999"))
                .andExpect(jsonPath("$.data.employeeId").value(empId));
    }

    @Test
    @DisplayName("TC13.1.4 - Tra cứu trạng thái đăng ký khuôn mặt của nhân viên hiện tại")
    void tc13_1_4_queryCurrentEmployeeFaceStatusReturnsRegisteredTrue() throws Exception {
        FACE_STATUS_HTTP_CODE.set(200);
        FACE_STATUS_BODY.set("{\"success\":true,\"data\":{\"registered\":true,\"employeeId\":\"emp\"}}");

        mockMvc.perform(get("/api/v1/face/status")
                        .header("Authorization", empAuth.bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.registered").value(true))
                .andExpect(jsonPath("$.data.employeeId").value(empAuth.employee().getId().toString()));
    }

    @Test
    @DisplayName("TC13.2.1 - Xử lý ngoại lệ khi container AI Service bị ngắt kết nối hoặc ngừng hoạt động")
    void tc13_2_1_aiContainerOfflineThrowsConnectionErrorWithoutHangingServer() throws Exception {
        int closedPort;
        try (ServerSocket socket = new ServerSocket(0)) {
            closedPort = socket.getLocalPort();
        }

        ReflectionTestUtils.setField(faceApiClient, "baseUrl", "http://127.0.0.1:" + closedPort);
        try {
            MockMultipartFile facePhoto = new MockMultipartFile(
                    "photo", "face_an_nguyen.jpg", "image/jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF}
            );

            mockMvc.perform(multipart("/api/v1/attendances/check-in")
                            .file(facePhoto)
                            .header("Authorization", empAuth.bearerToken()))
                    .andExpect(status().isInternalServerError())
                    .andExpect(jsonPath("$.success").value(false))
                    .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString(
                            "Không thể kết nối đến dịch vụ nhận diện khuôn mặt"
                    )));

            assertThat(attendanceRepository.findAll()).isEmpty();
        } finally {
            ReflectionTestUtils.setField(faceApiClient, "baseUrl", FACE_STUB_BASE_URL);
        }
    }

    @Test
    @DisplayName("TC13.2.2 - Xử lý khi ảnh chấm công quá mờ hoặc không phát hiện được khuôn mặt người")
    void tc13_2_2_darkOrBlurredPhotoWithNoFaceDetectedRejectsCheckInWithSpecificMessage() throws Exception {
        // Phản hồi thực tế của HRM_FACE_SERVICE khi InsightFace không tìm thấy khuôn mặt nào
        FACE_VERIFY_STATUS.set(200);
        FACE_VERIFY_BODY.set("{\"success\":false,\"message\":\"Không tìm thấy khuôn mặt trong ảnh\",\"data\":null}");

        MockMultipartFile blurPhoto = new MockMultipartFile(
                "photo", "dark_blur_photo.jpg", "image/jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, 0x00}
        );

        MvcResult res = mockMvc.perform(multipart("/api/v1/attendances/check-in")
                        .file(blurPhoto)
                        .header("Authorization", empAuth.bearerToken()))
                .andExpect(status().isBadRequest())
                .andReturn();

        assertThat(attendanceRepository.findAll()).isEmpty();
        String message = objectMapper.readTree(res.getResponse().getContentAsString()).path("message").asText();
        assertThat(message)
                .as("TC13.2.2 kỳ vọng thông báo riêng cho ảnh mờ/không có khuôn mặt")
                .isEqualTo("Không nhận diện được khuôn mặt hợp lệ, vui lòng chụp lại rõ nét");
    }

    @Test
    @DisplayName("TC13.2.3 - Xử lý khi file ảnh gửi lên bị hỏng dữ liệu nhị phân (IOException khi đọc photo.getBytes)")
    void tc13_2_3_corruptedImageStreamThrowingIoExceptionShouldReturn400() throws Exception {
        MockMultipartFile corruptedStreamFile = new MockMultipartFile(
                "photo", "corrupted_image.jpg", "image/jpeg", new byte[]{0x00, 0x01}
        ) {
            @Override
            public byte[] getBytes() throws IOException {
                throw new IOException("Corrupted binary image header / truncated stream");
            }
        };

        MvcResult res = mockMvc.perform(multipart("/api/v1/attendances/check-in")
                        .file(corruptedStreamFile)
                        .header("Authorization", empAuth.bearerToken()))
                .andReturn();

        assertThat(attendanceRepository.findAll()).isEmpty();
        String message = objectMapper.readTree(res.getResponse().getContentAsString()).path("message").asText();
        assertThat(message).contains("Không thể đọc file ảnh khuôn mặt");
        // Kỳ vọng TC13.2.3: Trả về mã lỗi HTTP 400 Bad Request
        assertThat(res.getResponse().getStatus())
                .as("TC13.2.3 kỳ vọng HTTP 400 Bad Request khi lỗi đọc file ảnh khuôn mặt")
                .isEqualTo(400);
    }
}
