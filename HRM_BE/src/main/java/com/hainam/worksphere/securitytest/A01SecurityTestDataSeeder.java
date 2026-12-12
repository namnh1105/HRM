package com.hainam.worksphere.securitytest;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.hainam.worksphere.authorization.domain.Permission;
import com.hainam.worksphere.authorization.domain.Role;
import com.hainam.worksphere.authorization.domain.RolePermission;
import com.hainam.worksphere.authorization.domain.UserRole;
import com.hainam.worksphere.authorization.repository.PermissionRepository;
import com.hainam.worksphere.authorization.repository.RolePermissionRepository;
import com.hainam.worksphere.authorization.repository.RoleRepository;
import com.hainam.worksphere.authorization.repository.UserRoleRepository;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.employee.repository.EmployeeRepository;
import com.hainam.worksphere.payroll.domain.Payroll;
import com.hainam.worksphere.payroll.domain.PayrollStatus;
import com.hainam.worksphere.payroll.repository.PayrollRepository;
import com.hainam.worksphere.department.domain.Department;
import com.hainam.worksphere.department.repository.DepartmentRepository;
import com.hainam.worksphere.shared.constant.PermissionType;
import com.hainam.worksphere.user.domain.User;
import com.hainam.worksphere.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermission;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
@Profile("security-test")
@Order(2)
@RequiredArgsConstructor
@Slf4j
public class A01SecurityTestDataSeeder implements CommandLineRunner {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final List<AccountDefinition> ACCOUNTS = List.of(
            new AccountDefinition("SUPER_ADMIN", "a01-super-admin@security-test.invalid", "A01", "Super Admin"),
            new AccountDefinition("ADMIN", "a01-admin@security-test.invalid", "A01", "Admin"),
            new AccountDefinition("HR", "a01-hr@security-test.invalid", "A01", "HR"),
            new AccountDefinition("MANAGER", "a01-manager@security-test.invalid", "A01", "Manager"),
            new AccountDefinition("USER_A", "a01-user-a@security-test.invalid", "A01", "User A"),
            new AccountDefinition("USER_B", "a01-user-b@security-test.invalid", "A01", "User B")
    );

    private static final List<String> HR_PERMISSIONS = List.of(
            PermissionType.VIEW_EMPLOYEE,
            PermissionType.CREATE_EMPLOYEE,
            PermissionType.UPDATE_EMPLOYEE,
            PermissionType.DELETE_EMPLOYEE,
            PermissionType.CREATE_STORE,
            PermissionType.UPDATE_STORE,
            PermissionType.DELETE_STORE,
            PermissionType.VIEW_STORE,
            PermissionType.VIEW_ATTENDANCE,
            PermissionType.VIEW_OWN_ATTENDANCE,
            PermissionType.CREATE_ATTENDANCE,
            PermissionType.UPDATE_ATTENDANCE,
            PermissionType.DELETE_ATTENDANCE,
            PermissionType.VIEW_WORK_SHIFT,
            PermissionType.CREATE_WORK_SHIFT,
            PermissionType.UPDATE_WORK_SHIFT,
            PermissionType.DELETE_WORK_SHIFT,
            PermissionType.VIEW_EMPLOYEE_WORK_SHIFT,
            PermissionType.MANAGE_EMPLOYEE_WORK_SHIFT,
            PermissionType.VIEW_CONTRACT,
            PermissionType.CREATE_CONTRACT,
            PermissionType.UPDATE_CONTRACT,
            PermissionType.DELETE_CONTRACT,
            PermissionType.VIEW_PAYROLL,
            PermissionType.CREATE_PAYROLL,
            PermissionType.UPDATE_PAYROLL,
            PermissionType.DELETE_PAYROLL,
            PermissionType.VIEW_OWN_PAYROLL,
            PermissionType.VIEW_LEAVE_REQUEST,
            PermissionType.VIEW_OWN_LEAVE_REQUEST,
            PermissionType.CREATE_LEAVE_REQUEST,
            PermissionType.APPROVE_LEAVE_REQUEST,
            PermissionType.VIEW_OWN_WORK_SHIFT,
            PermissionType.VIEW_PROFILE,
            PermissionType.UPDATE_PROFILE
    );

    private static final List<String> MANAGER_PERMISSIONS = List.of(
            PermissionType.VIEW_EMPLOYEE,
            PermissionType.VIEW_OWN_ATTENDANCE,
            PermissionType.CREATE_ATTENDANCE,
            PermissionType.UPDATE_ATTENDANCE,
            PermissionType.VIEW_OWN_LEAVE_REQUEST,
            PermissionType.CREATE_LEAVE_REQUEST,
            PermissionType.VIEW_OWN_WORK_SHIFT,
            PermissionType.VIEW_EMPLOYEE_WORK_SHIFT,
            PermissionType.MANAGE_EMPLOYEE_WORK_SHIFT,
            PermissionType.VIEW_OWN_PAYROLL,
            PermissionType.VIEW_REPORT,
            PermissionType.VIEW_PROFILE,
            PermissionType.UPDATE_PROFILE
    );

    private final Environment environment;
    private final ObjectMapper objectMapper;
    private final PasswordEncoder passwordEncoder;
    private final UserRepository userRepository;
    private final EmployeeRepository employeeRepository;
    private final PayrollRepository payrollRepository;
    private final DepartmentRepository departmentRepository;
    private final RoleRepository roleRepository;
    private final PermissionRepository permissionRepository;
    private final RolePermissionRepository rolePermissionRepository;
    private final UserRoleRepository userRoleRepository;

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        if (!Boolean.parseBoolean(environment.getProperty("app.security-test.seed.enabled", "false"))) {
            throw new IllegalStateException(
                    "The security-test profile is active, but APP_SECURITY_TEST_SEED_ENABLED is not true.");
        }
        verifyLocalDataSource();

        Path credentialsPath = Path.of(
                System.getProperty("user.home"), ".hrm-security-test", "a01-accounts.json");
        boolean credentialsExist = Files.exists(credentialsPath);
        ObjectNode credentials = loadOrCreateCredentials(credentialsPath);
        if (!credentialsExist) {
            verifyNoAccountCollision();
            writeCredentials(credentialsPath, credentials);
        }

        Role superAdminRole = requireActiveRole("SUPER_ADMIN");
        Role adminRole = requireActiveRole("ADMIN");
        Role userRole = requireActiveRole("USER");
        Role hrRole = findOrCreateHrRole();
        Role managerRole = findOrCreateRole("MANAGER", "Manager", MANAGER_PERMISSIONS);

        Map<String, Role> assignedRoles = new LinkedHashMap<>();
        assignedRoles.put("SUPER_ADMIN", superAdminRole);
        assignedRoles.put("ADMIN", adminRole);
        assignedRoles.put("HR", hrRole);
        assignedRoles.put("MANAGER", managerRole);
        assignedRoles.put("USER_A", userRole);
        assignedRoles.put("USER_B", userRole);

        for (AccountDefinition account : ACCOUNTS) {
            seedAccount(account, credentials.path("accounts").path(account.key()).path("password").asText(),
                    assignedRoles.get(account.key()));
        }
        assignManagerScope();
        seedPayrollFixtures();

        log.info("A01 local security test accounts are ready. Credentials file: {}", credentialsPath);
    }

    private void seedPayrollFixtures() {
        seedPayrollFixture("USER_A");
        seedPayrollFixture("USER_B");
    }

    private void seedPayrollFixture(String accountKey) {
        Employee employee = findSeededEmployee(accountKey);
        int month = 1;
        int year = 2099;
        Payroll existing = payrollRepository
                .findActiveByEmployeeIdAndMonthAndYear(employee.getId(), month, year)
                .orElse(null);
        if (existing != null) {
            if (!"security-test-fixture".equals(existing.getNote())) {
                throw new IllegalStateException("Reserved A01 payroll fixture conflicts with existing test data.");
            }
            return;
        }

        payrollRepository.save(Payroll.builder()
                .employee(employee)
                .month(month)
                .year(year)
                .baseSalary(1000.0)
                .status(PayrollStatus.DRAFT)
                .note("security-test-fixture")
                .createdBy(employee.getUser().getId())
                .build());
    }

    private ObjectNode loadOrCreateCredentials(Path credentialsPath) throws IOException {
        if (Files.exists(credentialsPath)) {
            JsonNode existing = objectMapper.readTree(credentialsPath.toFile());
            if (!existing.isObject()
                    || existing.path("project").asText().equals("HRM") == false
                    || existing.path("version").asInt() != 1
                    || !existing.path("accounts").isObject()) {
                throw new IllegalStateException("The local A01 credentials file has an unsupported format.");
            }

            ObjectNode accounts = (ObjectNode) existing.path("accounts");
            boolean changed = false;
            for (AccountDefinition account : ACCOUNTS) {
                JsonNode saved = accounts.path(account.key());
                if (saved.isMissingNode()) {
                    if (userRepository.existsByEmail(account.email())) {
                        throw new IllegalStateException(
                                "A reserved A01 account exists without local credentials: " + account.key());
                    }
                    ObjectNode generated = accounts.putObject(account.key());
                    generated.put("email", account.email());
                    generated.put("password", generatePassword());
                    changed = true;
                    continue;
                }
                if (!account.email().equals(saved.path("email").asText())
                        || saved.path("password").asText().length() < 32) {
                    throw new IllegalStateException(
                            "The local A01 credentials file is incomplete. Do not delete it while seeded accounts exist.");
                }
            }
            if (changed) {
                writeCredentials(credentialsPath, (ObjectNode) existing);
            }
            return (ObjectNode) existing;
        }

        ObjectNode root = objectMapper.createObjectNode();
        root.put("project", "HRM");
        root.put("version", 1);
        ObjectNode accounts = root.putObject("accounts");
        for (AccountDefinition account : ACCOUNTS) {
            ObjectNode saved = accounts.putObject(account.key());
            saved.put("email", account.email());
            saved.put("password", generatePassword());
        }
        return root;
    }

    private void verifyNoAccountCollision() {
        for (AccountDefinition account : ACCOUNTS) {
            if (userRepository.existsByEmail(account.email())) {
                throw new IllegalStateException(
                        "A reserved A01 account email already exists but its credentials file is missing. "
                                + "No accounts were modified.");
            }
        }
    }

    private void writeCredentials(Path credentialsPath, ObjectNode credentials) throws IOException {
        Files.createDirectories(credentialsPath.getParent());
        restrictDirectoryPermissions(credentialsPath.getParent());
        objectMapper.writerWithDefaultPrettyPrinter().writeValue(credentialsPath.toFile(), credentials);
        restrictFilePermissions(credentialsPath);
    }

    private void restrictDirectoryPermissions(Path path) throws IOException {
        try {
            Files.setPosixFilePermissions(path, EnumSet.of(
                    PosixFilePermission.OWNER_READ,
                    PosixFilePermission.OWNER_WRITE,
                    PosixFilePermission.OWNER_EXECUTE));
        } catch (UnsupportedOperationException ignored) {
            // Windows applies the user profile directory's inherited ACL.
        }
    }

    private void restrictFilePermissions(Path path) throws IOException {
        try {
            Files.setPosixFilePermissions(path, EnumSet.of(
                    PosixFilePermission.OWNER_READ,
                    PosixFilePermission.OWNER_WRITE));
        } catch (UnsupportedOperationException ignored) {
            // Windows applies the user profile directory's inherited ACL.
        }
    }

    private void verifyLocalDataSource() {
        String jdbcUrl = environment.getProperty("spring.datasource.url", "");
        if (jdbcUrl.startsWith("jdbc:h2:mem:")) return;
        if (!jdbcUrl.startsWith("jdbc:")) {
            throw new IllegalStateException("A01 seeding requires a local database; no supported JDBC URL was found.");
        }

        try {
            URI databaseUri = URI.create(jdbcUrl.substring("jdbc:".length()));
            String host = databaseUri.getHost();
            if (!"postgresql".equalsIgnoreCase(databaseUri.getScheme())
                    || host == null
                    || !Set.of("localhost", "127.0.0.1", "::1", "[::1]").contains(host)) {
                throw new IllegalStateException("A01 seeding is restricted to a loopback PostgreSQL database.");
            }
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException("A01 seeding could not verify that the database is local.", ex);
        }
    }

    private Role requireActiveRole(String code) {
        Role role = roleRepository.findByCode(code)
                .orElseThrow(() -> new IllegalStateException("Required role is missing: " + code));
        if (!Boolean.TRUE.equals(role.getIsActive()) || Boolean.TRUE.equals(role.getIsDeleted())) {
            throw new IllegalStateException("Required role is not active: " + code);
        }
        return role;
    }

    private Role findOrCreateHrRole() {
        return roleRepository.findByCode("HR")
                .or(() -> roleRepository.findByCode("HR_MANAGER"))
                .map(role -> {
                    if (!Boolean.TRUE.equals(role.getIsActive()) || Boolean.TRUE.equals(role.getIsDeleted())) {
                        throw new IllegalStateException("Existing HR role is not active.");
                    }
                    return role;
                })
                .orElseGet(() -> findOrCreateRole("HR", "Human Resources", HR_PERMISSIONS));
    }

    private Role findOrCreateRole(String code, String displayName, List<String> permissionCodes) {
        Role existing = roleRepository.findByCode(code).orElse(null);
        if (existing != null) {
            if (!Boolean.TRUE.equals(existing.getIsActive()) || Boolean.TRUE.equals(existing.getIsDeleted())) {
                throw new IllegalStateException("Existing role is not active: " + code);
            }
            return existing;
        }

        Role role = roleRepository.save(Role.builder()
                .code(code)
                .displayName(displayName)
                .description("A01 local security-test role")
                .isSystem(false)
                .isActive(true)
                .isDeleted(false)
                .build());

        List<RolePermission> assignments = new ArrayList<>();
        for (String permissionCode : permissionCodes) {
            Permission permission = permissionRepository.findByCode(permissionCode)
                    .filter(value -> Boolean.TRUE.equals(value.getIsActive())
                            && !Boolean.TRUE.equals(value.getIsDeleted()))
                    .orElseThrow(() -> new IllegalStateException(
                            "Required permission is missing or inactive: " + permissionCode));
            assignments.add(RolePermission.builder()
                    .role(role)
                    .permission(permission)
                    .isActive(true)
                    .build());
        }
        rolePermissionRepository.saveAll(assignments);
        log.info("Created local A01 role {}", code);
        return role;
    }

    private void seedAccount(AccountDefinition account, String password, Role role) {
        User user = userRepository.findByEmail(account.email()).orElse(null);
        if (user == null) {
            user = userRepository.save(User.builder()
                    .email(account.email())
                    .password(passwordEncoder.encode(password))
                    .isEnabled(true)
                    .isDeleted(false)
                    .build());
            user.setCreatedBy(user.getId());
            user = userRepository.save(user);
            log.info("Created local A01 account for role {}", account.key());
        } else if (!Boolean.TRUE.equals(user.getIsEnabled()) || Boolean.TRUE.equals(user.getIsDeleted())) {
            throw new IllegalStateException("A reserved A01 account is inactive: " + account.key());
        }

        Employee employee = employeeRepository.findActiveByUserId(user.getId()).orElse(null);
        if (employee == null) {
            employeeRepository.save(Employee.builder()
                    .employeeCode("A01-" + account.key())
                    .user(user)
                    .firstName(account.firstName())
                    .lastName(account.lastName())
                    .fullName(account.firstName() + " " + account.lastName())
                    .email(account.email())
                    .createdBy(user.getId())
                    .build());
        }

        List<UserRole> activeAssignments = userRoleRepository.findByUserIdAndIsActiveTrue(user.getId());
        if (activeAssignments.stream().anyMatch(assignment -> !assignment.getRole().getId().equals(role.getId()))) {
            throw new IllegalStateException("A reserved A01 account has an unexpected active role: " + account.key());
        }

        UserRole assignment = userRoleRepository.findByUserIdAndRoleId(user.getId(), role.getId()).orElse(null);
        if (assignment == null) {
            userRoleRepository.save(UserRole.builder()
                    .userId(user.getId())
                    .role(role)
                    .isActive(true)
                    .build());
        } else if (!Boolean.TRUE.equals(assignment.getIsActive())) {
            assignment.setIsActive(true);
            userRoleRepository.save(assignment);
        }
    }

    private void assignManagerScope() {
        Employee manager = findSeededEmployee("MANAGER");
        Department managedDepartment = findOrCreateTestDepartment("A01-MANAGED", manager);
        Department outsideDepartment = findOrCreateTestDepartment("A01-OUTSIDE", null);

        Employee userA = findSeededEmployee("USER_A");
        userA.setDepartment(managedDepartment);
        employeeRepository.save(userA);

        Employee userB = findSeededEmployee("USER_B");
        userB.setDepartment(outsideDepartment);
        employeeRepository.save(userB);
    }

    private Employee findSeededEmployee(String accountKey) {
        AccountDefinition account = ACCOUNTS.stream()
                .filter(candidate -> candidate.key().equals(accountKey))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Unknown A01 account: " + accountKey));
        User user = userRepository.findByEmail(account.email())
                .orElseThrow(() -> new IllegalStateException("Seeded A01 account is missing: " + accountKey));
        return employeeRepository.findActiveByUserId(user.getId())
                .orElseThrow(() -> new IllegalStateException("Seeded A01 employee is missing: " + accountKey));
    }

    private Department findOrCreateTestDepartment(String code, Employee manager) {
        Department department = departmentRepository.findActiveByCode(code).orElse(null);
        if (department == null) {
            department = departmentRepository.save(Department.builder()
                    .name(code)
                    .code(code)
                    .manager(manager)
                    .isActive(true)
                    .isDeleted(false)
                    .build());
        } else {
            if (!Boolean.TRUE.equals(department.getIsActive())) {
                throw new IllegalStateException("Reserved A01 department is inactive: " + code);
            }
            java.util.UUID expectedManagerId = manager != null ? manager.getId() : null;
            java.util.UUID currentManagerId = department.getManager() != null
                    ? department.getManager().getId()
                    : null;
            if (!java.util.Objects.equals(expectedManagerId, currentManagerId)) {
                throw new IllegalStateException("Reserved A01 department has an unexpected manager: " + code);
            }
        }
        return department;
    }

    private String generatePassword() {
        byte[] random = new byte[32];
        SECURE_RANDOM.nextBytes(random);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(random);
    }

    private record AccountDefinition(
            String key,
            String email,
            String firstName,
            String lastName) {
    }
}
