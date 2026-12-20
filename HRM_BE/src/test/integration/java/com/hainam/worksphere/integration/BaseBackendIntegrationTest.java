package com.hainam.worksphere.integration;

import com.cloudinary.Cloudinary;
import com.cloudinary.Uploader;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hainam.worksphere.attendance.repository.AttendanceRepository;
import com.hainam.worksphere.auth.security.UserPrincipal;
import com.hainam.worksphere.auth.util.JwtUtil;
import com.hainam.worksphere.authorization.domain.Permission;
import com.hainam.worksphere.authorization.domain.Role;
import com.hainam.worksphere.authorization.domain.UserRole;
import com.hainam.worksphere.authorization.repository.PermissionRepository;
import com.hainam.worksphere.authorization.repository.RoleRepository;
import com.hainam.worksphere.authorization.repository.UserRoleRepository;
import com.hainam.worksphere.contract.repository.ContractRepository;
import com.hainam.worksphere.department.domain.Department;
import com.hainam.worksphere.department.repository.DepartmentRepository;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.employee.domain.EmploymentStatus;
import com.hainam.worksphere.employee.domain.Gender;
import com.hainam.worksphere.employee.repository.EmployeeRepository;
import com.hainam.worksphere.leave.repository.LeaveRequestRepository;
import com.hainam.worksphere.notification.repository.NotificationRepository;
import com.hainam.worksphere.payroll.mapper.PayrollMapper;
import com.hainam.worksphere.payroll.repository.PayrollRepository;
import com.hainam.worksphere.shared.audit.repository.AuditLogRepository;
import com.hainam.worksphere.shared.service.CloudinaryService;
import com.hainam.worksphere.shared.util.FaceApiClient;
import com.hainam.worksphere.store.domain.Store;
import com.hainam.worksphere.store.repository.StoreRepository;
import com.hainam.worksphere.user.domain.User;
import com.hainam.worksphere.user.repository.UserRepository;
import com.hainam.worksphere.workshift.repository.EmployeeWorkShiftRepository;
import com.hainam.worksphere.workshift.repository.WorkShiftRepository;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.BeforeEach;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.containers.PostgreSQLContainer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Base class for Backend Integration Tests (TC08 - TC13).
 * Uses Testcontainers PostgreSQL automatically when Docker daemon is running,
 * and falls back to PostgreSQL-compatible embedded DB (with jsonb domain)
 * when Docker daemon is unavailable on the local machine.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class BaseBackendIntegrationTest {

    private static final boolean DOCKER_AVAILABLE = detectDocker();
    private static final PostgreSQLContainer<?> POSTGRES_CONTAINER;
    private static final HttpServer FACE_STUB_SERVER;
    protected static final String FACE_STUB_BASE_URL;

    protected static final AtomicInteger FACE_VERIFY_STATUS = new AtomicInteger(200);
    protected static final AtomicReference<String> FACE_VERIFY_BODY = new AtomicReference<>(
            "{\"success\":true,\"data\":{\"matched\":true}}"
    );
    protected static final AtomicInteger FACE_REGISTER_STATUS = new AtomicInteger(200);
    protected static final AtomicReference<String> FACE_REGISTER_BODY = new AtomicReference<>(
            "{\"success\":true,\"message\":\"Đăng ký khuôn mặt đang được xử lý\",\"data\":{\"jobId\":\"job-tc13-001\",\"employeeId\":\"emp\",\"message\":\"Queued\"}}"
    );
    protected static final AtomicInteger FACE_STATUS_HTTP_CODE = new AtomicInteger(200);
    protected static final AtomicReference<String> FACE_STATUS_BODY = new AtomicReference<>(
            "{\"success\":true,\"data\":{\"registered\":true,\"employeeId\":\"emp\"}}"
    );

    static {
        if (DOCKER_AVAILABLE) {
            PostgreSQLContainer<?> container = new PostgreSQLContainer<>("postgres:15-alpine")
                    .withDatabaseName("worksphere_test")
                    .withUsername("test")
                    .withPassword("test");
            container.start();
            POSTGRES_CONTAINER = container;
        } else {
            POSTGRES_CONTAINER = null;
        }

        try {
            FACE_STUB_SERVER = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            FACE_STUB_SERVER.createContext("/face/verify", exchange -> {
                byte[] bytes = FACE_VERIFY_BODY.get().getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json; charset=utf-8");
                exchange.sendResponseHeaders(FACE_VERIFY_STATUS.get(), bytes.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            });
            FACE_STUB_SERVER.createContext("/face/register", exchange -> {
                byte[] bytes = FACE_REGISTER_BODY.get().getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json; charset=utf-8");
                exchange.sendResponseHeaders(FACE_REGISTER_STATUS.get(), bytes.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            });
            FACE_STUB_SERVER.createContext("/face/status/", exchange -> {
                String path = exchange.getRequestURI().getPath();
                String empId = path.substring(path.lastIndexOf('/') + 1);
                String body = FACE_STATUS_BODY.get().replace("\"emp\"", "\"" + empId + "\"");
                byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json; charset=utf-8");
                exchange.sendResponseHeaders(FACE_STATUS_HTTP_CODE.get(), bytes.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            });
            FACE_STUB_SERVER.start();
            FACE_STUB_BASE_URL = "http://127.0.0.1:" + FACE_STUB_SERVER.getAddress().getPort();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to start local Face API stub server", e);
        }
    }

    private static boolean detectDocker() {
        try {
            return DockerClientFactory.instance().isDockerAvailable();
        } catch (Throwable t) {
            return false;
        }
    }

    @DynamicPropertySource
    static void registerDynamicProperties(DynamicPropertyRegistry registry) {
        if (DOCKER_AVAILABLE && POSTGRES_CONTAINER != null) {
            registry.add("spring.datasource.url", POSTGRES_CONTAINER::getJdbcUrl);
            registry.add("spring.datasource.username", POSTGRES_CONTAINER::getUsername);
            registry.add("spring.datasource.password", POSTGRES_CONTAINER::getPassword);
            registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
            registry.add("spring.jpa.database-platform", () -> "org.hibernate.dialect.PostgreSQLDialect");
        } else {
            registry.add("spring.datasource.url", () ->
                    "jdbc:h2:mem:worksphere_it;DB_CLOSE_DELAY=-1;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH;NON_KEYWORDS=MONTH,YEAR,VALUE,USER,KEY,ORDER;INIT=CREATE DOMAIN IF NOT EXISTS jsonb AS JSON");
            registry.add("spring.datasource.username", () -> "sa");
            registry.add("spring.datasource.password", () -> "");
            registry.add("spring.datasource.driver-class-name", () -> "org.h2.Driver");
            registry.add("spring.jpa.database-platform", () -> "org.hibernate.dialect.H2Dialect");
        }

        registry.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        registry.add("jwt.secret", () -> "d29ya3NwaGVyZV90ZXN0X3NlY3JldF9rZXlfbXVzdF9iZV9hdF9sZWFzdF8yNTZfYml0c19sb25nXzIwMjY=");
        registry.add("JWT_SECRET", () -> "d29ya3NwaGVyZV90ZXN0X3NlY3JldF9rZXlfbXVzdF9iZV9hdF9sZWFzdF8yNTZfYml0c19sb25nXzIwMjY=");
        registry.add("app.rate-limit.enabled", () -> "false");
        registry.add("app.cache.fallback.enabled", () -> "true");
        registry.add("app.cache.fallback.periodic-health-check", () -> "false");
        registry.add("app.audit.enabled", () -> "true");
        registry.add("app.security.rbac.enabled", () -> "true");
        registry.add("face-api.base-url", () -> FACE_STUB_BASE_URL);
    }

    @Autowired protected MockMvc mockMvc;
    @Autowired protected ObjectMapper objectMapper;
    @Autowired protected JwtUtil jwtUtil;
    @Autowired protected PasswordEncoder passwordEncoder;
    @Autowired protected FaceApiClient faceApiClient;

    @Autowired protected UserRepository userRepository;
    @Autowired protected RoleRepository roleRepository;
    @Autowired protected PermissionRepository permissionRepository;
    @Autowired protected UserRoleRepository userRoleRepository;
    @Autowired protected EmployeeRepository employeeRepository;
    @Autowired protected DepartmentRepository departmentRepository;
    @Autowired protected StoreRepository storeRepository;
    @Autowired protected ContractRepository contractRepository;
    @Autowired protected WorkShiftRepository workShiftRepository;
    @Autowired protected EmployeeWorkShiftRepository employeeWorkShiftRepository;
    @Autowired protected AttendanceRepository attendanceRepository;
    @Autowired protected LeaveRequestRepository leaveRequestRepository;
    @Autowired protected PayrollRepository payrollRepository;
    @Autowired protected NotificationRepository notificationRepository;
    @Autowired protected AuditLogRepository auditLogRepository;

    @MockBean protected Cloudinary cloudinary;
    @SpyBean protected CloudinaryService cloudinaryService;
    @SpyBean protected PayrollMapper payrollMapper;

    protected Uploader mockUploader;

    @BeforeEach
    void baseReset() throws Exception {
        Mockito.reset(cloudinary, cloudinaryService, payrollMapper);
        mockUploader = mock(Uploader.class);
        when(cloudinary.uploader()).thenReturn(mockUploader);
        when(mockUploader.upload(any(), anyMap())).thenReturn(Map.of(
                "secure_url", "https://res.cloudinary.com/worksphere/contracts/hop_dong_chinh_thuc.pdf"
        ));

        FACE_VERIFY_STATUS.set(200);
        FACE_VERIFY_BODY.set("{\"success\":true,\"data\":{\"matched\":true}}");
        FACE_REGISTER_STATUS.set(200);
        FACE_REGISTER_BODY.set("{\"success\":true,\"message\":\"Đăng ký khuôn mặt đang được xử lý\",\"data\":{\"jobId\":\"job-tc13-001\",\"employeeId\":\"emp\",\"message\":\"Queued\"}}");
        FACE_STATUS_HTTP_CODE.set(200);
        FACE_STATUS_BODY.set("{\"success\":true,\"data\":{\"registered\":true,\"employeeId\":\"emp\"}}");
    }

    protected void cleanDomainData() {
        notificationRepository.deleteAll();
        payrollRepository.deleteAll();
        leaveRequestRepository.deleteAll();
        attendanceRepository.deleteAll();
        employeeWorkShiftRepository.deleteAll();
        contractRepository.deleteAll();
        employeeRepository.deleteAll();
        workShiftRepository.deleteAll();
        departmentRepository.deleteAll();
        storeRepository.deleteAll();
        auditLogRepository.deleteAll();
    }

    protected record AuthContext(User user, Employee employee, String bearerToken) {}

    protected AuthContext createAuthenticatedHrAdmin(String suffix) {
        return createUserWithRole("hr." + suffix + "@worksphere.com", "Password123@", "SUPER_ADMIN", "HR_" + suffix, "HR Manager " + suffix);
    }

    protected AuthContext createAuthenticatedEmployee(String suffix) {
        return createUserWithRole("emp." + suffix + "@worksphere.com", "Password123@", "SUPER_ADMIN", "EMP_" + suffix, "An Nguyen " + suffix);
    }

    protected AuthContext createUserWithRole(String email, String rawPassword, String roleCode, String empCode, String fullName) {
        User user = userRepository.save(User.builder()
                .email(email)
                .password(passwordEncoder.encode(rawPassword))
                .isEnabled(true)
                .isDeleted(false)
                .build());

        Role role = roleRepository.findByCode(roleCode).orElseThrow();
        userRoleRepository.save(UserRole.builder()
                .userId(user.getId())
                .role(role)
                .isActive(true)
                .build());

        String safeCode = empCode.length() > 20 ? empCode.substring(0, 20) : empCode;
        Employee employee = employeeRepository.save(Employee.builder()
                .user(user)
                .employeeCode(safeCode)
                .firstName("An")
                .lastName("Nguyen")
                .fullName(fullName)
                .email(email)
                .phone("0901234567")
                .gender(Gender.MALE)
                .dateOfBirth(LocalDate.of(1995, 5, 10))
                .joinDate(LocalDate.of(2025, 1, 1))
                .position("Software Engineer")
                .employmentStatus(EmploymentStatus.ACTIVE)
                .isDeleted(false)
                .build());

        List<Permission> allPerms = permissionRepository.findAll();
        UserPrincipal principal = UserPrincipal.create(user, List.of(role), allPerms);
        String token = "Bearer " + jwtUtil.generateAccessToken(principal);
        return new AuthContext(user, employee, token);
    }

    protected Store createStore(String code, String name) {
        return storeRepository.save(Store.builder()
                .code(code)
                .name(name)
                .address("123 Nguyen Hue, HCMC")
                .isActive(true)
                .isDeleted(false)
                .build());
    }

    protected Department createDepartment(String code, String name, Store store) {
        return departmentRepository.save(Department.builder()
                .code(code)
                .name(name)
                .description("Department " + name)
                .store(store)
                .isActive(true)
                .isDeleted(false)
                .build());
    }

    protected Employee createStandaloneEmployee(String code, String email, Department department, Store store) {
        return employeeRepository.save(Employee.builder()
                .employeeCode(code)
                .firstName("NhanVien")
                .lastName(code)
                .fullName("Nhan Vien " + code)
                .email(email)
                .phone("0912345678")
                .gender(Gender.MALE)
                .joinDate(LocalDate.of(2025, 1, 1))
                .department(department)
                .store(store)
                .employmentStatus(EmploymentStatus.ACTIVE)
                .isDeleted(false)
                .build());
    }
}
