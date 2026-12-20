package com.hainam.worksphere.authorization.service;

import com.hainam.worksphere.authorization.domain.Permission;
import com.hainam.worksphere.authorization.domain.Role;
import com.hainam.worksphere.authorization.domain.RolePermission;
import com.hainam.worksphere.authorization.repository.PermissionRepository;
import com.hainam.worksphere.authorization.repository.RoleRepository;
import com.hainam.worksphere.authorization.repository.RolePermissionRepository;
import com.hainam.worksphere.shared.constant.PermissionType;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
@Order(1)
public class AuthorizationInitializerService implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final RolePermissionRepository rolePermissionRepository;

    @Override
    @Transactional
    public void run(String... args) {
        createDefaultPermissions();
        createDefaultRoles();
        assignPermissionsToRoles();
    }

    private void createDefaultPermissions() {
        log.info("Creating default permissions...");

        List<PermissionType.PermissionDef> permissions = PermissionType.all();

        for (PermissionType.PermissionDef permDef : permissions) {
            if (!permissionRepository.existsByCode(permDef.getCode())) {
                Permission permission = Permission.builder()
                        .code(permDef.getCode())
                        .displayName(permDef.getDisplayName())
                        .description(permDef.getDescription())
                        .resource(permDef.getResource())
                        .action(permDef.getAction())
                        .isSystem(true)
                        .isActive(true)
                        .build();

                permissionRepository.save(permission);
                log.debug("Created permission: {}", permDef.getCode());
            }
        }

        log.info("Default permissions created: {} total definitions", permissions.size());
    }

    private void createDefaultRoles() {
        log.info("Creating default roles...");

        List<RoleData> roles = Arrays.asList(
            new RoleData("SUPER_ADMIN", "Super Administrator", "Full system access with all permissions"),
            new RoleData("ADMIN", "Administrator", "Administrative access with user and role management"),
            new RoleData("HR", "Human Resources", "Human resources and employee management"),
            new RoleData("MANAGER", "Manager", "Manage assigned employee schedules and view employee directory"),
            new RoleData("USER", "User", "Basic user with profile management permissions")
        );

        for (RoleData roleData : roles) {
            if (!roleRepository.existsByCode(roleData.code)) {
                Role role = Role.builder()
                        .code(roleData.code)
                        .displayName(roleData.displayName)
                        .description(roleData.description)
                        .isSystem(true)
                        .isActive(true)
                        .build();

                roleRepository.save(role);
                log.debug("Created role: {}", roleData.code);
            }
        }
    }

    private void assignPermissionsToRoles() {
        log.info("Assigning permissions to roles...");

        syncRolePermissions("SUPER_ADMIN", permissionRepository.findAll().stream()
                .map(Permission::getCode).collect(java.util.stream.Collectors.toSet()));
        syncRolePermissions("ADMIN", Set.of(
                PermissionType.MANAGE_USER, PermissionType.VIEW_USER, PermissionType.CREATE_USER,
                PermissionType.UPDATE_USER, PermissionType.DELETE_USER, PermissionType.RESTORE_USER,
                PermissionType.PERMANENT_DELETE_USER, PermissionType.MANAGE_ROLES,
                PermissionType.ASSIGN_ROLES, PermissionType.REVOKE_ROLES, PermissionType.MANAGE_USER_ROLE,
                PermissionType.READ_USER_ROLE, PermissionType.VIEW_PROFILE, PermissionType.VIEW_OWN_PAYROLL));
        Set<String> hrPermissions = Set.of(
                PermissionType.VIEW_EMPLOYEE, PermissionType.CREATE_EMPLOYEE, PermissionType.UPDATE_EMPLOYEE,
                PermissionType.DELETE_EMPLOYEE, PermissionType.VIEW_STORE, PermissionType.CREATE_STORE,
                PermissionType.UPDATE_STORE, PermissionType.DELETE_STORE, PermissionType.VIEW_ATTENDANCE,
                PermissionType.VIEW_OWN_ATTENDANCE, PermissionType.CREATE_ATTENDANCE,
                PermissionType.UPDATE_ATTENDANCE, PermissionType.DELETE_ATTENDANCE, PermissionType.VIEW_WORK_SHIFT,
                PermissionType.CREATE_WORK_SHIFT, PermissionType.UPDATE_WORK_SHIFT, PermissionType.DELETE_WORK_SHIFT,
                PermissionType.VIEW_CONTRACT, PermissionType.CREATE_CONTRACT, PermissionType.UPDATE_CONTRACT,
                PermissionType.DELETE_CONTRACT, PermissionType.VIEW_PAYROLL, PermissionType.VIEW_OWN_PAYROLL,
                PermissionType.CREATE_PAYROLL,
                PermissionType.UPDATE_PAYROLL, PermissionType.DELETE_PAYROLL, PermissionType.VIEW_LEAVE_REQUEST,
                PermissionType.VIEW_OWN_LEAVE_REQUEST, PermissionType.CREATE_LEAVE_REQUEST,
                PermissionType.APPROVE_LEAVE_REQUEST, PermissionType.VIEW_EMPLOYEE_WORK_SHIFT,
                PermissionType.MANAGE_EMPLOYEE_WORK_SHIFT, PermissionType.VIEW_OWN_WORK_SHIFT,
                PermissionType.VIEW_PROFILE, PermissionType.UPDATE_PROFILE);
        syncRolePermissions("HR", hrPermissions);
        syncRolePermissions("MANAGER", Set.of(
                PermissionType.VIEW_EMPLOYEE, PermissionType.VIEW_OWN_ATTENDANCE,
                PermissionType.CREATE_ATTENDANCE, PermissionType.UPDATE_ATTENDANCE,
                PermissionType.VIEW_OWN_LEAVE_REQUEST, PermissionType.CREATE_LEAVE_REQUEST,
                PermissionType.VIEW_OWN_WORK_SHIFT, PermissionType.VIEW_EMPLOYEE_WORK_SHIFT,
                PermissionType.MANAGE_EMPLOYEE_WORK_SHIFT, PermissionType.VIEW_REPORT,
                PermissionType.VIEW_PROFILE, PermissionType.UPDATE_PROFILE, PermissionType.VIEW_OWN_PAYROLL));
        syncRolePermissions("USER", Set.of(
                PermissionType.VIEW_PROFILE, PermissionType.UPDATE_PROFILE,
                PermissionType.VIEW_OWN_ATTENDANCE, PermissionType.CREATE_ATTENDANCE,
                PermissionType.UPDATE_ATTENDANCE, PermissionType.VIEW_OWN_WORK_SHIFT,
                PermissionType.VIEW_OWN_LEAVE_REQUEST, PermissionType.CREATE_LEAVE_REQUEST,
                PermissionType.VIEW_OWN_PAYROLL));

        roleRepository.findByCode("HR_MANAGER")
                .ifPresent(role -> syncRolePermissions(role, hrPermissions));
    }

    private void syncRolePermissions(String roleCode, Set<String> permissionCodes) {
        roleRepository.findByCode(roleCode)
                .ifPresent(role -> syncRolePermissions(role, permissionCodes));
    }

    private void syncRolePermissions(Role role, Set<String> permissionCodes) {
        List<RolePermission> assignments = rolePermissionRepository.findByRoleId(role.getId());
        Map<java.util.UUID, RolePermission> assignmentsByPermissionId = new HashMap<>();
        for (RolePermission assignment : assignments) {
            assignment.setIsActive(permissionCodes.contains(assignment.getPermission().getCode()));
            assignmentsByPermissionId.putIfAbsent(assignment.getPermission().getId(), assignment);
        }

        for (String permissionCode : permissionCodes) {
            Permission permission = permissionRepository.findByCode(permissionCode)
                    .orElseThrow(() -> new IllegalStateException(
                            "Default permission is missing: " + permissionCode));
            RolePermission assignment = assignmentsByPermissionId.get(permission.getId());
            if (assignment == null) {
                assignment = RolePermission.builder()
                        .role(role)
                        .permission(permission)
                        .build();
                assignments.add(assignment);
                assignmentsByPermissionId.put(permission.getId(), assignment);
            }
            assignment.setIsActive(true);
        }

        rolePermissionRepository.saveAll(assignments);
        // MANAGER gets store, employee, work shift and attendance management
        Role manager = roleRepository.findByCode("MANAGER").orElse(null);
        if (manager != null) {
            String[] managerPermissions = {
                PermissionType.VIEW_PROFILE, PermissionType.UPDATE_PROFILE,
                PermissionType.VIEW_USER, PermissionType.READ_USER_ROLE,
                PermissionType.VIEW_DEPARTMENT, PermissionType.VIEW_STORE,
                PermissionType.VIEW_EMPLOYEE, PermissionType.CREATE_EMPLOYEE, PermissionType.UPDATE_EMPLOYEE,
                PermissionType.VIEW_ATTENDANCE, PermissionType.CREATE_ATTENDANCE, PermissionType.UPDATE_ATTENDANCE,
                PermissionType.VIEW_WORK_SHIFT, PermissionType.CREATE_WORK_SHIFT, PermissionType.UPDATE_WORK_SHIFT, PermissionType.DELETE_WORK_SHIFT,
                PermissionType.VIEW_LEAVE_REQUEST, PermissionType.CREATE_LEAVE_REQUEST, PermissionType.APPROVE_LEAVE_REQUEST,
                PermissionType.VIEW_CONTRACT, PermissionType.VIEW_PAYROLL,
                PermissionType.VIEW_DEGREE, PermissionType.VIEW_RELATIVE
            };
            for (String permissionCode : managerPermissions) {
                Permission permission = permissionRepository.findByCode(permissionCode).orElse(null);
                if (permission != null && !rolePermissionRepository.existsByRoleIdAndPermissionIdAndIsActiveTrue(manager.getId(), permission.getId())) {
                    RolePermission rolePermission = RolePermission.builder()
                            .role(manager)
                            .permission(permission)
                            .isActive(true)
                            .build();
                    rolePermissionRepository.save(rolePermission);
                    log.debug("Assigned permission {} to MANAGER", permission.getCode());
                }
            }
        }
    }

    private static class RoleData {
        final String code;
        final String displayName;
        final String description;

        RoleData(String code, String displayName, String description) {
            this.code = code;
            this.displayName = displayName;
            this.description = description;
        }
    }
}
