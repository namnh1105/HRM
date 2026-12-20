package com.hainam.worksphere.payroll.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.TestFixtures;
import com.hainam.worksphere.attendance.repository.AttendanceRepository;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.employee.repository.EmployeeRepository;
import com.hainam.worksphere.contract.domain.Contract;
import com.hainam.worksphere.contract.domain.ContractStatus;
import com.hainam.worksphere.contract.domain.ContractType;
import com.hainam.worksphere.contract.repository.ContractRepository;
import com.hainam.worksphere.leave.domain.LeaveRequest;
import com.hainam.worksphere.leave.domain.LeaveRequestStatus;
import com.hainam.worksphere.leave.repository.LeaveRequestRepository;
import com.hainam.worksphere.notification.domain.NotificationType;
import com.hainam.worksphere.notification.service.NotificationService;
import com.hainam.worksphere.payroll.domain.Payroll;
import com.hainam.worksphere.payroll.domain.PayrollStatus;
import com.hainam.worksphere.payroll.dto.request.AutoGeneratePayrollRequest;
import com.hainam.worksphere.payroll.dto.request.CreatePayrollRequest;
import com.hainam.worksphere.payroll.dto.request.UpdatePayrollRequest;
import com.hainam.worksphere.payroll.dto.response.PayrollResponse;
import com.hainam.worksphere.payroll.mapper.PayrollMapper;
import com.hainam.worksphere.payroll.repository.PayrollRepository;
import com.hainam.worksphere.shared.exception.EmployeeNotFoundException;
import com.hainam.worksphere.shared.exception.PayrollNotFoundException;
import com.hainam.worksphere.shared.exception.ValidationException;
import com.hainam.worksphere.user.domain.User;
import com.hainam.worksphere.workshift.repository.EmployeeWorkShiftRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@DisplayName("PayrollService Tests")
class PayrollServiceTest extends BaseUnitTest {

    @Mock
    private PayrollRepository payrollRepository;

    @Mock
    private EmployeeRepository employeeRepository;

    @Mock
    private ContractRepository contractRepository;

    @Mock
    private AttendanceRepository attendanceRepository;

    @Mock
    private EmployeeWorkShiftRepository employeeWorkShiftRepository;

    @Mock
    private LeaveRequestRepository leaveRequestRepository;

    @Mock
    private NotificationService notificationService;

    @Mock
    private PayrollMapper payrollMapper;

    @InjectMocks
    private PayrollService payrollService;

    private Employee testEmployee;
    private Payroll testPayroll;
    private PayrollResponse testPayrollResponse;
    private UUID createdBy;

    @BeforeEach
    void setUp() {
        testEmployee = TestFixtures.createTestEmployee();
        testPayroll = TestFixtures.createTestPayroll();
        testPayroll.setId(UUID.randomUUID());
        testPayroll.setEmployee(testEmployee);
        createdBy = UUID.randomUUID();

        testPayrollResponse = PayrollResponse.builder()
                .id(testPayroll.getId())
                .employeeId(testEmployee.getId())
                .employeeName(testEmployee.getFullName())
                .employeeCode(testEmployee.getEmployeeCode())
                .month(testPayroll.getMonth())
                .year(testPayroll.getYear())
                .baseSalary(testPayroll.getBaseSalary())
                .salaryCoefficient(testPayroll.getSalaryCoefficient())
                .workingDays(testPayroll.getWorkingDays())
                .actualWorkingDays(testPayroll.getActualWorkingDays())
                .status(testPayroll.getStatus())
                .build();
    }

    @Test
    @DisplayName("Should get payroll by ID successfully")
    void shouldGetPayrollByIdSuccessfully() {
        // Given
        UUID payrollId = testPayroll.getId();
        when(payrollRepository.findActiveById(payrollId)).thenReturn(Optional.of(testPayroll));
        when(payrollMapper.toPayrollResponse(testPayroll)).thenReturn(testPayrollResponse);

        // When
        PayrollResponse result = payrollService.getPayrollById(payrollId);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getId()).isEqualTo(payrollId),
            () -> assertThat(result.getEmployeeId()).isEqualTo(testEmployee.getId()),
            () -> verify(payrollRepository).findActiveById(payrollId),
            () -> verify(payrollMapper).toPayrollResponse(testPayroll)
        );
    }

    @Test
    @DisplayName("Should throw PayrollNotFoundException when payroll not found")
    void shouldThrowPayrollNotFoundExceptionWhenNotFound() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        when(payrollRepository.findActiveById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> payrollService.getPayrollById(nonExistentId))
                .isInstanceOf(PayrollNotFoundException.class);

        verify(payrollRepository).findActiveById(nonExistentId);
        verifyNoInteractions(payrollMapper);
    }

    @Test
    @DisplayName("Should create payroll successfully")
    void shouldCreatePayrollSuccessfully() {
        // Given
        CreatePayrollRequest request = CreatePayrollRequest.builder()
                .employeeId(testEmployee.getId())
                .month(1)
                .year(2025)
                .baseSalary(10000000.0)
                .salaryCoefficient(1.0)
                .workingDays(20)
                .actualWorkingDays(20)
                .overtimeHours(0.0)
                .overtimePay(0.0)
                .allowance(500000.0)
                .bonus(1000000.0)
                .socialInsurance(800000.0)
                .healthInsurance(150000.0)
                .unemploymentInsurance(100000.0)
                .personalIncomeTax(500000.0)
                .note("Test payroll")
                .build();

        when(employeeRepository.findActiveById(testEmployee.getId())).thenReturn(Optional.of(testEmployee));
        when(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(testEmployee.getId(), 1, 2025))
                .thenReturn(Optional.empty());
        when(payrollRepository.save(any(Payroll.class))).thenAnswer(invocation -> {
            Payroll saved = invocation.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });
        when(payrollMapper.toPayrollResponse(any(Payroll.class))).thenReturn(testPayrollResponse);

        // When
        PayrollResponse result = payrollService.createPayroll(request, createdBy);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> verify(employeeRepository).findActiveById(testEmployee.getId()),
            () -> verify(payrollRepository).findActiveByEmployeeIdAndMonthAndYear(testEmployee.getId(), 1, 2025)
        );

        // Verify auto-calculated fields via the saved payroll
        // proratedSalary = (10000000 * 1.0 / 20) * 20 = 10000000
        // totalIncome = 10000000 + 0 + 500000 + 1000000 = 11500000
        // totalDeductions = 800000 + 150000 + 100000 + 500000 = 1550000
        // netSalary = 11500000 - 1550000 = 9950000
        verify(payrollRepository).save(argThat(payroll ->
                payroll.getTotalIncome() == 11500000.0
                && payroll.getTotalDeductions() == 1550000.0
                && payroll.getNetSalary() == 9950000.0
                && payroll.getStatus() == PayrollStatus.DRAFT
        ));
    }

    @Test
    @DisplayName("Should throw ValidationException when duplicate payroll exists")
    void shouldThrowValidationExceptionWhenDuplicatePayrollExists() {
        // Given
        CreatePayrollRequest request = CreatePayrollRequest.builder()
                .employeeId(testEmployee.getId())
                .month(1)
                .year(2025)
                .baseSalary(15000000.0)
                .workingDays(22)
                .actualWorkingDays(22)
                .build();

        when(employeeRepository.findActiveById(testEmployee.getId())).thenReturn(Optional.of(testEmployee));
        when(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(testEmployee.getId(), 1, 2025))
                .thenReturn(Optional.of(testPayroll));

        // When & Then
        assertThatThrownBy(() -> payrollService.createPayroll(request, createdBy))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("Payroll already exists");

        verify(payrollRepository, never()).save(any(Payroll.class));
    }

    @Test
    @DisplayName("Should get payrolls by employee ID successfully")
    void shouldGetPayrollsByEmployeeIdSuccessfully() {
        // Given
        UUID employeeId = testEmployee.getId();
        List<Payroll> payrolls = Arrays.asList(testPayroll);
        when(payrollRepository.findActiveByEmployeeId(employeeId)).thenReturn(payrolls);
        when(payrollMapper.toPayrollResponse(any(Payroll.class))).thenReturn(testPayrollResponse);

        // When
        List<PayrollResponse> result = payrollService.getByEmployeeId(employeeId);

        // Then
        assertAll(
            () -> assertThat(result).hasSize(1),
            () -> verify(payrollRepository).findActiveByEmployeeId(employeeId),
            () -> verify(payrollMapper).toPayrollResponse(testPayroll)
        );
    }

    @Test
    @DisplayName("Should get payrolls by month and year successfully")
    void shouldGetPayrollsByMonthAndYearSuccessfully() {
        // Given
        Integer month = 1;
        Integer year = 2025;
        List<Payroll> payrolls = Arrays.asList(testPayroll);
        when(payrollRepository.findActiveByMonthAndYear(month, year)).thenReturn(payrolls);
        when(payrollMapper.toPayrollResponse(any(Payroll.class))).thenReturn(testPayrollResponse);

        // When
        List<PayrollResponse> result = payrollService.getByMonthAndYear(month, year);

        // Then
        assertAll(
            () -> assertThat(result).hasSize(1),
            () -> verify(payrollRepository).findActiveByMonthAndYear(month, year),
            () -> verify(payrollMapper).toPayrollResponse(testPayroll)
        );
    }

    @Test
    @DisplayName("Should update payroll successfully")
    void shouldUpdatePayrollSuccessfully() {
        // Given
        UUID payrollId = testPayroll.getId();
        UUID updatedBy = UUID.randomUUID();
        UpdatePayrollRequest request = UpdatePayrollRequest.builder()
                .baseSalary(18000000.0)
                .bonus(2000000.0)
                .note("Updated payroll")
                .build();

        when(payrollRepository.findActiveById(payrollId)).thenReturn(Optional.of(testPayroll));
        when(payrollRepository.save(any(Payroll.class))).thenReturn(testPayroll);
        when(payrollMapper.toPayrollResponse(testPayroll)).thenReturn(testPayrollResponse);

        // When
        PayrollResponse result = payrollService.updatePayroll(payrollId, request, updatedBy);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> verify(payrollRepository).findActiveById(payrollId),
            () -> verify(payrollRepository).save(any(Payroll.class)),
            () -> verify(payrollMapper).toPayrollResponse(testPayroll)
        );
    }

    @Test
    @DisplayName("Should confirm payroll successfully")
    void shouldConfirmPayrollSuccessfully() {
        // Given
        UUID payrollId = testPayroll.getId();
        UUID updatedBy = UUID.randomUUID();
        testPayroll.setStatus(PayrollStatus.DRAFT);

        PayrollResponse confirmedResponse = PayrollResponse.builder()
                .id(payrollId)
                .status(PayrollStatus.CONFIRMED)
                .build();

        when(payrollRepository.findActiveById(payrollId)).thenReturn(Optional.of(testPayroll));
        when(payrollRepository.save(any(Payroll.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(payrollMapper.toPayrollResponse(any(Payroll.class))).thenReturn(confirmedResponse);

        // When
        PayrollResponse result = payrollService.confirmPayroll(payrollId, updatedBy);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getStatus()).isEqualTo(PayrollStatus.CONFIRMED),
            () -> verify(payrollRepository).findActiveById(payrollId),
            () -> verify(payrollRepository).save(any(Payroll.class))
        );
    }

    @Test
    @DisplayName("Should throw ValidationException when confirming non-DRAFT payroll")
    void shouldThrowValidationExceptionWhenConfirmingNonDraftPayroll() {
        // Given
        UUID payrollId = testPayroll.getId();
        UUID updatedBy = UUID.randomUUID();
        testPayroll.setStatus(PayrollStatus.CONFIRMED);

        when(payrollRepository.findActiveById(payrollId)).thenReturn(Optional.of(testPayroll));

        // When & Then
        assertThatThrownBy(() -> payrollService.confirmPayroll(payrollId, updatedBy))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("Only DRAFT payrolls can be confirmed");

        verify(payrollRepository).findActiveById(payrollId);
        verify(payrollRepository, never()).save(any(Payroll.class));
    }

    @Test
    @DisplayName("Should soft delete payroll successfully")
    void shouldSoftDeletePayrollSuccessfully() {
        // Given
        UUID payrollId = testPayroll.getId();
        UUID deletedBy = UUID.randomUUID();

        when(payrollRepository.findActiveById(payrollId)).thenReturn(Optional.of(testPayroll));
        when(payrollRepository.save(any(Payroll.class))).thenReturn(testPayroll);

        // When
        payrollService.deletePayroll(payrollId, deletedBy);

        // Then
        verify(payrollRepository).findActiveById(payrollId);
        verify(payrollRepository).save(argThat(payroll ->
                payroll.getIsDeleted()
                && payroll.getDeletedAt() != null
                && payroll.getDeletedBy().equals(deletedBy)
        ));
    }

    @Test
    @DisplayName("Should resolve base salary from active contract when baseSalary is null")
    void shouldResolveBaseSalaryFromActiveContractWhenNotProvided() {
        // Given
        CreatePayrollRequest request = CreatePayrollRequest.builder()
                .employeeId(testEmployee.getId())
                .month(2)
                .year(2025)
                .baseSalary(null)
                .workingDays(20)
                .actualWorkingDays(20)
                .build();

        Contract activeContract = TestFixtures.createTestContract();
        activeContract.setBaseSalary(12000000.0);
        activeContract.setStatus(ContractStatus.ACTIVE);

        when(employeeRepository.findActiveById(testEmployee.getId())).thenReturn(Optional.of(testEmployee));
        when(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(testEmployee.getId(), 2, 2025))
                .thenReturn(Optional.empty());
        when(contractRepository.findActiveByEmployeeIdAndStatus(testEmployee.getId(), ContractStatus.ACTIVE))
                .thenReturn(List.of(activeContract));
        when(payrollRepository.save(any(Payroll.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(payrollMapper.toPayrollResponse(any(Payroll.class))).thenReturn(testPayrollResponse);

        // When
        PayrollResponse result = payrollService.createPayroll(request, createdBy);

        // Then
        assertThat(result).isNotNull();
        verify(contractRepository).findActiveByEmployeeIdAndStatus(testEmployee.getId(), ContractStatus.ACTIVE);
        verify(payrollRepository).save(argThat(payroll ->
                payroll.getBaseSalary() == 12000000.0
                && payroll.getTotalIncome() == 12000000.0
                && payroll.getNetSalary() == 12000000.0
        ));
    }

    @Test
    @DisplayName("Should throw ValidationException when baseSalary is null and no active contract exists")
    void shouldThrowValidationExceptionWhenBaseSalaryNullAndNoActiveContract() {
        // Given
        CreatePayrollRequest request = CreatePayrollRequest.builder()
                .employeeId(testEmployee.getId())
                .month(2)
                .year(2025)
                .baseSalary(null)
                .workingDays(22)
                .actualWorkingDays(22)
                .build();

        when(employeeRepository.findActiveById(testEmployee.getId())).thenReturn(Optional.of(testEmployee));
        when(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(testEmployee.getId(), 2, 2025))
                .thenReturn(Optional.empty());
        when(contractRepository.findActiveByEmployeeIdAndStatus(testEmployee.getId(), ContractStatus.ACTIVE))
                .thenReturn(Collections.emptyList());

        // When & Then
        assertThatThrownBy(() -> payrollService.createPayroll(request, createdBy))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("No active contract found");

        verify(payrollRepository, never()).save(any(Payroll.class));
        verifyNoInteractions(payrollMapper);
    }

    @Test
    @DisplayName("Should throw EmployeeNotFoundException when creating payroll for unknown employee")
    void shouldThrowEmployeeNotFoundExceptionWhenCreatingPayrollForUnknownEmployee() {
        // Given
        UUID unknownEmployeeId = UUID.randomUUID();
        CreatePayrollRequest request = CreatePayrollRequest.builder()
                .employeeId(unknownEmployeeId)
                .month(1)
                .year(2025)
                .baseSalary(15000000.0)
                .workingDays(22)
                .actualWorkingDays(22)
                .build();

        when(employeeRepository.findActiveById(unknownEmployeeId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> payrollService.createPayroll(request, createdBy))
                .isInstanceOf(EmployeeNotFoundException.class);

        verify(payrollRepository, never()).save(any(Payroll.class));
        verifyNoInteractions(payrollMapper);
    }

    @Test
    @DisplayName("Should throw PayrollNotFoundException when updating non-existent payroll")
    void shouldThrowPayrollNotFoundExceptionWhenUpdatingNonExistentPayroll() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        UpdatePayrollRequest request = UpdatePayrollRequest.builder().baseSalary(18000000.0).build();
        when(payrollRepository.findActiveById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> payrollService.updatePayroll(nonExistentId, request, createdBy))
                .isInstanceOf(PayrollNotFoundException.class);

        verify(payrollRepository, never()).save(any(Payroll.class));
    }

    @Test
    @DisplayName("Should throw PayrollNotFoundException when confirming non-existent payroll")
    void shouldThrowPayrollNotFoundExceptionWhenConfirmingNonExistentPayroll() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        when(payrollRepository.findActiveById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> payrollService.confirmPayroll(nonExistentId, createdBy))
                .isInstanceOf(PayrollNotFoundException.class);

        verify(payrollRepository, never()).save(any(Payroll.class));
    }

    @Test
    @DisplayName("Should throw PayrollNotFoundException when deleting non-existent payroll")
    void shouldThrowPayrollNotFoundExceptionWhenDeletingNonExistentPayroll() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        when(payrollRepository.findActiveById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> payrollService.deletePayroll(nonExistentId, createdBy))
                .isInstanceOf(PayrollNotFoundException.class);

        verify(payrollRepository, never()).save(any(Payroll.class));
    }

    @Test
    @DisplayName("Should guard against zero workingDays and send SALARY notification on create and update")
    void shouldGuardZeroWorkingDaysAndSendNotifications() {
        User user = TestFixtures.createTestUser();
        testEmployee.setUser(user);

        CreatePayrollRequest req = CreatePayrollRequest.builder()
                .employeeId(testEmployee.getId())
                .month(3)
                .year(2025)
                .baseSalary(10000000.0)
                .workingDays(0)
                .actualWorkingDays(null)
                .build();

        when(employeeRepository.findActiveById(testEmployee.getId())).thenReturn(Optional.of(testEmployee));
        when(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(testEmployee.getId(), 3, 2025))
                .thenReturn(Optional.empty());
        when(payrollRepository.save(any(Payroll.class))).thenAnswer(inv -> inv.getArgument(0));
        when(payrollMapper.toPayrollResponse(any(Payroll.class))).thenReturn(testPayrollResponse);

        payrollService.createPayroll(req, createdBy);

        verify(payrollRepository).save(argThat(p -> p.getTotalIncome() == 10000000.0 && p.getNetSalary() == 10000000.0));
        verify(notificationService).sendNotification(eq(user.getId()), eq(NotificationType.SALARY), eq("New Salary Slip"), anyString());

        // Update all fields & verify notification
        testPayroll.setEmployee(testEmployee);
        UpdatePayrollRequest updateReq = UpdatePayrollRequest.builder()
                .baseSalary(15000000.0)
                .salaryCoefficient(1.1)
                .workingDays(22)
                .actualWorkingDays(20)
                .overtimeHours(5.0)
                .overtimePay(1000000.0)
                .allowance(500000.0)
                .bonus(500000.0)
                .socialInsurance(1000000.0)
                .healthInsurance(200000.0)
                .unemploymentInsurance(150000.0)
                .personalIncomeTax(300000.0)
                .latePenalty(100000.0)
                .lateCount(2)
                .status(PayrollStatus.DRAFT)
                .paymentDate(LocalDate.of(2025, 4, 5))
                .note("Full update")
                .build();

        when(payrollRepository.findActiveById(testPayroll.getId())).thenReturn(Optional.of(testPayroll));
        payrollService.updatePayroll(testPayroll.getId(), updateReq, createdBy);
        verify(notificationService).sendNotification(eq(user.getId()), eq(NotificationType.SALARY), eq("Salary Slip Updated"), anyString());
    }

    @Test
    @DisplayName("Should throw ValidationException on autoGeneratePayrolls when month or year is null")
    void shouldThrowWhenAutoGenerateMissingMonthOrYear() {
        assertThatThrownBy(() -> payrollService.autoGeneratePayrolls(
                AutoGeneratePayrollRequest.builder().month(null).year(2025).build(), createdBy))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("Month and year are required");

        assertThatThrownBy(() -> payrollService.autoGeneratePayrolls(
                AutoGeneratePayrollRequest.builder().month(3).year(null).build(), createdBy))
                .isInstanceOf(ValidationException.class);
    }

    @Test
    @DisplayName("Should auto-generate payrolls for MONTHLY and non-MONTHLY contracts including approved leaves and penalties")
    void shouldAutoGeneratePayrollsForMonthlyAndShiftContracts() {
        Employee monthlyEmp = TestFixtures.createTestEmployee("monthly@test.com");
        Employee shiftEmp = TestFixtures.createTestEmployee("shift@test.com");
        LocalDate start = LocalDate.of(2025, 3, 1);
        LocalDate end = LocalDate.of(2025, 3, 31);

        Contract monthlyContract = Contract.builder()
                .employee(monthlyEmp).contractType(ContractType.MONTHLY)
                .baseSalary(20000000.0).salaryCoefficient(1.0).allowance(500000.0)
                .status(ContractStatus.ACTIVE).build();
        Contract shiftContract = Contract.builder()
                .employee(shiftEmp).contractType(ContractType.PROBATION)
                .baseSalary(200000.0).salaryCoefficient(null).allowance(null)
                .status(ContractStatus.ACTIVE).build();

        LeaveRequest approvedLeave = LeaveRequest.builder()
                .employee(monthlyEmp).startDate(LocalDate.of(2025, 3, 10)).endDate(LocalDate.of(2025, 3, 11))
                .status(LeaveRequestStatus.APPROVED).build();
        LeaveRequest pendingLeave = LeaveRequest.builder()
                .employee(monthlyEmp).startDate(LocalDate.of(2025, 3, 15)).endDate(LocalDate.of(2025, 3, 15))
                .status(LeaveRequestStatus.PENDING).build();

        when(employeeRepository.findAllActiveList()).thenReturn(List.of(monthlyEmp, shiftEmp));
        when(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(any(), eq(3), eq(2025))).thenReturn(Optional.empty());
        when(contractRepository.findActiveByEmployeeIdAndStatus(monthlyEmp.getId(), ContractStatus.ACTIVE))
                .thenReturn(List.of(monthlyContract));
        when(contractRepository.findActiveByEmployeeIdAndStatus(shiftEmp.getId(), ContractStatus.ACTIVE))
                .thenReturn(List.of(shiftContract));

        // Monthly: 20 scheduled, 18 attended + 2 approved leave days = 20/20, 60 late mins * 100k/hr = 100k penalty
        when(employeeWorkShiftRepository.countActiveByEmployeeIdAndDateBetween(monthlyEmp.getId(), start, end)).thenReturn(20L);
        when(attendanceRepository.countPresentByEmployeeIdAndWorkDateBetween(monthlyEmp.getId(), start, end)).thenReturn(18L);
        when(attendanceRepository.countLateByEmployeeIdAndWorkDateBetween(monthlyEmp.getId(), start, end)).thenReturn(1L);
        when(attendanceRepository.sumWorkingHoursByEmployeeIdAndWorkDateBetween(monthlyEmp.getId(), start, end)).thenReturn(144.0);
        when(attendanceRepository.sumLateMinutesByEmployeeIdAndWorkDateBetween(monthlyEmp.getId(), start, end)).thenReturn(60L);
        when(leaveRequestRepository.findActiveByEmployeeIdAndStartDateBetween(monthlyEmp.getId(), start, end))
                .thenReturn(List.of(approvedLeave, pendingLeave));

        // Shift-based: 0 scheduled, 5 attended -> base = 200k * 5 = 1M, 2 late * 50k/shift = 100k penalty
        when(employeeWorkShiftRepository.countActiveByEmployeeIdAndDateBetween(shiftEmp.getId(), start, end)).thenReturn(0L);
        when(attendanceRepository.countPresentByEmployeeIdAndWorkDateBetween(shiftEmp.getId(), start, end)).thenReturn(5L);
        when(attendanceRepository.countLateByEmployeeIdAndWorkDateBetween(shiftEmp.getId(), start, end)).thenReturn(2L);
        when(attendanceRepository.sumWorkingHoursByEmployeeIdAndWorkDateBetween(shiftEmp.getId(), start, end)).thenReturn(40.0);

        when(payrollRepository.save(any(Payroll.class))).thenAnswer(inv -> inv.getArgument(0));
        when(payrollMapper.toPayrollResponse(any(Payroll.class))).thenReturn(testPayrollResponse);

        AutoGeneratePayrollRequest request = AutoGeneratePayrollRequest.builder()
                .month(3).year(2025)
                .latePenaltyPerHour(100000.0)
                .latePenaltyPerShift(50000.0)
                .allowance(200000.0)
                .overwriteExisting(false)
                .build();

        List<PayrollResponse> results = payrollService.autoGeneratePayrolls(request, createdBy);

        assertThat(results).hasSize(2);
        verify(payrollRepository).save(argThat(p ->
                p.getEmployee().equals(monthlyEmp)
                && p.getBaseSalary() == 20000000.0
                && p.getAllowance() == 700000.0
                && p.getLatePenalty() == 100000.0
        ));
        verify(payrollRepository).save(argThat(p ->
                p.getEmployee().equals(shiftEmp)
                && p.getBaseSalary() == 1000000.0
                && p.getWorkingDays() == 1
                && p.getLatePenalty() == 100000.0
        ));
    }

    @Test
    @DisplayName("Should respect overwriteExisting flag and skip CONFIRMED payrolls on autoGeneratePayrolls")
    void shouldHandleExistingPayrollsDuringAutoGenerate() {
        Employee empKeep = TestFixtures.createTestEmployee("keep@test.com");
        Employee empConfirmed = TestFixtures.createTestEmployee("confirmed@test.com");
        Employee empOverwrite = TestFixtures.createTestEmployee("overwrite@test.com");

        Payroll draftKeep = Payroll.builder().id(UUID.randomUUID()).employee(empKeep).status(PayrollStatus.DRAFT).build();
        Payroll confirmedExisting = Payroll.builder().id(UUID.randomUUID()).employee(empConfirmed).status(PayrollStatus.CONFIRMED).build();
        Payroll draftOverwrite = Payroll.builder().id(UUID.randomUUID()).employee(empOverwrite).status(PayrollStatus.DRAFT).build();

        // Case 1: overwriteExisting = false -> returns existing without saving
        when(employeeRepository.findAllActiveList()).thenReturn(List.of(empKeep));
        when(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(empKeep.getId(), 4, 2025)).thenReturn(Optional.of(draftKeep));
        when(payrollMapper.toPayrollResponse(draftKeep)).thenReturn(testPayrollResponse);

        List<PayrollResponse> keepRes = payrollService.autoGeneratePayrolls(
                AutoGeneratePayrollRequest.builder().month(4).year(2025).overwriteExisting(false).build(), createdBy);
        assertThat(keepRes).hasSize(1);
        verify(payrollRepository, never()).save(any());

        // Case 2: overwriteExisting = true -> skips CONFIRMED, overwrites DRAFT
        Contract activeContract = Contract.builder()
                .employee(empOverwrite).contractType(ContractType.MONTHLY).baseSalary(10000000.0).status(ContractStatus.ACTIVE).build();
        when(employeeRepository.findAllActiveList()).thenReturn(List.of(empConfirmed, empOverwrite));
        when(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(empConfirmed.getId(), 4, 2025)).thenReturn(Optional.of(confirmedExisting));
        when(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(empOverwrite.getId(), 4, 2025)).thenReturn(Optional.of(draftOverwrite));
        when(contractRepository.findActiveByEmployeeIdAndStatus(empOverwrite.getId(), ContractStatus.ACTIVE)).thenReturn(List.of(activeContract));
        when(employeeWorkShiftRepository.countActiveByEmployeeIdAndDateBetween(eq(empOverwrite.getId()), any(), any())).thenReturn(0L);
        when(attendanceRepository.countPresentByEmployeeIdAndWorkDateBetween(eq(empOverwrite.getId()), any(), any())).thenReturn(10L);
        when(attendanceRepository.countLateByEmployeeIdAndWorkDateBetween(eq(empOverwrite.getId()), any(), any())).thenReturn(0L);
        when(attendanceRepository.sumWorkingHoursByEmployeeIdAndWorkDateBetween(eq(empOverwrite.getId()), any(), any())).thenReturn(80.0);
        when(attendanceRepository.sumLateMinutesByEmployeeIdAndWorkDateBetween(eq(empOverwrite.getId()), any(), any())).thenReturn(0L);
        when(leaveRequestRepository.findActiveByEmployeeIdAndStartDateBetween(eq(empOverwrite.getId()), any(), any())).thenReturn(Collections.emptyList());
        when(payrollRepository.save(draftOverwrite)).thenReturn(draftOverwrite);
        when(payrollMapper.toPayrollResponse(any(Payroll.class))).thenReturn(testPayrollResponse);

        List<PayrollResponse> overwriteRes = payrollService.autoGeneratePayrolls(
                AutoGeneratePayrollRequest.builder().month(4).year(2025).overwriteExisting(true).build(), createdBy);
        assertThat(overwriteRes).hasSize(2);
        verify(payrollRepository, times(1)).save(draftOverwrite);
    }

    @Test
    @DisplayName("Should throw ValidationException on autoGeneratePayrolls when all employees skipped")
    void shouldThrowWhenNoEligibleEmployeesForAutoGenerate() {
        Employee noContractEmp = TestFixtures.createTestEmployee("nc@test.com");
        Employee noAttendanceEmp = TestFixtures.createTestEmployee("na@test.com");
        Contract contract = Contract.builder().employee(noAttendanceEmp).contractType(ContractType.MONTHLY).status(ContractStatus.ACTIVE).build();

        when(employeeRepository.findAllActiveList()).thenReturn(List.of(noContractEmp, noAttendanceEmp));
        when(payrollRepository.findActiveByEmployeeIdAndMonthAndYear(any(), eq(5), eq(2025))).thenReturn(Optional.empty());
        when(contractRepository.findActiveByEmployeeIdAndStatus(noContractEmp.getId(), ContractStatus.ACTIVE)).thenReturn(Collections.emptyList());
        when(contractRepository.findActiveByEmployeeIdAndStatus(noAttendanceEmp.getId(), ContractStatus.ACTIVE)).thenReturn(List.of(contract));
        when(employeeWorkShiftRepository.countActiveByEmployeeIdAndDateBetween(eq(noAttendanceEmp.getId()), any(), any())).thenReturn(0L);
        when(attendanceRepository.countPresentByEmployeeIdAndWorkDateBetween(eq(noAttendanceEmp.getId()), any(), any())).thenReturn(0L);

        assertThatThrownBy(() -> payrollService.autoGeneratePayrolls(
                AutoGeneratePayrollRequest.builder().month(5).year(2025).build(), createdBy))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("Thiếu hợp đồng: 1")
                .hasMessageContaining("không có chấm công: 1");
    }

    @Test
    @DisplayName("Should get all active payrolls successfully")
    void shouldGetAllPayrollsSuccessfully() {
        when(payrollRepository.findAllActive()).thenReturn(List.of(testPayroll));
        when(payrollMapper.toPayrollResponse(testPayroll)).thenReturn(testPayrollResponse);

        assertThat(payrollService.getAllPayrolls()).hasSize(1);
    }
}
