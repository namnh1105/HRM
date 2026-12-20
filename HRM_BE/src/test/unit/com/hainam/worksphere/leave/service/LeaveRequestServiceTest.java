package com.hainam.worksphere.leave.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.TestFixtures;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.employee.repository.EmployeeRepository;
import com.hainam.worksphere.leave.domain.LeaveRequest;
import com.hainam.worksphere.leave.domain.LeaveRequestStatus;
import com.hainam.worksphere.leave.domain.LeaveType;
import com.hainam.worksphere.leave.dto.request.ApproveLeaveRequestDto;
import com.hainam.worksphere.leave.dto.request.CreateLeaveRequestDto;
import com.hainam.worksphere.leave.dto.response.LeaveRequestResponse;
import com.hainam.worksphere.leave.mapper.LeaveRequestMapper;
import com.hainam.worksphere.leave.repository.LeaveRequestRepository;
import com.hainam.worksphere.notification.domain.NotificationType;
import com.hainam.worksphere.notification.service.NotificationService;
import com.hainam.worksphere.shared.dto.ResourceStatsResponse;
import com.hainam.worksphere.shared.exception.EmployeeNotFoundException;
import com.hainam.worksphere.shared.exception.LeaveRequestNotFoundException;
import com.hainam.worksphere.shared.exception.ValidationException;
import com.hainam.worksphere.user.domain.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@DisplayName("LeaveRequestService Tests")
class LeaveRequestServiceTest extends BaseUnitTest {

    @Mock
    private LeaveRequestRepository leaveRequestRepository;

    @Mock
    private EmployeeRepository employeeRepository;

    @Mock
    private LeaveRequestMapper leaveRequestMapper;

    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private LeaveRequestService leaveRequestService;

    private Employee testEmployee;
    private Employee testApprover;
    private LeaveRequest testLeaveRequest;
    private LeaveRequestResponse testLeaveRequestResponse;
    private UUID employeeId;
    private UUID approverId;
    private UUID leaveRequestId;

    @BeforeEach
    void setUp() {
        testEmployee = TestFixtures.createTestEmployee();
        employeeId = testEmployee.getId();

        testApprover = TestFixtures.createTestEmployee("approver@example.com");
        approverId = testApprover.getId();

        testLeaveRequest = TestFixtures.createTestLeaveRequest();
        testLeaveRequest.setId(UUID.randomUUID());
        testLeaveRequest.setEmployee(testEmployee);
        leaveRequestId = testLeaveRequest.getId();

        testLeaveRequestResponse = LeaveRequestResponse.builder()
                .id(leaveRequestId)
                .employeeId(employeeId)
                .employeeName(testEmployee.getFullName())
                .leaveType(LeaveType.ANNUAL_LEAVE.name())
                .startDate(testLeaveRequest.getStartDate())
                .endDate(testLeaveRequest.getEndDate())
                .totalDays(testLeaveRequest.getTotalDays())
                .reason(testLeaveRequest.getReason())
                .status(LeaveRequestStatus.PENDING.name())
                .createdAt(Instant.now())
                .build();
    }

    @Test
    @DisplayName("Should create leave request successfully")
    void shouldCreateLeaveRequestSuccessfully() {
        // Given
        CreateLeaveRequestDto request = CreateLeaveRequestDto.builder()
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.now().plusDays(1))
                .endDate(LocalDate.now().plusDays(3))
                .reason("Personal vacation")
                .build();

        when(employeeRepository.findActiveById(employeeId)).thenReturn(Optional.of(testEmployee));
        when(leaveRequestRepository.save(any(LeaveRequest.class))).thenReturn(testLeaveRequest);
        when(leaveRequestMapper.toLeaveRequestResponse(testLeaveRequest)).thenReturn(testLeaveRequestResponse);

        // When
        LeaveRequestResponse result = leaveRequestService.createLeaveRequest(employeeId, request);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getEmployeeId()).isEqualTo(employeeId),
            () -> assertThat(result.getLeaveType()).isEqualTo(LeaveType.ANNUAL_LEAVE.name()),
            () -> assertThat(result.getStatus()).isEqualTo(LeaveRequestStatus.PENDING.name()),
            () -> verify(employeeRepository).findActiveById(employeeId),
            () -> verify(leaveRequestRepository).save(any(LeaveRequest.class)),
            () -> verify(leaveRequestMapper).toLeaveRequestResponse(testLeaveRequest)
        );
    }

    @Test
    @DisplayName("Should throw ValidationException when end date is before start date")
    void shouldThrowWhenEndDateBeforeStartDate() {
        // Given
        CreateLeaveRequestDto request = CreateLeaveRequestDto.builder()
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.now().plusDays(5))
                .endDate(LocalDate.now().plusDays(2))
                .reason("Invalid dates")
                .build();

        when(employeeRepository.findActiveById(employeeId)).thenReturn(Optional.of(testEmployee));

        // When & Then
        assertThatThrownBy(() -> leaveRequestService.createLeaveRequest(employeeId, request))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("End date must not be before start date");

        verify(employeeRepository).findActiveById(employeeId);
        verify(leaveRequestRepository, never()).save(any(LeaveRequest.class));
        verifyNoInteractions(leaveRequestMapper);
    }

    @Test
    @DisplayName("Should approve leave request successfully")
    void shouldApproveLeaveRequestSuccessfully() {
        // Given
        ApproveLeaveRequestDto request = ApproveLeaveRequestDto.builder()
                .approved(true)
                .comment("Approved by manager")
                .build();

        LeaveRequestResponse approvedResponse = LeaveRequestResponse.builder()
                .id(leaveRequestId)
                .employeeId(employeeId)
                .status(LeaveRequestStatus.APPROVED.name())
                .approverId(approverId)
                .approvedAt(Instant.now())
                .approverComment("Approved by manager")
                .build();

        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));
        when(employeeRepository.findActiveById(approverId)).thenReturn(Optional.of(testApprover));
        when(leaveRequestRepository.save(any(LeaveRequest.class))).thenReturn(testLeaveRequest);
        when(leaveRequestMapper.toLeaveRequestResponse(testLeaveRequest)).thenReturn(approvedResponse);

        // When
        LeaveRequestResponse result = leaveRequestService.approveLeaveRequest(leaveRequestId, approverId, request);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getStatus()).isEqualTo(LeaveRequestStatus.APPROVED.name()),
            () -> assertThat(result.getApproverId()).isEqualTo(approverId),
            () -> assertThat(result.getApprovedAt()).isNotNull(),
            () -> assertThat(testLeaveRequest.getStatus()).isEqualTo(LeaveRequestStatus.APPROVED),
            () -> assertThat(testLeaveRequest.getApprover()).isEqualTo(testApprover),
            () -> assertThat(testLeaveRequest.getApprovedAt()).isNotNull(),
            () -> verify(leaveRequestRepository).findActiveById(leaveRequestId),
            () -> verify(employeeRepository).findActiveById(approverId),
            () -> verify(leaveRequestRepository).save(any(LeaveRequest.class))
        );
    }

    @Test
    @DisplayName("Should reject leave request successfully")
    void shouldRejectLeaveRequestSuccessfully() {
        // Given
        ApproveLeaveRequestDto request = ApproveLeaveRequestDto.builder()
                .approved(false)
                .comment("Insufficient leave balance")
                .build();

        LeaveRequestResponse rejectedResponse = LeaveRequestResponse.builder()
                .id(leaveRequestId)
                .employeeId(employeeId)
                .status(LeaveRequestStatus.REJECTED.name())
                .approverId(approverId)
                .approverComment("Insufficient leave balance")
                .build();

        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));
        when(employeeRepository.findActiveById(approverId)).thenReturn(Optional.of(testApprover));
        when(leaveRequestRepository.save(any(LeaveRequest.class))).thenReturn(testLeaveRequest);
        when(leaveRequestMapper.toLeaveRequestResponse(testLeaveRequest)).thenReturn(rejectedResponse);

        // When
        LeaveRequestResponse result = leaveRequestService.approveLeaveRequest(leaveRequestId, approverId, request);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getStatus()).isEqualTo(LeaveRequestStatus.REJECTED.name()),
            () -> assertThat(testLeaveRequest.getStatus()).isEqualTo(LeaveRequestStatus.REJECTED),
            () -> verify(leaveRequestRepository).findActiveById(leaveRequestId),
            () -> verify(employeeRepository).findActiveById(approverId),
            () -> verify(leaveRequestRepository).save(any(LeaveRequest.class))
        );
    }

    @Test
    @DisplayName("Should throw ValidationException when approving non-pending request")
    void shouldThrowWhenApprovingNonPendingRequest() {
        // Given
        testLeaveRequest.setStatus(LeaveRequestStatus.APPROVED);

        ApproveLeaveRequestDto request = ApproveLeaveRequestDto.builder()
                .approved(true)
                .comment("Trying to approve again")
                .build();

        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));

        // When & Then
        assertThatThrownBy(() -> leaveRequestService.approveLeaveRequest(leaveRequestId, approverId, request))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("Only PENDING leave requests can be approved or rejected");

        verify(leaveRequestRepository).findActiveById(leaveRequestId);
        verify(employeeRepository, never()).findActiveById(any(UUID.class));
    }

    @Test
    @DisplayName("Should not allow employees to view another employee's leave request")
    void shouldDenyAnotherUsersLeaveRequest() {
        UUID ownerId = UUID.randomUUID();
        testEmployee.setUser(User.builder().id(ownerId).build());
        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));

        assertThatThrownBy(() -> leaveRequestService.getLeaveRequestByIdForUser(
                leaveRequestId, UUID.randomUUID(), false))
                .isInstanceOf(org.springframework.security.access.AccessDeniedException.class);

        verify(leaveRequestMapper, never()).toLeaveRequestResponse(any(LeaveRequest.class));
    }

    @Test
    @DisplayName("Should not allow an employee to approve their own leave request")
    void shouldDenySelfApproval() {
        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));
        when(employeeRepository.findActiveById(employeeId)).thenReturn(Optional.of(testEmployee));
        ApproveLeaveRequestDto request = ApproveLeaveRequestDto.builder()
                .approved(true)
                .comment("Self approval")
                .build();

        assertThatThrownBy(() -> leaveRequestService.approveLeaveRequest(leaveRequestId, employeeId, request))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("cannot approve your own");

        verify(leaveRequestRepository, never()).save(any(LeaveRequest.class));
        verify(leaveRequestRepository, never()).save(any(LeaveRequest.class));
    }

    @Test
    @DisplayName("Should cancel leave request successfully")
    void shouldCancelLeaveRequestSuccessfully() {
        // Given
        LeaveRequestResponse cancelledResponse = LeaveRequestResponse.builder()
                .id(leaveRequestId)
                .employeeId(employeeId)
                .status(LeaveRequestStatus.CANCELLED.name())
                .build();

        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));
        when(leaveRequestRepository.save(any(LeaveRequest.class))).thenReturn(testLeaveRequest);
        when(leaveRequestMapper.toLeaveRequestResponse(testLeaveRequest)).thenReturn(cancelledResponse);

        // When
        LeaveRequestResponse result = leaveRequestService.cancelLeaveRequest(leaveRequestId, employeeId);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getStatus()).isEqualTo(LeaveRequestStatus.CANCELLED.name()),
            () -> assertThat(testLeaveRequest.getStatus()).isEqualTo(LeaveRequestStatus.CANCELLED),
            () -> verify(leaveRequestRepository).findActiveById(leaveRequestId),
            () -> verify(leaveRequestRepository).save(any(LeaveRequest.class)),
            () -> verify(leaveRequestMapper).toLeaveRequestResponse(testLeaveRequest)
        );
    }

    @Test
    @DisplayName("Should throw ValidationException when cancelling non-pending request")
    void shouldThrowWhenCancellingNonPendingRequest() {
        // Given
        testLeaveRequest.setStatus(LeaveRequestStatus.APPROVED);

        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));

        // When & Then
        assertThatThrownBy(() -> leaveRequestService.cancelLeaveRequest(leaveRequestId, employeeId))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("Only PENDING leave requests can be cancelled");

        verify(leaveRequestRepository).findActiveById(leaveRequestId);
        verify(leaveRequestRepository, never()).save(any(LeaveRequest.class));
        verifyNoInteractions(leaveRequestMapper);
    }

    @Test
    @DisplayName("Should get my leave requests successfully")
    void shouldGetMyLeaveRequestsSuccessfully() {
        // Given
        Pageable pageable = PageRequest.of(0, 10);
        LeaveRequest leaveRequest1 = TestFixtures.createTestLeaveRequest();
        leaveRequest1.setEmployee(testEmployee);
        LeaveRequest leaveRequest2 = TestFixtures.createTestLeaveRequest();
        leaveRequest2.setEmployee(testEmployee);

        List<LeaveRequest> leaveRequests = Arrays.asList(leaveRequest1, leaveRequest2);
        Page<LeaveRequest> leaveRequestPage = new PageImpl<>(leaveRequests, pageable, leaveRequests.size());

        when(leaveRequestRepository.findActiveByEmployeeId(eq(employeeId), eq(pageable))).thenReturn(leaveRequestPage);
        when(leaveRequestMapper.toLeaveRequestResponse(any(LeaveRequest.class))).thenReturn(testLeaveRequestResponse);

        // When
        Page<LeaveRequestResponse> result = leaveRequestService.getMyLeaveRequests(employeeId, pageable);

        // Then
        assertAll(
            () -> assertThat(result.getContent()).hasSize(2),
            () -> verify(leaveRequestRepository).findActiveByEmployeeId(eq(employeeId), eq(pageable)),
            () -> verify(leaveRequestMapper, times(2)).toLeaveRequestResponse(any(LeaveRequest.class))
        );
    }

    @Test
    @DisplayName("Should get pending leave requests successfully")
    void shouldGetPendingLeaveRequestsSuccessfully() {
        // Given
        Pageable pageable = PageRequest.of(0, 10);
        LeaveRequest pendingRequest1 = TestFixtures.createTestLeaveRequest();
        LeaveRequest pendingRequest2 = TestFixtures.createTestLeaveRequest();

        List<LeaveRequest> pendingRequests = Arrays.asList(pendingRequest1, pendingRequest2);
        Page<LeaveRequest> pendingRequestPage = new PageImpl<>(pendingRequests, pageable, pendingRequests.size());

        when(leaveRequestRepository.findActiveByStatus(eq(LeaveRequestStatus.PENDING), eq(pageable))).thenReturn(pendingRequestPage);
        when(leaveRequestMapper.toLeaveRequestResponse(any(LeaveRequest.class))).thenReturn(testLeaveRequestResponse);

        // When
        Page<LeaveRequestResponse> result = leaveRequestService.getPendingLeaveRequests(pageable);

        // Then
        assertAll(
            () -> assertThat(result.getContent()).hasSize(2),
            () -> verify(leaveRequestRepository).findActiveByStatus(eq(LeaveRequestStatus.PENDING), eq(pageable)),
            () -> verify(leaveRequestMapper, times(2)).toLeaveRequestResponse(any(LeaveRequest.class))
        );
    }

    @Test
    @DisplayName("Should throw ValidationException when start date is in the past")
    void shouldThrowWhenStartDateIsInThePast() {
        // Given
        CreateLeaveRequestDto request = CreateLeaveRequestDto.builder()
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.now().minusDays(1))
                .endDate(LocalDate.now().plusDays(1))
                .reason("Past start date")
                .build();

        when(employeeRepository.findActiveById(employeeId)).thenReturn(Optional.of(testEmployee));

        // When & Then
        assertThatThrownBy(() -> leaveRequestService.createLeaveRequest(employeeId, request))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("Start date must not be in the past");

        verify(employeeRepository).findActiveById(employeeId);
        verify(leaveRequestRepository, never()).save(any(LeaveRequest.class));
        verifyNoInteractions(leaveRequestMapper);
    }

    @Test
    @DisplayName("Should create single-day leave request when startDate equals endDate (boundary)")
    void shouldCreateSingleDayLeaveRequestWhenStartEqualsEndDate() {
        // Given
        LocalDate today = LocalDate.now();
        CreateLeaveRequestDto request = CreateLeaveRequestDto.builder()
                .leaveType(LeaveType.SICK_LEAVE)
                .startDate(today)
                .endDate(today)
                .reason("Single day leave")
                .build();

        when(employeeRepository.findActiveById(employeeId)).thenReturn(Optional.of(testEmployee));
        when(leaveRequestRepository.save(any(LeaveRequest.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(leaveRequestMapper.toLeaveRequestResponse(any(LeaveRequest.class))).thenReturn(testLeaveRequestResponse);

        // When
        LeaveRequestResponse result = leaveRequestService.createLeaveRequest(employeeId, request);

        // Then
        assertThat(result).isNotNull();
        verify(leaveRequestRepository).save(argThat(saved ->
                saved.getTotalDays() == 1.0
                && saved.getStartDate().equals(today)
                && saved.getEndDate().equals(today)
        ));
    }

    @Test
    @DisplayName("Should throw EmployeeNotFoundException when creating leave request for unknown employee")
    void shouldThrowEmployeeNotFoundExceptionWhenCreatingLeaveRequestForUnknownEmployee() {
        // Given
        UUID unknownEmployeeId = UUID.randomUUID();
        CreateLeaveRequestDto request = CreateLeaveRequestDto.builder()
                .leaveType(LeaveType.ANNUAL_LEAVE)
                .startDate(LocalDate.now().plusDays(1))
                .endDate(LocalDate.now().plusDays(2))
                .reason("Vacation")
                .build();

        when(employeeRepository.findActiveById(unknownEmployeeId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> leaveRequestService.createLeaveRequest(unknownEmployeeId, request))
                .isInstanceOf(EmployeeNotFoundException.class);

        verify(leaveRequestRepository, never()).save(any(LeaveRequest.class));
        verifyNoInteractions(leaveRequestMapper);
    }

    @Test
    @DisplayName("Should throw ValidationException when cancelling another employee's leave request")
    void shouldThrowWhenCancellingAnotherEmployeesLeaveRequest() {
        // Given
        UUID anotherEmployeeId = UUID.randomUUID();
        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));

        // When & Then
        assertThatThrownBy(() -> leaveRequestService.cancelLeaveRequest(leaveRequestId, anotherEmployeeId))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("You can only cancel your own leave requests");

        verify(leaveRequestRepository).findActiveById(leaveRequestId);
        verify(leaveRequestRepository, never()).save(any(LeaveRequest.class));
        verifyNoInteractions(leaveRequestMapper);
    }

    @Test
    @DisplayName("Should throw LeaveRequestNotFoundException when approving non-existent leave request")
    void shouldThrowLeaveRequestNotFoundExceptionWhenApprovingNonExistentRequest() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        ApproveLeaveRequestDto request = ApproveLeaveRequestDto.builder()
                .approved(true)
                .comment("Approve")
                .build();

        when(leaveRequestRepository.findActiveById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> leaveRequestService.approveLeaveRequest(nonExistentId, approverId, request))
                .isInstanceOf(LeaveRequestNotFoundException.class);

        verify(leaveRequestRepository, never()).save(any(LeaveRequest.class));
        verifyNoInteractions(leaveRequestMapper);
    }

    @Test
    @DisplayName("Should send LEAVE_APPROVED and LEAVE_REJECTED notifications when employee has User")
    void shouldSendNotificationsOnApproveAndRejectWhenEmployeeHasUser() {
        User user = TestFixtures.createTestUser();
        testEmployee.setUser(user);

        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));
        when(employeeRepository.findActiveById(approverId)).thenReturn(Optional.of(testApprover));
        when(leaveRequestRepository.save(any(LeaveRequest.class))).thenAnswer(inv -> inv.getArgument(0));
        when(leaveRequestMapper.toLeaveRequestResponse(any(LeaveRequest.class))).thenReturn(testLeaveRequestResponse);

        // Approve
        leaveRequestService.approveLeaveRequest(leaveRequestId, approverId,
                ApproveLeaveRequestDto.builder().approved(true).comment("OK").build());
        verify(notificationService).sendNotification(eq(user.getId()), eq(NotificationType.LEAVE_APPROVED),
                eq("Leave Request Approved"), contains("approved"));

        // Reject (reset status back to PENDING)
        testLeaveRequest.setStatus(LeaveRequestStatus.PENDING);
        leaveRequestService.approveLeaveRequest(leaveRequestId, approverId,
                ApproveLeaveRequestDto.builder().approved(false).comment("Busy").build());
        verify(notificationService).sendNotification(eq(user.getId()), eq(NotificationType.LEAVE_REJECTED),
                eq("Leave Request Rejected"), contains("rejected"));
    }

    @Test
    @DisplayName("Should throw EmployeeNotFoundException when approver does not exist")
    void shouldThrowEmployeeNotFoundWhenApproverMissing() {
        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));
        when(employeeRepository.findActiveById(approverId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> leaveRequestService.approveLeaveRequest(leaveRequestId, approverId,
                ApproveLeaveRequestDto.builder().approved(true).build()))
                .isInstanceOf(EmployeeNotFoundException.class);
        verify(leaveRequestRepository, never()).save(any());
    }

    @Test
    @DisplayName("Should throw LeaveRequestNotFoundException when cancelling or getting unknown request")
    void shouldThrowLeaveRequestNotFoundOnCancelAndGetById() {
        UUID missingId = UUID.randomUUID();
        when(leaveRequestRepository.findActiveById(missingId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> leaveRequestService.cancelLeaveRequest(missingId, employeeId))
                .isInstanceOf(LeaveRequestNotFoundException.class);
        assertThatThrownBy(() -> leaveRequestService.getLeaveRequestByIdForUser(missingId, employeeId, true))
                .isInstanceOf(LeaveRequestNotFoundException.class);

        when(leaveRequestRepository.findActiveById(leaveRequestId)).thenReturn(Optional.of(testLeaveRequest));
        when(leaveRequestMapper.toLeaveRequestResponse(testLeaveRequest)).thenReturn(testLeaveRequestResponse);
        assertThat(leaveRequestService.getLeaveRequestByIdForUser(leaveRequestId, employeeId, true)).isNotNull();
    }

    @Test
    @DisplayName("Should get all leave requests with and without status filter and aggregate stats")
    void shouldGetAllLeaveRequestsAndStats() {
        Pageable pageable = PageRequest.of(0, 10);
        Page<LeaveRequest> page = new PageImpl<>(List.of(testLeaveRequest), pageable, 1);

        when(leaveRequestRepository.findActiveByStatus(LeaveRequestStatus.APPROVED, pageable)).thenReturn(page);
        when(leaveRequestRepository.findAllActive(pageable)).thenReturn(page);
        when(leaveRequestMapper.toLeaveRequestResponse(testLeaveRequest)).thenReturn(testLeaveRequestResponse);

        when(leaveRequestRepository.count()).thenReturn(20L);
        when(leaveRequestRepository.countByStatusAndIsDeletedFalse(LeaveRequestStatus.PENDING)).thenReturn(4L);
        when(leaveRequestRepository.countByStatusAndIsDeletedFalse(LeaveRequestStatus.APPROVED)).thenReturn(10L);
        when(leaveRequestRepository.countByStatusAndIsDeletedFalse(LeaveRequestStatus.REJECTED)).thenReturn(3L);
        when(leaveRequestRepository.countByStatusAndIsDeletedFalse(LeaveRequestStatus.CANCELLED)).thenReturn(2L);
        when(leaveRequestRepository.countByIsDeletedTrue()).thenReturn(1L);

        ResourceStatsResponse stats = leaveRequestService.getLeaveRequestStats();

        assertAll(
            () -> assertThat(leaveRequestService.getAllLeaveRequests(LeaveRequestStatus.APPROVED, pageable).getContent()).hasSize(1),
            () -> assertThat(leaveRequestService.getAllLeaveRequests(null, pageable).getContent()).hasSize(1),
            () -> assertThat(stats.getTotal()).isEqualTo(20L),
            () -> assertThat(stats.getActive()).isEqualTo(4L),
            () -> assertThat(stats.getInactive()).isEqualTo(15L),
            () -> assertThat(stats.getDeleted()).isEqualTo(1L)
        );
    }
}
