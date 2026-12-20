package com.hainam.worksphere.employee.service;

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
import com.hainam.worksphere.shared.audit.annotation.AuditAction;
import com.hainam.worksphere.shared.audit.domain.ActionType;
import com.hainam.worksphere.shared.audit.util.AuditContext;
import com.hainam.worksphere.shared.config.CacheConfig;
import com.hainam.worksphere.shared.dto.ResourceStatsResponse;
import com.hainam.worksphere.shared.exception.DepartmentNotFoundException;
import com.hainam.worksphere.shared.exception.EmployeeNotFoundException;
import com.hainam.worksphere.shared.exception.StoreNotFoundException;
import com.hainam.worksphere.shared.exception.ValidationException;
import com.hainam.worksphere.shared.service.CloudinaryService;
import com.hainam.worksphere.store.domain.Store;
import com.hainam.worksphere.store.repository.StoreRepository;
import com.hainam.worksphere.user.domain.User;
import com.hainam.worksphere.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final UserRepository userRepository;
    private final StoreRepository storeRepository;
    private final EmployeeMapper employeeMapper;
    private final CloudinaryService cloudinaryService;

    @Cacheable(value = CacheConfig.EMPLOYEE_CACHE, key = "#employeeId.toString()")
    public EmployeeResponse getEmployeeById(UUID employeeId) {
        Employee employee = employeeRepository.findActiveById(employeeId)
                .orElseThrow(() -> EmployeeNotFoundException.byId(employeeId.toString()));
        return employeeMapper.toEmployeeResponse(employee);
    }

    @Transactional(readOnly = true)
    public EmployeeResponse getEmployeeByIdForManager(UUID employeeId, UUID managerId) {
        Employee employee = employeeRepository.findActiveByIdAndDepartmentManagerId(employeeId, managerId)
                .orElseThrow(() -> new AccessDeniedException("Employee is outside your managed departments"));
        return employeeMapper.toEmployeeResponse(employee);
    }

    public EmployeeResponse getEmployeeByUserId(UUID userId) {
        Employee employee = employeeRepository.findActiveByUserId(userId)
                .orElseThrow(() -> EmployeeNotFoundException.byUserId(userId.toString()));
        return employeeMapper.toEmployeeResponse(employee);
    }

    public Page<EmployeeResponse> getAllActiveEmployees(Pageable pageable) {
        return employeeRepository.findAllActive(pageable)
                .map(employeeMapper::toEmployeeResponse);
    }

    @Transactional(readOnly = true)
    public Page<EmployeeResponse> getActiveEmployeesForManager(UUID managerId, Pageable pageable) {
        return employeeRepository.findActiveByDepartmentManagerId(managerId, pageable)
                .map(employeeMapper::toEmployeeResponse);
    }

    public Page<EmployeeResponse> getEmployeesByDepartment(UUID departmentId, Pageable pageable) {
        return employeeRepository.findActiveByDepartmentId(departmentId, pageable)
                .map(employeeMapper::toEmployeeResponse);
    }

    @Transactional(readOnly = true)
    public Page<EmployeeResponse> getEmployeesByDepartmentForManager(
            UUID departmentId, UUID managerId, Pageable pageable
    ) {
        boolean managesDepartment = departmentRepository.findActiveByManagerId(managerId).stream()
                .anyMatch(department -> department.getId().equals(departmentId));
        if (!managesDepartment) {
            throw new AccessDeniedException("Department is outside your management scope");
        }
        return employeeRepository.findActiveByDepartmentIdAndManagerId(departmentId, managerId, pageable)
                .map(employeeMapper::toEmployeeResponse);
    }

    public Page<EmployeeResponse> getEmployeesByStore(UUID storeId, Pageable pageable) {
        return employeeRepository.findActiveByStoreId(storeId, pageable)
                .map(employeeMapper::toEmployeeResponse);
    }

    @Transactional(readOnly = true)
    public Page<EmployeeResponse> getEmployeesByStoreForManager(UUID storeId, UUID managerId, Pageable pageable) {
        boolean managesStore = departmentRepository.findActiveByManagerId(managerId).stream()
                .anyMatch(department -> department.getStore() != null
                        && department.getStore().getId().equals(storeId));
        if (!managesStore) {
            throw new AccessDeniedException("Store is outside your management scope");
        }
        return employeeRepository.findActiveByDepartmentStoreIdAndManagerId(storeId, managerId, pageable)
                .map(employeeMapper::toEmployeeResponse);
    }

    public Page<EmployeeResponse> searchEmployees(String keyword, Pageable pageable) {
        return employeeRepository.searchActive(keyword, pageable)
                .map(employeeMapper::toEmployeeResponse);
    }

    @Transactional(readOnly = true)
    public Page<EmployeeResponse> searchEmployeesForManager(String keyword, UUID managerId, Pageable pageable) {
        return employeeRepository.searchActiveByDepartmentManagerId(keyword, managerId, pageable)
                .map(employeeMapper::toEmployeeResponse);
    }

    @Transactional
    @CacheEvict(value = CacheConfig.EMPLOYEE_CACHE, allEntries = true)
    @AuditAction(type = ActionType.CREATE, entity = "EMPLOYEE")
    public EmployeeResponse createEmployee(CreateEmployeeRequest request, UUID createdBy) {
        String firstName = request.getFirstName() != null ? request.getFirstName().trim() : "";
        String lastName = request.getLastName() != null ? request.getLastName().trim() : "";
        String fullName = request.getFullName() != null ? request.getFullName().trim() : "";

        if (firstName.isEmpty() && lastName.isEmpty()) {
            if (fullName.isEmpty()) {
                throw new ValidationException("Full name or first/last name is required");
            }
            int lastSpace = fullName.lastIndexOf(' ');
            if (lastSpace > 0) {
                lastName = fullName.substring(0, lastSpace).trim();
                firstName = fullName.substring(lastSpace + 1).trim();
            } else {
                firstName = fullName;
                lastName = "";
            }
        } else if (fullName.isEmpty()) {
            fullName = (lastName + " " + firstName).trim();
        }

        String employeeCode = request.getEmployeeCode() != null ? request.getEmployeeCode().trim() : "";
        if (employeeCode.isEmpty()) {
            employeeCode = "NV" + UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        }

        if (employeeRepository.existsActiveByEmployeeCode(employeeCode)) {
            throw ValidationException.duplicateField("employee_code", employeeCode);
        }
        if (employeeRepository.existsActiveByEmail(request.getEmail())) {
            throw ValidationException.duplicateField("email", request.getEmail());
        }

        EmploymentStatus status = EmploymentStatus.ACTIVE;
        if (request.getEmploymentStatus() != null && !request.getEmploymentStatus().isBlank()) {
            status = EmploymentStatus.valueOf(request.getEmploymentStatus().trim().toUpperCase());
        }

        Employee employee = Employee.builder()
                .employeeCode(employeeCode)
                .firstName(firstName)
                .lastName(lastName)
                .fullName(fullName)
                .email(request.getEmail())
                .phone(request.getPhone())
                .employmentStatus(status)
                .dateOfBirth(request.getDateOfBirth())
                .gender(request.getGender() != null ? Gender.valueOf(request.getGender()) : null)
                .idCardNumber(request.getIdCardNumber())
                .idCardIssuedDate(request.getIdCardIssuedDate())
                .idCardIssuedPlace(request.getIdCardIssuedPlace())
                .permanentAddress(request.getPermanentAddress())
                .currentAddress(request.getCurrentAddress())
                .position(request.getPosition())
                .joinDate(request.getJoinDate())
                .bankAccountNumber(request.getBankAccountNumber())
                .bankName(request.getBankName())
                .taxCode(request.getTaxCode())
                .socialInsuranceNumber(request.getSocialInsuranceNumber())
                .healthInsuranceNumber(request.getHealthInsuranceNumber())
                .createdBy(createdBy)
                .build();

        if (request.getUserId() != null) {
            User user = userRepository.findActiveById(request.getUserId())
                    .orElseThrow(() -> new com.hainam.worksphere.shared.exception.UserNotFoundException("User not found with id: " + request.getUserId()));
            employee.setUser(user);
        }

        if (request.getDepartmentId() != null) {
            Department department = departmentRepository.findActiveById(request.getDepartmentId())
                    .orElseThrow(() -> DepartmentNotFoundException.byId(request.getDepartmentId().toString()));
            employee.setDepartment(department);
        }

        if (request.getStoreId() != null) {
            Store store = storeRepository.findActiveById(request.getStoreId())
                    .orElseThrow(() -> StoreNotFoundException.byId(request.getStoreId().toString()));
            employee.setStore(store);
        }

        Employee saved = employeeRepository.save(employee);
        AuditContext.registerCreated(saved);

        return employeeMapper.toEmployeeResponse(saved);
    }

    @Transactional
    @CacheEvict(value = CacheConfig.EMPLOYEE_CACHE, allEntries = true)
    @AuditAction(type = ActionType.UPDATE, entity = "EMPLOYEE")
    public EmployeeResponse updateEmployee(UUID employeeId, UpdateEmployeeRequest request, UUID updatedBy) {
        Employee employee = employeeRepository.findActiveById(employeeId)
                .orElseThrow(() -> EmployeeNotFoundException.byId(employeeId.toString()));

        AuditContext.snapshot(employee);

        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            String trimmedFullName = request.getFullName().trim();
            employee.setFullName(trimmedFullName);
            int lastSpace = trimmedFullName.lastIndexOf(' ');
            if (lastSpace > 0) {
                employee.setLastName(trimmedFullName.substring(0, lastSpace).trim());
                employee.setFirstName(trimmedFullName.substring(lastSpace + 1).trim());
            } else {
                employee.setFirstName(trimmedFullName);
            }
        } else {
            if (request.getFirstName() != null) {
                employee.setFirstName(request.getFirstName());
            }
            if (request.getLastName() != null) {
                employee.setLastName(request.getLastName());
            }
            if (request.getFirstName() != null || request.getLastName() != null) {
                employee.setFullName((employee.getLastName() + " " + employee.getFirstName()).trim());
            }
        }
        if (request.getEmail() != null && !request.getEmail().equals(employee.getEmail())) {
            if (employeeRepository.existsActiveByEmail(request.getEmail())) {
                throw ValidationException.duplicateField("email", request.getEmail());
            }
            employee.setEmail(request.getEmail());
        }
        if (request.getPhone() != null) employee.setPhone(request.getPhone());
        if (request.getDateOfBirth() != null) employee.setDateOfBirth(request.getDateOfBirth());
        if (request.getGender() != null) employee.setGender(Gender.valueOf(request.getGender()));
        if (request.getIdCardNumber() != null) employee.setIdCardNumber(request.getIdCardNumber());
        if (request.getIdCardIssuedDate() != null) employee.setIdCardIssuedDate(request.getIdCardIssuedDate());
        if (request.getIdCardIssuedPlace() != null) employee.setIdCardIssuedPlace(request.getIdCardIssuedPlace());
        if (request.getPermanentAddress() != null) employee.setPermanentAddress(request.getPermanentAddress());
        if (request.getCurrentAddress() != null) employee.setCurrentAddress(request.getCurrentAddress());
        if (request.getPosition() != null) employee.setPosition(request.getPosition());
        if (request.getEmploymentStatus() != null) employee.setEmploymentStatus(EmploymentStatus.valueOf(request.getEmploymentStatus()));
        if (request.getBankAccountNumber() != null) employee.setBankAccountNumber(request.getBankAccountNumber());
        if (request.getBankName() != null) employee.setBankName(request.getBankName());
        if (request.getTaxCode() != null) employee.setTaxCode(request.getTaxCode());
        if (request.getSocialInsuranceNumber() != null) employee.setSocialInsuranceNumber(request.getSocialInsuranceNumber());
        if (request.getHealthInsuranceNumber() != null) employee.setHealthInsuranceNumber(request.getHealthInsuranceNumber());
        if (request.getLeaveDate() != null) employee.setLeaveDate(request.getLeaveDate());

        if (request.getDepartmentId() != null) {
            Department department = departmentRepository.findActiveById(request.getDepartmentId())
                    .orElseThrow(() -> DepartmentNotFoundException.byId(request.getDepartmentId().toString()));
            employee.setDepartment(department);
        }

        if (request.getStoreId() != null) {
            Store store = storeRepository.findActiveById(request.getStoreId())
                    .orElseThrow(() -> StoreNotFoundException.byId(request.getStoreId().toString()));
            employee.setStore(store);
        }

        employee.setUpdatedBy(updatedBy);
        Employee saved = employeeRepository.save(employee);
        AuditContext.registerUpdated(saved);

        return employeeMapper.toEmployeeResponse(saved);
    }

    @Transactional
    @CacheEvict(value = CacheConfig.EMPLOYEE_CACHE, allEntries = true)
    @AuditAction(type = ActionType.UPDATE, entity = "EMPLOYEE")
    public EmployeeResponse updateEmployeeAvatar(UUID employeeId, MultipartFile file, UUID updatedBy) {
        Employee employee = employeeRepository.findActiveById(employeeId)
                .orElseThrow(() -> EmployeeNotFoundException.byId(employeeId.toString()));

        AuditContext.snapshot(employee);

        if (file != null && !file.isEmpty()) {
            String uploadedUrl = cloudinaryService.upload(file, "employees");
            employee.setAvatarUrl(uploadedUrl);
        }

        employee.setUpdatedBy(updatedBy);
        Employee saved = employeeRepository.save(employee);
        AuditContext.registerUpdated(saved);

        return employeeMapper.toEmployeeResponse(saved);
    }

    @Transactional
    @CacheEvict(value = CacheConfig.EMPLOYEE_CACHE, allEntries = true)
    @AuditAction(type = ActionType.DELETE, entity = "EMPLOYEE")
    public void softDeleteEmployee(UUID employeeId, UUID deletedBy) {
        Employee employee = employeeRepository.findActiveById(employeeId)
                .orElseThrow(() -> EmployeeNotFoundException.byId(employeeId.toString()));

        AuditContext.registerDeleted(employee);

        employee.setIsDeleted(true);
        employee.setDeletedAt(Instant.now());
        employee.setDeletedBy(deletedBy);
        employee.setEmploymentStatus(EmploymentStatus.TERMINATED);
        employeeRepository.save(employee);
    }

    public ResourceStatsResponse getEmployeeStats() {
        long terminated = employeeRepository.countByEmploymentStatusAndIsDeletedFalse(EmploymentStatus.TERMINATED);
        long resigned = employeeRepository.countByEmploymentStatusAndIsDeletedFalse(EmploymentStatus.RESIGNED);
        long softDeleted = employeeRepository.countByIsDeletedTrue();
        return ResourceStatsResponse.builder()
                .total(employeeRepository.count())
                .active(employeeRepository.countByEmploymentStatusAndIsDeletedFalse(EmploymentStatus.ACTIVE))
                .inactive(employeeRepository.countByEmploymentStatusAndIsDeletedFalse(EmploymentStatus.ON_LEAVE) +
                        employeeRepository.countByEmploymentStatusAndIsDeletedFalse(EmploymentStatus.PROBATION))
                .deleted(terminated + resigned + softDeleted)
                .build();
    }

    @Transactional(readOnly = true)
    public ResourceStatsResponse getEmployeeStatsForManager(UUID managerId) {
        long total = employeeRepository.countActiveByDepartmentManagerId(managerId);
        long active = employeeRepository.countActiveByDepartmentManagerIdAndEmploymentStatus(
                managerId, EmploymentStatus.ACTIVE);
        long inactive = employeeRepository.countActiveByDepartmentManagerIdAndEmploymentStatus(
                managerId, EmploymentStatus.ON_LEAVE)
                + employeeRepository.countActiveByDepartmentManagerIdAndEmploymentStatus(
                managerId, EmploymentStatus.PROBATION);
        return ResourceStatsResponse.builder()
                .total(total)
                .active(active)
                .inactive(inactive)
                .deleted(0)
                .build();
    }
}
