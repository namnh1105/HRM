package com.hainam.worksphere.integration;

import com.hainam.worksphere.contract.domain.Contract;
import com.hainam.worksphere.contract.domain.ContractStatus;
import com.hainam.worksphere.contract.domain.ContractType;
import com.hainam.worksphere.department.domain.Department;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.payroll.domain.Payroll;
import com.hainam.worksphere.shared.audit.domain.ActionType;
import com.hainam.worksphere.shared.audit.domain.AuditLog;
import com.hainam.worksphere.shared.domain.EntityType;
import com.hainam.worksphere.store.domain.Store;
import com.hainam.worksphere.workshift.domain.WorkShift;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Tag("integration-tc08-tc13")
@DisplayName("TC08 - Tích hợp Giao dịch CSDL & Ràng buộc (Database Transaction)")
class Tc08DatabaseTransactionAndConstraintIntegrationTest extends BaseBackendIntegrationTest {

    private AuthContext hrAuth;

    @BeforeEach
    void setUp() {
        cleanDomainData();
        hrAuth = createAuthenticatedHrAdmin("tc08_" + UUID.randomUUID().toString().substring(0, 6));
    }

    @Test
    @DisplayName("TC08.1.1 - Kiểm tra cơ chế Rollback giao dịch khi tạo hợp đồng gặp lỗi upload file")
    void tc08_1_1_rollbackWhenContractFileUploadThrowsRuntimeException() throws Exception {
        Store store = createStore("ST_TC0811", "Chi nhanh TC08.1.1");
        Department dept = createDepartment("DEP_TC0811", "Phong Nhan Su", store);
        Employee targetEmp = createStandaloneEmployee("EMP_0811", "emp0811@hrm.com", dept, store);

        long countBefore = contractRepository.count();
        doThrow(new RuntimeException("Cloudinary connection interrupted mid-stream"))
                .when(cloudinaryService).upload(any(), anyString());

        MockMultipartFile brokenFile = new MockMultipartFile(
                "file", "hop_dong_loi.pdf", "application/pdf", "%PDF-1.4 broken".getBytes()
        );

        MvcResult result = mockMvc.perform(multipart("/api/v1/contracts")
                        .file(brokenFile)
                        .param("employeeId", targetEmp.getId().toString())
                        .param("contractType", "MONTHLY")
                        .param("startDate", "2026-10-01")
                        .param("baseSalary", "15000000")
                        .header("Authorization", hrAuth.bearerToken()))
                .andReturn();

        int status = result.getResponse().getStatus();
        assertThat(status).isIn(400, 500);
        assertThat(contractRepository.count()).isEqualTo(countBefore);
        assertThat(contractRepository.findActiveByEmployeeId(targetEmp.getId(), PageRequest.of(0, 10)).getContent()).isEmpty();
    }

    @Test
    @DisplayName("TC08.1.2 - Kiểm tra cơ chế Rollback khi tự động tính bảng lương gặp lỗi ngoại lệ ở nhân viên thứ 10")
    void tc08_1_2_rollbackBatchAutoGeneratePayrollWhenExceptionAt10thEmployee() throws Exception {
        Store store = createStore("ST_TC0812", "Chi nhanh TC08.1.2");
        Department dept = createDepartment("DEP_TC0812", "Phong Ke Toan", store);

        // Seed 12 nhân viên hợp lệ có hợp đồng ACTIVE và chấm công tháng 10/2026
        for (int i = 1; i <= 12; i++) {
            Employee emp = createStandaloneEmployee(
                    String.format("EMP0812_%02d", i),
                    String.format("emp0812_%02d@hrm.com", i),
                    dept,
                    store
            );
            contractRepository.save(Contract.builder()
                    .employee(emp)
                    .contractType(ContractType.MONTHLY)
                    .startDate(LocalDate.of(2026, 1, 1))
                    .baseSalary(12_000_000.0)
                    .status(ContractStatus.ACTIVE)
                    .isDeleted(false)
                    .build());
            attendanceRepository.save(com.hainam.worksphere.attendance.domain.Attendance.builder()
                    .employee(emp)
                    .workDate(LocalDate.of(2026, 10, 5))
                    .checkInTime(LocalTime.of(8, 0))
                    .checkOutTime(LocalTime.of(17, 0))
                    .workingHours(8.0)
                    .isDeleted(false)
                    .build());
        }

        // Giả lập dữ liệu bất thường gây lỗi ngoại lệ tính toán/ánh xạ ở nhân viên thứ 10 (sau khi 10 lệnh save đã chạy)
        AtomicInteger callCounter = new AtomicInteger(0);
        doAnswer(invocation -> {
            if (callCounter.incrementAndGet() == 10) {
                throw new ArithmeticException("Abnormal payroll calculation exception at employee #10");
            }
            return invocation.callRealMethod();
        }).when(payrollMapper).toPayrollResponse(any(Payroll.class));

        String payload = objectMapper.writeValueAsString(Map.of(
                "month", 10,
                "year", 2026,
                "overwriteExisting", true
        ));

        mockMvc.perform(post("/api/v1/payrolls/auto-generate")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().is5xxServerError());

        // Toàn bộ 9 bản ghi trước đó phải được @Transactional rollback hoàn toàn
        List<Payroll> octoberPayrolls = payrollRepository.findActiveByMonthAndYear(10, 2026);
        assertThat(octoberPayrolls).isEmpty();
    }

    @Test
    @DisplayName("TC08.1.3 - Giao dịch Commit thành công khi các thao tác ghi đa bảng hoàn tất trơn tru")
    void tc08_1_3_commitMultiTableContractAndAuditLogAndReadBackIdentical() throws Exception {
        Store store = createStore("ST_TC0813", "Chi nhanh TC08.1.3");
        Department dept = createDepartment("DEP_TC0813", "Phong IT", store);
        Employee targetEmp = createStandaloneEmployee("EMP_0813", "emp0813@hrm.com", dept, store);

        MockMultipartFile pdfFile = new MockMultipartFile(
                "file", "hop_dong.pdf", "application/pdf", "%PDF-1.4 valid contract".getBytes()
        );

        MvcResult createResult = mockMvc.perform(multipart("/api/v1/contracts")
                        .file(pdfFile)
                        .param("employeeId", targetEmp.getId().toString())
                        .param("contractType", "MONTHLY")
                        .param("startDate", "2026-10-01")
                        .param("endDate", "2027-10-01")
                        .param("baseSalary", "18000000")
                        .param("allowance", "1500000")
                        .header("Authorization", hrAuth.bearerToken()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andReturn();

        String createdId = objectMapper.readTree(createResult.getResponse().getContentAsString())
                .path("data").path("id").asText();
        UUID contractId = UUID.fromString(createdId);

        // 1. Kiểm tra bảng contracts trong DB
        Contract savedContract = contractRepository.findById(contractId).orElseThrow();
        assertThat(savedContract.getBaseSalary()).isEqualTo(18_000_000.0);
        assertThat(savedContract.getAllowance()).isEqualTo(1_500_000.0);
        assertThat(savedContract.getAttachmentUrl()).contains("https://res.cloudinary.com/");

        // 2. Kiểm tra bảng audit_logs (ActionType.CREATE)
        Page<AuditLog> logs = auditLogRepository.findByEntityTypeAndEntityIdOrderByTimestampDesc(
                EntityType.CONTRACT, createdId, PageRequest.of(0, 10)
        );
        assertThat(logs.getContent()).isNotEmpty();
        assertThat(logs.getContent().get(0).getActionType()).isEqualTo(ActionType.CREATE);

        // 3. Đọc lại từ API ngay sau đó đồng nhất 100%
        mockMvc.perform(get("/api/v1/contracts/" + createdId)
                        .header("Authorization", hrAuth.bearerToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(createdId))
                .andExpect(jsonPath("$.data.employeeId").value(targetEmp.getId().toString()))
                .andExpect(jsonPath("$.data.baseSalary").value(18000000.0))
                .andExpect(jsonPath("$.data.allowance").value(1500000.0));
    }

    @Test
    @DisplayName("TC08.2.1 - Ràng buộc khóa ngoại khi tạo hợp đồng với employeeId không tồn tại")
    void tc08_2_1_createContractWithNonExistentEmployeeIdReturns404() throws Exception {
        UUID missingEmpId = UUID.randomUUID();

        mockMvc.perform(multipart("/api/v1/contracts")
                        .param("employeeId", missingEmpId.toString())
                        .param("contractType", "MONTHLY")
                        .param("startDate", "2026-10-01")
                        .param("baseSalary", "10000000")
                        .header("Authorization", hrAuth.bearerToken()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Employee not found with id: " + missingEmpId));

        assertThat(contractRepository.findAll()).isEmpty();
    }

    @Test
    @DisplayName("TC08.2.2 - Ràng buộc khóa ngoại khi tạo Phòng ban gắn với storeId không tồn tại")
    void tc08_2_2_createDepartmentWithNonExistentStoreIdReturns404() throws Exception {
        UUID missingStoreId = UUID.randomUUID();
        String payload = objectMapper.writeValueAsString(Map.of(
                "code", "DEP_TEST",
                "name", "Phong Test Chi Nhanh Ao",
                "storeId", missingStoreId.toString()
        ));

        mockMvc.perform(post("/api/v1/departments")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("Store not found with id: " + missingStoreId));

        assertThat(departmentRepository.existsActiveByCode("DEP_TEST")).isFalse();
    }

    @Test
    @DisplayName("TC08.2.3 - Ràng buộc toàn vẹn khi Xóa phòng ban đang có 5 nhân viên trực thuộc")
    void tc08_2_3_deleteDepartmentHavingActiveEmployeesShouldBlockDeletion() throws Exception {
        Store store = createStore("ST_TC0823", "Chi nhanh TC08.2.3");
        Department itDept = createDepartment("IT_0823", "Phong IT", store);

        for (int i = 1; i <= 5; i++) {
            createStandaloneEmployee("EMP_IT_" + i, "it" + i + "@hrm.com", itDept, store);
        }

        MvcResult result = mockMvc.perform(delete("/api/v1/departments/" + itDept.getId())
                        .header("Authorization", hrAuth.bearerToken()))
                .andReturn();

        int status = result.getResponse().getStatus();
        Department reloaded = departmentRepository.findById(itDept.getId()).orElseThrow();

        // Yêu cầu nghiệp vụ TC08.2.3: Chặn xóa với HTTP 400 hoặc 409, phòng ban không bị xóa
        assertThat(status)
                .as("TC08.2.3 kỳ vọng chặn xóa phòng ban còn 5 nhân viên với HTTP 400 hoặc 409")
                .isIn(400, 409);
        assertThat(reloaded.getIsDeleted()).isFalse();
    }

    @Test
    @DisplayName("TC08.3.1 - Ràng buộc duy nhất (Unique Constraint) cho Mã phòng ban (department.code)")
    void tc08_3_1_duplicateDepartmentCodeReturns400() throws Exception {
        Store store = createStore("ST_TC0831", "Chi nhanh TC08.3.1");
        createDepartment("HR_DEPT", "Phong Nhan Su 1", store);

        String payload = objectMapper.writeValueAsString(Map.of(
                "code", "HR_DEPT",
                "name", "Phòng Nhân Sự 2"
        ));

        mockMvc.perform(post("/api/v1/departments")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.allOf(
                        org.hamcrest.Matchers.containsString("code"),
                        org.hamcrest.Matchers.containsString("HR_DEPT")
                )));

        long activeHrDeptCount = departmentRepository.findAll().stream()
                .filter(d -> "HR_DEPT".equals(d.getCode()) && !Boolean.TRUE.equals(d.getIsDeleted()))
                .count();
        assertThat(activeHrDeptCount).isEqualTo(1);
    }

    @Test
    @DisplayName("TC08.3.2 - Ràng buộc duy nhất cho Mã ca làm việc (work_shift.code)")
    void tc08_3_2_duplicateWorkShiftCodeReturns400() throws Exception {
        workShiftRepository.save(WorkShift.builder()
                .code("HC_DAY")
                .name("Ca Hanh Chinh Cu")
                .startTime(LocalTime.of(8, 0))
                .endTime(LocalTime.of(17, 0))
                .isActive(true)
                .isDeleted(false)
                .build());

        String payload = objectMapper.writeValueAsString(Map.of(
                "code", "HC_DAY",
                "name", "Ca Hành Chính Mới",
                "startTime", "08:30",
                "endTime", "17:30"
        ));

        MvcResult result = mockMvc.perform(post("/api/v1/work-shifts")
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andReturn();

        assertThat(result.getResponse().getStatus()).isIn(400, 409);
        long count = workShiftRepository.findAll().stream()
                .filter(ws -> "HC_DAY".equals(ws.getCode()) && !Boolean.TRUE.equals(ws.getIsDeleted()))
                .count();
        assertThat(count).isEqualTo(1);
    }

    @Test
    @DisplayName("TC08.3.3 - Ràng buộc duy nhất cho Email tài khoản người dùng (user.email)")
    void tc08_3_3_duplicateUserEmailReturns400() throws Exception {
        createUserWithRole("admin@hrm.com", "Password123@", "ADMIN", "ADM_0833", "System Admin");

        String registerPayload = objectMapper.writeValueAsString(Map.of(
                "givenName", "Duplicate",
                "familyName", "Admin",
                "email", "admin@hrm.com",
                "password", "Password123@"
        ));

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("admin@hrm.com")));

        long userCount = userRepository.findAll().stream()
                .filter(u -> "admin@hrm.com".equalsIgnoreCase(u.getEmail()) && !Boolean.TRUE.equals(u.getIsDeleted()))
                .count();
        assertThat(userCount).isEqualTo(1);
    }

    @Test
    @DisplayName("TC08.3.4 - Cập nhật thông tin phòng ban giữ nguyên Mã code của chính nó không bị báo lỗi trùng")
    void tc08_3_4_updateDepartmentKeepingOwnCodeReturns200() throws Exception {
        Store store = createStore("ST_TC0834", "Chi nhanh TC08.3.4");
        Department itDept = createDepartment("IT_DEPT", "Phong IT", store);

        String payload = objectMapper.writeValueAsString(Map.of(
                "code", "IT_DEPT",
                "name", "Phòng Công Nghệ Thông Tin"
        ));

        mockMvc.perform(put("/api/v1/departments/" + itDept.getId())
                        .header("Authorization", hrAuth.bearerToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.code").value("IT_DEPT"))
                .andExpect(jsonPath("$.data.name").value("Phòng Công Nghệ Thông Tin"));

        Department updated = departmentRepository.findById(itDept.getId()).orElseThrow();
        assertThat(updated.getCode()).isEqualTo("IT_DEPT");
        assertThat(updated.getName()).isEqualTo("Phòng Công Nghệ Thông Tin");
    }
}
