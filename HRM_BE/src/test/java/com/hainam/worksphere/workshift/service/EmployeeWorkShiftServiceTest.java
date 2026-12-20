package com.hainam.worksphere.workshift.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.TestFixtures;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.employee.repository.EmployeeRepository;
import com.hainam.worksphere.workshift.dto.request.AssignWorkShiftRequest;
import com.hainam.worksphere.workshift.mapper.EmployeeWorkShiftMapper;
import com.hainam.worksphere.workshift.repository.EmployeeWorkShiftRepository;
import com.hainam.worksphere.workshift.repository.WorkShiftRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@DisplayName("EmployeeWorkShiftService Tests")
class EmployeeWorkShiftServiceTest extends BaseUnitTest {

    @Mock
    private EmployeeWorkShiftRepository employeeWorkShiftRepository;

    @Mock
    private EmployeeRepository employeeRepository;

    @Mock
    private WorkShiftRepository workShiftRepository;

    @Mock
    private EmployeeWorkShiftMapper employeeWorkShiftMapper;

    @InjectMocks
    private EmployeeWorkShiftService employeeWorkShiftService;

    private Employee employee;

    @BeforeEach
    void setUp() {
        employee = TestFixtures.createTestEmployee();
    }

    @Test
    @DisplayName("Should deny manager shift assignment outside managed departments")
    void shouldDenyAssignmentOutsideManagedDepartments() {
        UUID managerId = UUID.randomUUID();
        UUID workShiftId = UUID.randomUUID();
        AssignWorkShiftRequest request = AssignWorkShiftRequest.builder()
                .employeeId(employee.getId())
                .workShiftId(workShiftId)
                .date(LocalDate.now())
                .build();
        when(employeeRepository.findActiveById(employee.getId())).thenReturn(Optional.of(employee));
        when(employeeRepository.findActiveByIdAndDepartmentManagerId(employee.getId(), managerId))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> employeeWorkShiftService.assignWorkShiftForManager(
                request, managerId, managerId))
                .isInstanceOf(AccessDeniedException.class);

        verify(workShiftRepository, never()).findActiveById(workShiftId);
        verify(employeeWorkShiftRepository, never()).save(any());
    }
}
