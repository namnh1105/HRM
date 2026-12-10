package com.hainam.worksphere.integration;

import com.hainam.worksphere.contract.domain.Contract;
import com.hainam.worksphere.department.domain.Department;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.store.domain.Store;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

import java.io.IOException;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Tag("integration-tc08-tc13")
@DisplayName("TC11 - Tích hợp Dịch vụ Lưu trữ File (Cloudinary Storage)")
class Tc11CloudinaryFileStorageIntegrationTest extends BaseBackendIntegrationTest {

    private AuthContext hrAuth;
    private Employee targetEmp;

    @BeforeEach
    void setUp() {
        cleanDomainData();
        hrAuth = createAuthenticatedHrAdmin("tc11_" + UUID.randomUUID().toString().substring(0, 6));
        Store store = createStore("ST_TC11", "Chi nhanh TC11");
        Department dept = createDepartment("DEP_TC11", "Phong HCNS", store);
        targetEmp = createStandaloneEmployee("EMP_1101", "emp1101@hrm.com", dept, store);
    }

    @Test
    @DisplayName("TC11.1.1 - Tải lên file scan hợp đồng thành công lên Cloudinary và nhận URL an toàn HTTPS")
    @SuppressWarnings("unchecked")
    void tc11_1_1_uploadContractPdfToCloudinaryAndPersistHttpsSecureUrl() throws Exception {
        String expectedHttpsUrl = "https://res.cloudinary.com/worksphere/contracts/hop_dong_chinh_thuc.pdf";
        when(mockUploader.upload(any(byte[].class), anyMap()))
                .thenReturn(Map.of("secure_url", expectedHttpsUrl));

        byte[] pdfBytes = "%PDF-1.4 sample official contract content".getBytes();
        MockMultipartFile pdfFile = new MockMultipartFile(
                "file", "hop_dong_chinh_thuc.pdf", "application/pdf", pdfBytes
        );

        MvcResult res = mockMvc.perform(multipart("/api/v1/contracts")
                        .file(pdfFile)
                        .param("employeeId", targetEmp.getId().toString())
                        .param("contractType", "INDEFINITE_TERM")
                        .param("startDate", "2026-10-01")
                        .param("baseSalary", "20000000")
                        .header("Authorization", hrAuth.bearerToken()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.attachmentUrl").value(expectedHttpsUrl))
                .andReturn();

        ArgumentCaptor<Map<String, Object>> optionsCaptor = ArgumentCaptor.forClass(Map.class);
        verify(mockUploader, times(1)).upload(eq(pdfBytes), optionsCaptor.capture());
        assertThat(optionsCaptor.getValue())
                .containsEntry("folder", "contracts")
                .containsEntry("resource_type", "auto");

        UUID contractId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString())
                .path("data").path("id").asText());
        Contract saved = contractRepository.findById(contractId).orElseThrow();
        assertThat(saved.getAttachmentUrl()).isEqualTo(expectedHttpsUrl).startsWith("https://");
    }

    @Test
    @DisplayName("TC11.1.2 - Xử lý khi không đính kèm file (File rỗng hoặc null) không gọi Cloudinary")
    void tc11_1_2_createContractWithNullOrEmptyFileSkipsCloudinaryAndSavesNullUrl() throws Exception {
        // Trường hợp 1: Không truyền file (null)
        MvcResult nullFileRes = mockMvc.perform(multipart("/api/v1/contracts")
                        .param("employeeId", targetEmp.getId().toString())
                        .param("contractType", "PROBATION")
                        .param("startDate", "2026-10-01")
                        .param("baseSalary", "10000000")
                        .header("Authorization", hrAuth.bearerToken()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andReturn();

        UUID nullFileContractId = UUID.fromString(objectMapper.readTree(nullFileRes.getResponse().getContentAsString())
                .path("data").path("id").asText());
        assertThat(contractRepository.findById(nullFileContractId).orElseThrow().getAttachmentUrl()).isNull();

        // Trường hợp 2: File rỗng (0 bytes)
        MockMultipartFile emptyFile = new MockMultipartFile("file", "empty.pdf", "application/pdf", new byte[0]);
        MvcResult emptyFileRes = mockMvc.perform(multipart("/api/v1/contracts")
                        .file(emptyFile)
                        .param("employeeId", targetEmp.getId().toString())
                        .param("contractType", "MONTHLY")
                        .param("startDate", "2026-11-01")
                        .param("baseSalary", "12000000")
                        .header("Authorization", hrAuth.bearerToken()))
                .andExpect(status().isCreated())
                .andReturn();

        UUID emptyFileContractId = UUID.fromString(objectMapper.readTree(emptyFileRes.getResponse().getContentAsString())
                .path("data").path("id").asText());
        assertThat(contractRepository.findById(emptyFileContractId).orElseThrow().getAttachmentUrl()).isNull();

        // Đảm bảo Cloudinary uploader hoàn toàn không bị gọi
        verify(cloudinary, never()).uploader();
    }

    @Test
    @DisplayName("TC11.1.3 - Tải lên ảnh chân dung nhân viên qua Multipart và lưu photoUrl")
    void tc11_1_3_uploadEmployeePortraitMultipartAndAssignPhotoUrl() throws Exception {
        MockMultipartFile portrait = new MockMultipartFile(
                "file", "portrait_avatar.jpg", "image/jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF}
        );

        MvcResult res = mockMvc.perform(multipart("/api/v1/employees/" + targetEmp.getId())
                        .file(portrait)
                        .with(request -> {
                            request.setMethod("PUT");
                            return request;
                        })
                        .header("Authorization", hrAuth.bearerToken()))
                .andReturn();

        // Kỳ vọng TC11.1.3: Hỗ trợ Multipart upload ảnh đại diện nhân viên lên Cloudinary & lưu photoUrl (200/201)
        assertThat(res.getResponse().getStatus())
                .as("TC11.1.3 kỳ vọng Backend hỗ trợ Multipart upload ảnh chân dung nhân viên và gán photoUrl")
                .isIn(200, 201);
    }

    @Test
    @DisplayName("TC11.2.2 - Xử lý ngoại lệ khi Cloudinary gặp sự cố kết nối hoặc sai API Key (IOException)")
    void tc11_2_2_cloudinaryIoExceptionThrowsValidationExceptionRollsBackAndReturns400() throws Exception {
        when(mockUploader.upload(any(byte[].class), anyMap()))
                .thenThrow(new IOException("Cloudinary unreachable / invalid API secret"));

        long countBefore = contractRepository.count();
        MockMultipartFile pdfFile = new MockMultipartFile(
                "file", "hop_dong.pdf", "application/pdf", "%PDF-1.4 content".getBytes()
        );

        mockMvc.perform(multipart("/api/v1/contracts")
                        .file(pdfFile)
                        .param("employeeId", targetEmp.getId().toString())
                        .param("contractType", "MONTHLY")
                        .param("startDate", "2026-10-01")
                        .param("baseSalary", "15000000")
                        .header("Authorization", hrAuth.bearerToken()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Upload file thất bại"));

        assertThat(contractRepository.count()).isEqualTo(countBefore);
    }
}
