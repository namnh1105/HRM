package com.hainam.worksphere.employee.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.TestFixtures;
import com.hainam.worksphere.department.domain.Department;
import com.hainam.worksphere.department.repository.DepartmentRepository;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.employee.domain.EmploymentStatus;
import com.hainam.worksphere.employee.domain.Gender;
import com.hainam.worksphere.employee.dto.request.CreateEmployeeRequest;
import com.hainam.worksphere.employee.dto.request.UpdateEmployeeRequest;
import com.hainam.worksphere.employee.dto.response.EmployeeResponse;
import com.hainam.worksphere.employee.mapper.EmployeeMapper;
import com.hainam.worksphere.employee.repository.EmployeeRepository;
import com.hainam.worksphere.shared.dto.ResourceStatsResponse;
import com.hainam.worksphere.shared.exception.DepartmentNotFoundException;
import com.hainam.worksphere.shared.exception.EmployeeNotFoundException;
import com.hainam.worksphere.shared.exception.StoreNotFoundException;
import com.hainam.worksphere.shared.exception.UserNotFoundException;
import com.hainam.worksphere.shared.exception.ValidationException;
import com.hainam.worksphere.store.domain.Store;
import com.hainam.worksphere.store.repository.StoreRepository;
import com.hainam.worksphere.user.domain.User;
import com.hainam.worksphere.user.repository.UserRepository;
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
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.access.AccessDeniedException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@DisplayName("EmployeeService Tests")
class EmployeeServiceTest extends BaseUnitTest {

    @Mock
    private EmployeeRepository employeeRepository;

    @Mock
    private DepartmentRepository departmentRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private StoreRepository storeRepository;

    @Mock
    private EmployeeMapper employeeMapper;

    @InjectMocks
    private EmployeeService employeeService;

    private Employee testEmployee;
    private EmployeeResponse testEmployeeResponse;

    @BeforeEach
    void setUp() {
        testEmployee = TestFixtures.createTestEmployee();
        testEmployeeResponse = EmployeeResponse.builder()
                .id(testEmployee.getId())
                .employeeCode(testEmployee.getEmployeeCode())
                .firstName(testEmployee.getFirstName())
                .lastName(testEmployee.getLastName())
                .fullName(testEmployee.getFullName())
                .email(testEmployee.getEmail())
                .phone(testEmployee.getPhone())
                .position(testEmployee.getPosition())
                .employmentStatus(testEmployee.getEmploymentStatus().name())
                .createdAt(testEmployee.getCreatedAt())
                .build();
    }

    @Test
    @DisplayName("Should get employee by ID successfully")
    void shouldGetEmployeeByIdSuccessfully() {
        // Given
        UUID employeeId = testEmployee.getId();
        when(employeeRepository.findActiveById(employeeId)).thenReturn(Optional.of(testEmployee));
        when(employeeMapper.toEmployeeResponse(testEmployee)).thenReturn(testEmployeeResponse);

        // When
        EmployeeResponse result = employeeService.getEmployeeById(employeeId);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getId()).isEqualTo(employeeId),
            () -> assertThat(result.getEmployeeCode()).isEqualTo(testEmployee.getEmployeeCode()),
            () -> assertThat(result.getEmail()).isEqualTo(testEmployee.getEmail()),
            () -> verify(employeeRepository).findActiveById(employeeId),
            () -> verify(employeeMapper).toEmployeeResponse(testEmployee)
        );
    }

    @Test
    @DisplayName("Should throw EmployeeNotFoundException when employee not found")
    void shouldThrowEmployeeNotFoundExceptionWhenNotFound() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        when(employeeRepository.findActiveById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> employeeService.getEmployeeById(nonExistentId))
                .isInstanceOf(EmployeeNotFoundException.class);

        verify(employeeRepository).findActiveById(nonExistentId);
        verifyNoInteractions(employeeMapper);
    }

    @Test
    @DisplayName("Should deny manager access to employees outside managed departments")
    void shouldDenyManagerAccessOutsideManagedDepartments() {
        UUID managerId = UUID.randomUUID();
        UUID employeeId = UUID.randomUUID();
        when(employeeRepository.findActiveByIdAndDepartmentManagerId(employeeId, managerId))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> employeeService.getEmployeeByIdForManager(employeeId, managerId))
                .isInstanceOf(AccessDeniedException.class);

        verify(employeeMapper, never()).toEmployeeResponse(any(Employee.class));
    }

    @Test
    @DisplayName("Should get all active employees successfully")
    void shouldGetAllActiveEmployeesSuccessfully() {
        // Given
        Employee anotherEmployee = TestFixtures.createTestEmployee("another@example.com");
        List<Employee> employees = Arrays.asList(testEmployee, anotherEmployee);
        Pageable pageable = PageRequest.of(0, 10);
        Page<Employee> employeePage = new PageImpl<>(employees, pageable, employees.size());

        when(employeeRepository.findAllActive(pageable)).thenReturn(employeePage);
        when(employeeMapper.toEmployeeResponse(any(Employee.class))).thenReturn(testEmployeeResponse);

        // When
        Page<EmployeeResponse> result = employeeService.getAllActiveEmployees(pageable);

        // Then
        assertAll(
            () -> assertThat(result.getContent()).hasSize(2),
            () -> verify(employeeRepository).findAllActive(pageable),
            () -> verify(employeeMapper, times(2)).toEmployeeResponse(any(Employee.class))
        );
    }

    @Test
    @DisplayName("Should create employee successfully")
    void shouldCreateEmployeeSuccessfully() {
        // Given
        UUID createdBy = UUID.randomUUID();
        CreateEmployeeRequest request = CreateEmployeeRequest.builder()
                .employeeCode("EMP002")
                .firstName("Tran")
                .lastName("Van B")
                .email("tran.vanb@example.com")
                .phone("0909876543")
                .dateOfBirth(LocalDate.of(1992, 5, 20))
                .gender("MALE")
                .position("Backend Developer")
                .joinDate(LocalDate.of(2024, 1, 1))
                .build();

        Employee savedEmployee = TestFixtures.createTestEmployee();

        when(employeeRepository.existsActiveByEmployeeCode(request.getEmployeeCode())).thenReturn(false);
        when(employeeRepository.existsActiveByEmail(request.getEmail())).thenReturn(false);
        when(employeeRepository.save(any(Employee.class))).thenReturn(savedEmployee);
        when(employeeMapper.toEmployeeResponse(savedEmployee)).thenReturn(testEmployeeResponse);

        // When
        EmployeeResponse result = employeeService.createEmployee(request, createdBy);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> verify(employeeRepository).existsActiveByEmployeeCode(request.getEmployeeCode()),
            () -> verify(employeeRepository).existsActiveByEmail(request.getEmail()),
            () -> verify(employeeRepository).save(any(Employee.class)),
            () -> verify(employeeMapper).toEmployeeResponse(savedEmployee)
        );
    }

    @Test
    @DisplayName("Should throw ValidationException when duplicate employee code")
    void shouldThrowValidationExceptionWhenDuplicateEmployeeCode() {
        // Given
        UUID createdBy = UUID.randomUUID();
        CreateEmployeeRequest request = CreateEmployeeRequest.builder()
                .employeeCode("EMP001")
                .firstName("Tran")
                .lastName("Van B")
                .email("tran.vanb@example.com")
                .build();

        when(employeeRepository.existsActiveByEmployeeCode(request.getEmployeeCode())).thenReturn(true);

        // When & Then
        assertThatThrownBy(() -> employeeService.createEmployee(request, createdBy))
                .isInstanceOf(ValidationException.class);

        verify(employeeRepository).existsActiveByEmployeeCode(request.getEmployeeCode());
        verify(employeeRepository, never()).save(any(Employee.class));
        verifyNoInteractions(employeeMapper);
    }

    @Test
    @DisplayName("Should throw ValidationException when duplicate email")
    void shouldThrowValidationExceptionWhenDuplicateEmail() {
        // Given
        UUID createdBy = UUID.randomUUID();
        CreateEmployeeRequest request = CreateEmployeeRequest.builder()
                .employeeCode("EMP003")
                .firstName("Tran")
                .lastName("Van C")
                .email("existing@example.com")
                .build();

        when(employeeRepository.existsActiveByEmployeeCode(request.getEmployeeCode())).thenReturn(false);
        when(employeeRepository.existsActiveByEmail(request.getEmail())).thenReturn(true);

        // When & Then
        assertThatThrownBy(() -> employeeService.createEmployee(request, createdBy))
                .isInstanceOf(ValidationException.class);

        verify(employeeRepository).existsActiveByEmployeeCode(request.getEmployeeCode());
        verify(employeeRepository).existsActiveByEmail(request.getEmail());
        verify(employeeRepository, never()).save(any(Employee.class));
        verifyNoInteractions(employeeMapper);
    }

    @Test
    @DisplayName("Should update employee successfully")
    void shouldUpdateEmployeeSuccessfully() {
        // Given
        UUID employeeId = testEmployee.getId();
        UUID updatedBy = UUID.randomUUID();
        UpdateEmployeeRequest request = UpdateEmployeeRequest.builder()
                .firstName("Updated")
                .lastName("Name")
                .position("Senior Engineer")
                .build();

        Employee updatedEmployee = TestFixtures.createTestEmployee();
        updatedEmployee.setFirstName("Updated");
        updatedEmployee.setLastName("Name");
        updatedEmployee.setFullName("Name Updated");
        updatedEmployee.setPosition("Senior Engineer");

        EmployeeResponse updatedResponse = EmployeeResponse.builder()
                .id(employeeId)
                .firstName("Updated")
                .lastName("Name")
                .fullName("Name Updated")
                .position("Senior Engineer")
                .employmentStatus(EmploymentStatus.ACTIVE.name())
                .build();

        when(employeeRepository.findActiveById(employeeId)).thenReturn(Optional.of(testEmployee));
        when(employeeRepository.save(any(Employee.class))).thenReturn(updatedEmployee);
        when(employeeMapper.toEmployeeResponse(any(Employee.class))).thenReturn(updatedResponse);

        // When
        EmployeeResponse result = employeeService.updateEmployee(employeeId, request, updatedBy);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getFirstName()).isEqualTo("Updated"),
            () -> assertThat(result.getPosition()).isEqualTo("Senior Engineer"),
            () -> verify(employeeRepository).findActiveById(employeeId),
            () -> verify(employeeRepository).save(any(Employee.class))
        );
    }

    @Test
    @DisplayName("Should soft delete employee successfully")
    void shouldSoftDeleteEmployeeSuccessfully() {
        // Given
        UUID employeeId = testEmployee.getId();
        UUID deletedBy = UUID.randomUUID();

        when(employeeRepository.findActiveById(employeeId)).thenReturn(Optional.of(testEmployee));
        when(employeeRepository.save(any(Employee.class))).thenReturn(testEmployee);

        // When
        employeeService.softDeleteEmployee(employeeId, deletedBy);

        // Then
        assertAll(
            () -> assertThat(testEmployee.getIsDeleted()).isTrue(),
            () -> assertThat(testEmployee.getDeletedAt()).isNotNull(),
            () -> assertThat(testEmployee.getDeletedBy()).isEqualTo(deletedBy),
            () -> assertThat(testEmployee.getEmploymentStatus()).isEqualTo(EmploymentStatus.TERMINATED),
            () -> verify(employeeRepository).findActiveById(employeeId),
            () -> verify(employeeRepository).save(any(Employee.class))
        );
    }

    @Test
    @DisplayName("Should get employee by userId and throw EmployeeNotFoundException when missing")
    void shouldGetEmployeeByUserIdAndThrowWhenMissing() {
        UUID userId = UUID.randomUUID();
        when(employeeRepository.findActiveByUserId(userId)).thenReturn(Optional.of(testEmployee));
        when(employeeMapper.toEmployeeResponse(testEmployee)).thenReturn(testEmployeeResponse);

        assertThat(employeeService.getEmployeeByUserId(userId)).isNotNull();

        UUID unknownUser = UUID.randomUUID();
        when(employeeRepository.findActiveByUserId(unknownUser)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> employeeService.getEmployeeByUserId(unknownUser))
                .isInstanceOf(EmployeeNotFoundException.class);
    }

    @Test
    @DisplayName("Should create employee with user, department, store relations and null gender")
    void shouldCreateEmployeeWithAllRelationsAndNullGender() {
        UUID createdBy = UUID.randomUUID();
        User user = TestFixtures.createTestUser();
        Department dept = TestFixtures.createTestDepartment();
        Store store = Store.builder().id(UUID.randomUUID()).name("Store A").build();

        CreateEmployeeRequest request = CreateEmployeeRequest.builder()
                .employeeCode("EMP099")
                .firstName("Minh")
                .lastName("Le")
                .email("minh.le@example.com")
                .gender(null)
                .userId(user.getId())
                .departmentId(dept.getId())
                .storeId(store.getId())
                .build();

        when(employeeRepository.existsActiveByEmployeeCode("EMP099")).thenReturn(false);
        when(employeeRepository.existsActiveByEmail("minh.le@example.com")).thenReturn(false);
        when(userRepository.findActiveById(user.getId())).thenReturn(Optional.of(user));
        when(departmentRepository.findActiveById(dept.getId())).thenReturn(Optional.of(dept));
        when(storeRepository.findActiveById(store.getId())).thenReturn(Optional.of(store));
        when(employeeRepository.save(any(Employee.class))).thenAnswer(inv -> inv.getArgument(0));
        when(employeeMapper.toEmployeeResponse(any(Employee.class))).thenReturn(testEmployeeResponse);

        employeeService.createEmployee(request, createdBy);

        verify(employeeRepository).save(argThat(emp ->
                "Le Minh".equals(emp.getFullName())
                && emp.getGender() == null
                && emp.getUser() == user
                && emp.getDepartment() == dept
                && emp.getStore() == store
        ));
    }

    @Test
    @DisplayName("Should throw NotFound exceptions when user, department, or store missing on createEmployee")
    void shouldThrowNotFoundForMissingRelationsOnCreateEmployee() {
        UUID createdBy = UUID.randomUUID();
        UUID missingId = UUID.randomUUID();
        when(employeeRepository.existsActiveByEmployeeCode(anyString())).thenReturn(false);
        when(employeeRepository.existsActiveByEmail(anyString())).thenReturn(false);

        CreateEmployeeRequest reqUser = CreateEmployeeRequest.builder()
                .employeeCode("E1").firstName("A").lastName("B").email("a@b.com").userId(missingId).build();
        when(userRepository.findActiveById(missingId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> employeeService.createEmployee(reqUser, createdBy))
                .isInstanceOf(UserNotFoundException.class);

        CreateEmployeeRequest reqDept = CreateEmployeeRequest.builder()
                .employeeCode("E2").firstName("A").lastName("B").email("a2@b.com").departmentId(missingId).build();
        when(departmentRepository.findActiveById(missingId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> employeeService.createEmployee(reqDept, createdBy))
                .isInstanceOf(DepartmentNotFoundException.class);

        CreateEmployeeRequest reqStore = CreateEmployeeRequest.builder()
                .employeeCode("E3").firstName("A").lastName("B").email("a3@b.com").storeId(missingId).build();
        when(storeRepository.findActiveById(missingId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> employeeService.createEmployee(reqStore, createdBy))
                .isInstanceOf(StoreNotFoundException.class);
    }

    @Test
    @DisplayName("Should update all optional employee fields, check duplicate email on change, and skip check when unchanged")
    void shouldUpdateAllOptionalFieldsAndHandleEmailChanges() {
        UUID updatedBy = UUID.randomUUID();
        Department dept = TestFixtures.createTestDepartment();
        Store store = Store.builder().id(UUID.randomUUID()).name("Store B").build();

        // Duplicate new email
        UpdateEmployeeRequest dupEmailReq = UpdateEmployeeRequest.builder().email("taken@example.com").build();
        when(employeeRepository.findActiveById(testEmployee.getId())).thenReturn(Optional.of(testEmployee));
        when(employeeRepository.existsActiveByEmail("taken@example.com")).thenReturn(true);
        assertThatThrownBy(() -> employeeService.updateEmployee(testEmployee.getId(), dupEmailReq, updatedBy))
                .isInstanceOf(ValidationException.class);

        // Full partial update with valid new email
        UpdateEmployeeRequest fullReq = UpdateEmployeeRequest.builder()
                .email("new.unique@example.com")
                .phone("0912345678")
                .dateOfBirth(LocalDate.of(1995, 2, 2))
                .gender("FEMALE")
                .idCardNumber("012345678901")
                .idCardIssuedDate(LocalDate.of(2020, 1, 1))
                .idCardIssuedPlace("HCMC")
                .permanentAddress("Addr 1")
                .currentAddress("Addr 2")
                .employmentStatus("ON_LEAVE")
                .bankAccountNumber("1234567890")
                .bankName("Vietcombank")
                .taxCode("8000123456")
                .socialInsuranceNumber("7912345678")
                .healthInsuranceNumber("DN47912345678")
                .leaveDate(LocalDate.of(2025, 12, 31))
                .departmentId(dept.getId())
                .storeId(store.getId())
                .build();

        when(employeeRepository.existsActiveByEmail("new.unique@example.com")).thenReturn(false);
        when(departmentRepository.findActiveById(dept.getId())).thenReturn(Optional.of(dept));
        when(storeRepository.findActiveById(store.getId())).thenReturn(Optional.of(store));
        when(employeeRepository.save(any(Employee.class))).thenAnswer(inv -> inv.getArgument(0));
        when(employeeMapper.toEmployeeResponse(any(Employee.class))).thenReturn(testEmployeeResponse);

        employeeService.updateEmployee(testEmployee.getId(), fullReq, updatedBy);

        assertAll(
            () -> assertThat(testEmployee.getEmail()).isEqualTo("new.unique@example.com"),
            () -> assertThat(testEmployee.getGender()).isEqualTo(Gender.FEMALE),
            () -> assertThat(testEmployee.getEmploymentStatus()).isEqualTo(EmploymentStatus.ON_LEAVE),
            () -> assertThat(testEmployee.getDepartment()).isEqualTo(dept),
            () -> assertThat(testEmployee.getStore()).isEqualTo(store)
        );
    }

    @Test
    @DisplayName("Should throw EmployeeNotFoundException when updating or deleting non-existent employee")
    void shouldThrowEmployeeNotFoundOnUpdateAndSoftDelete() {
        UUID missingId = UUID.randomUUID();
        when(employeeRepository.findActiveById(missingId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> employeeService.updateEmployee(missingId, UpdateEmployeeRequest.builder().build(), UUID.randomUUID()))
                .isInstanceOf(EmployeeNotFoundException.class);
        assertThatThrownBy(() -> employeeService.softDeleteEmployee(missingId, UUID.randomUUID()))
                .isInstanceOf(EmployeeNotFoundException.class);
    }

    @Test
    @DisplayName("Should query employees by department, store, search and aggregate statistics")
    void shouldQueryEmployeesAndGetStats() {
        UUID deptId = UUID.randomUUID();
        UUID storeId = UUID.randomUUID();
        Pageable pageable = PageRequest.of(0, 10);
        Page<Employee> page = new PageImpl<>(List.of(testEmployee), pageable, 1);

        when(employeeRepository.findActiveByDepartmentId(deptId, pageable)).thenReturn(page);
        when(employeeRepository.findActiveByStoreId(storeId, pageable)).thenReturn(page);
        when(employeeRepository.searchActive("Nguyen", pageable)).thenReturn(page);
        when(employeeMapper.toEmployeeResponse(testEmployee)).thenReturn(testEmployeeResponse);

        when(employeeRepository.count()).thenReturn(50L);
        when(employeeRepository.countByEmploymentStatusAndIsDeletedFalse(EmploymentStatus.ACTIVE)).thenReturn(35L);
        when(employeeRepository.countByEmploymentStatusAndIsDeletedFalse(EmploymentStatus.ON_LEAVE)).thenReturn(3L);
        when(employeeRepository.countByEmploymentStatusAndIsDeletedFalse(EmploymentStatus.PROBATION)).thenReturn(4L);
        when(employeeRepository.countByEmploymentStatusAndIsDeletedFalse(EmploymentStatus.TERMINATED)).thenReturn(2L);
        when(employeeRepository.countByEmploymentStatusAndIsDeletedFalse(EmploymentStatus.RESIGNED)).thenReturn(3L);
        when(employeeRepository.countByIsDeletedTrue()).thenReturn(3L);

        ResourceStatsResponse stats = employeeService.getEmployeeStats();

        assertAll(
            () -> assertThat(employeeService.getEmployeesByDepartment(deptId, pageable).getContent()).hasSize(1),
            () -> assertThat(employeeService.getEmployeesByStore(storeId, pageable).getContent()).hasSize(1),
            () -> assertThat(employeeService.searchEmployees("Nguyen", pageable).getContent()).hasSize(1),
            () -> assertThat(stats.getTotal()).isEqualTo(50L),
            () -> assertThat(stats.getActive()).isEqualTo(35L),
            () -> assertThat(stats.getInactive()).isEqualTo(7L),
            () -> assertThat(stats.getDeleted()).isEqualTo(8L)
        );
    }
}
