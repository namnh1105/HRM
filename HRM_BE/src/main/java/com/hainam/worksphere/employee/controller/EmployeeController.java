package com.hainam.worksphere.employee.controller;

import com.hainam.worksphere.auth.security.UserPrincipal;
import com.hainam.worksphere.authorization.security.RequirePermission;
import com.hainam.worksphere.authorization.service.AuthorizationService;
import com.hainam.worksphere.employee.dto.request.CreateEmployeeRequest;
import com.hainam.worksphere.employee.dto.request.UpdateEmployeeRequest;
import com.hainam.worksphere.employee.dto.response.EmployeeResponse;
import com.hainam.worksphere.employee.service.EmployeeService;
import com.hainam.worksphere.shared.constant.PermissionType;
import com.hainam.worksphere.shared.dto.ApiResponse;
import com.hainam.worksphere.shared.dto.PaginatedApiResponse;
import com.hainam.worksphere.shared.dto.ResourceStatsResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/employees")
@RequiredArgsConstructor
@Tag(name = "Employee Management")
@SecurityRequirement(name = "Bearer Authentication")
public class EmployeeController {

    private final EmployeeService employeeService;
    private final AuthorizationService authorizationService;

    @GetMapping
    @Operation(summary = "Get all active employees")
    @RequirePermission(PermissionType.VIEW_EMPLOYEE)
    public ResponseEntity<PaginatedApiResponse<EmployeeResponse>> getAllEmployees(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PageableDefault(size = 10) Pageable pageable
    ) {
        UUID managerId = getManagerScopeId(userPrincipal.getId());
        Page<EmployeeResponse> response = managerId == null
                ? employeeService.getAllActiveEmployees(pageable)
                : employeeService.getActiveEmployeesForManager(managerId, pageable);
        return ResponseEntity.ok(PaginatedApiResponse.success(response));
    }

    @GetMapping("/{employeeId}")
    @Operation(summary = "Get employee by ID")
    @RequirePermission(PermissionType.VIEW_EMPLOYEE)
    public ResponseEntity<ApiResponse<EmployeeResponse>> getEmployeeById(
            @PathVariable UUID employeeId,
            @AuthenticationPrincipal UserPrincipal userPrincipal
    ) {
        UUID managerId = getManagerScopeId(userPrincipal.getId());
        EmployeeResponse response = managerId == null
                ? employeeService.getEmployeeById(employeeId)
                : employeeService.getEmployeeByIdForManager(employeeId, managerId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/me")
    @Operation(summary = "Get current employee profile by logged-in user")
    @RequirePermission(PermissionType.VIEW_PROFILE)
    public ResponseEntity<ApiResponse<EmployeeResponse>> getCurrentEmployee(
            @AuthenticationPrincipal UserPrincipal userPrincipal
    ) {
        EmployeeResponse response = employeeService.getEmployeeByUserId(userPrincipal.getId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/department/{departmentId}")
    @Operation(summary = "Get employees by department")
    @RequirePermission(PermissionType.VIEW_EMPLOYEE)
    public ResponseEntity<PaginatedApiResponse<EmployeeResponse>> getEmployeesByDepartment(
            @PathVariable UUID departmentId,
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PageableDefault(size = 10) Pageable pageable
    ) {
        UUID managerId = getManagerScopeId(userPrincipal.getId());
        Page<EmployeeResponse> response = managerId == null
                ? employeeService.getEmployeesByDepartment(departmentId, pageable)
                : employeeService.getEmployeesByDepartmentForManager(departmentId, managerId, pageable);
        return ResponseEntity.ok(PaginatedApiResponse.success(response));
    }

    @GetMapping("/store/{storeId}")
    @Operation(summary = "Get employees by store")
    @RequirePermission(PermissionType.VIEW_EMPLOYEE)
    public ResponseEntity<PaginatedApiResponse<EmployeeResponse>> getEmployeesByStore(
            @PathVariable UUID storeId,
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PageableDefault(size = 10) Pageable pageable
    ) {
        UUID managerId = getManagerScopeId(userPrincipal.getId());
        Page<EmployeeResponse> response = managerId == null
                ? employeeService.getEmployeesByStore(storeId, pageable)
                : employeeService.getEmployeesByStoreForManager(storeId, managerId, pageable);
        return ResponseEntity.ok(PaginatedApiResponse.success(response));
    }

    @PostMapping
    @Operation(summary = "Create a new employee")
    @RequirePermission(PermissionType.CREATE_EMPLOYEE)
    public ResponseEntity<ApiResponse<EmployeeResponse>> createEmployee(
            @Valid @RequestBody CreateEmployeeRequest request,
            @AuthenticationPrincipal UserPrincipal userPrincipal
    ) {
        EmployeeResponse response = employeeService.createEmployee(request, userPrincipal.getId());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Employee created successfully", response));
    }

    @PutMapping(value = "/{employeeId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Update employee")
    @RequirePermission(PermissionType.UPDATE_EMPLOYEE)
    public ResponseEntity<ApiResponse<EmployeeResponse>> updateEmployee(
            @PathVariable UUID employeeId,
            @Valid @RequestBody UpdateEmployeeRequest request,
            @AuthenticationPrincipal UserPrincipal userPrincipal
    ) {
        EmployeeResponse response = employeeService.updateEmployee(employeeId, request, userPrincipal.getId());
        return ResponseEntity.ok(ApiResponse.success("Employee updated successfully", response));
    }

    @PutMapping(value = "/{employeeId}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload employee portrait / avatar via multipart")
    @RequirePermission(PermissionType.UPDATE_EMPLOYEE)
    public ResponseEntity<ApiResponse<EmployeeResponse>> updateEmployeeAvatar(
            @PathVariable UUID employeeId,
            @RequestPart("file") MultipartFile file,
            @AuthenticationPrincipal UserPrincipal userPrincipal
    ) {
        EmployeeResponse response = employeeService.updateEmployeeAvatar(employeeId, file, userPrincipal.getId());
        return ResponseEntity.ok(ApiResponse.success("Employee portrait updated successfully", response));
    }

    @DeleteMapping("/{employeeId}")
    @Operation(summary = "Soft delete employee")
    @RequirePermission(PermissionType.DELETE_EMPLOYEE)
    public ResponseEntity<ApiResponse<Void>> deleteEmployee(
            @PathVariable UUID employeeId,
            @AuthenticationPrincipal UserPrincipal userPrincipal
    ) {
        employeeService.softDeleteEmployee(employeeId, userPrincipal.getId());
        return ResponseEntity.ok(ApiResponse.success("Employee deleted successfully", null));
    }

    @GetMapping("/stats")
    @Operation(summary = "Get employee statistics")
    @RequirePermission(PermissionType.VIEW_EMPLOYEE)
    public ResponseEntity<ApiResponse<ResourceStatsResponse>> getEmployeeStats(
            @AuthenticationPrincipal UserPrincipal userPrincipal
    ) {
        UUID managerId = getManagerScopeId(userPrincipal.getId());
        ResourceStatsResponse stats = managerId == null
                ? employeeService.getEmployeeStats()
                : employeeService.getEmployeeStatsForManager(managerId);
        return ResponseEntity.ok(ApiResponse.success("Employee statistics retrieved successfully", stats));
    }

    @GetMapping("/search")
    @Operation(summary = "Search employees by keyword")
    @RequirePermission(PermissionType.VIEW_EMPLOYEE)
    public ResponseEntity<PaginatedApiResponse<EmployeeResponse>> searchEmployees(
            @RequestParam String keyword,
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PageableDefault(size = 10) Pageable pageable
    ) {
        UUID managerId = getManagerScopeId(userPrincipal.getId());
        Page<EmployeeResponse> response = managerId == null
                ? employeeService.searchEmployees(keyword, pageable)
                : employeeService.searchEmployeesForManager(keyword, managerId, pageable);
        return ResponseEntity.ok(PaginatedApiResponse.success(response));
    }

    private UUID getManagerScopeId(UUID userId) {
        if (authorizationService.hasPermission(userId, PermissionType.CREATE_EMPLOYEE)) {
            return null;
        }
        return employeeService.getEmployeeByUserId(userId).getId();
    }
}
