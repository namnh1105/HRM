package com.hainam.worksphere.user.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.TestFixtures;
import com.hainam.worksphere.auth.security.UserPrincipal;
import com.hainam.worksphere.authorization.service.UserRoleService;
import com.hainam.worksphere.authorization.domain.Permission;
import com.hainam.worksphere.authorization.domain.Role;
import com.hainam.worksphere.employee.domain.Employee;
import com.hainam.worksphere.employee.repository.EmployeeRepository;
import com.hainam.worksphere.shared.dto.ResourceStatsResponse;
import com.hainam.worksphere.shared.exception.UserNotFoundException;
import com.hainam.worksphere.shared.exception.ValidationException;
import com.hainam.worksphere.user.domain.User;
import com.hainam.worksphere.user.dto.request.ChangePasswordRequest;
import com.hainam.worksphere.user.dto.request.UpdateProfileRequest;
import com.hainam.worksphere.user.dto.response.UserResponse;
import com.hainam.worksphere.user.mapper.UserMapper;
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
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@DisplayName("UserService Tests")
class UserServiceTest extends BaseUnitTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private EmployeeRepository employeeRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private UserMapper userMapper;

    @Mock
    private UserRoleService userRoleService;

    @InjectMocks
    private UserService userService;

    private User testUser;
    private Employee testEmployee;
    private UserResponse testUserResponse;
    private UserPrincipal testUserPrincipal;

    @BeforeEach
    void setUp() {
        testUser = TestFixtures.createTestUser();
        testEmployee = Employee.builder()
            .id(UUID.randomUUID())
            .user(testUser)
            .firstName("John")
            .lastName("Doe")
            .fullName("Doe John")
            .email(testUser.getEmail())
            .avatarUrl("https://example.com/avatar.jpg")
            .build();
        testUserResponse = UserResponse.builder()
                .id(testUser.getId())
                .email(testUser.getEmail())
                .avatarUrl(testEmployee.getAvatarUrl())
                .employee(com.hainam.worksphere.employee.dto.response.EmployeeResponse.builder()
                        .firstName(testEmployee.getFirstName())
                        .lastName(testEmployee.getLastName())
                        .fullName(testEmployee.getFullName())
                        .build())
                .isActive(testUser.getIsEnabled())
                .createdAt(testUser.getCreatedAt())
                .build();

        testUserPrincipal = UserPrincipal.create(testUser);
    }

    @Test
    @DisplayName("Should get current user successfully")
    void shouldGetCurrentUserSuccessfully() {
        // Given
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(employeeRepository.findByUserId(testUser.getId())).thenReturn(Optional.of(testEmployee));
        when(userMapper.toUserResponse(testUser, testEmployee)).thenReturn(testUserResponse);

        // When
        UserResponse result = userService.getCurrentUser(testUserPrincipal);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getId()).isEqualTo(testUser.getId()),
            () -> assertThat(result.getEmail()).isEqualTo(testUser.getEmail()),
            () -> verify(userRepository).findActiveById(testUser.getId()),
            () -> verify(employeeRepository).findByUserId(testUser.getId()),
            () -> verify(userMapper).toUserResponse(testUser, testEmployee)
        );
    }

    @Test
    @DisplayName("Should throw UserNotFoundException when current user not found")
    void shouldThrowUserNotFoundExceptionWhenCurrentUserNotFound() {
        // Given
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> userService.getCurrentUser(testUserPrincipal))
                .isInstanceOf(UserNotFoundException.class);

        verify(userRepository).findActiveById(testUser.getId());
        verifyNoInteractions(userMapper);
    }

    @Test
    @DisplayName("Should get user by ID successfully")
    void shouldGetUserByIdSuccessfully() {
        // Given
        UUID userId = testUser.getId();
        when(userRepository.findActiveById(userId)).thenReturn(Optional.of(testUser));
        when(employeeRepository.findByUserId(userId)).thenReturn(Optional.of(testEmployee));
        when(userMapper.toUserResponse(testUser, testEmployee)).thenReturn(testUserResponse);

        // When
        UserResponse result = userService.getUserById(userId);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result.getId()).isEqualTo(userId),
            () -> verify(userRepository).findActiveById(userId),
            () -> verify(employeeRepository).findByUserId(userId),
            () -> verify(userMapper).toUserResponse(testUser, testEmployee)
        );
    }

    @Test
    @DisplayName("Should throw UserNotFoundException when user not found by ID")
    void shouldThrowUserNotFoundExceptionWhenUserNotFoundById() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        when(userRepository.findActiveById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> userService.getUserById(nonExistentId))
                .isInstanceOf(UserNotFoundException.class);

        verify(userRepository).findActiveById(nonExistentId);
        verifyNoInteractions(userMapper);
    }

    @Test
    @DisplayName("Should get all active users successfully")
    void shouldGetAllActiveUsersSuccessfully() {
        // Given
        List<User> users = Arrays.asList(testUser, TestFixtures.createTestUser("another@test.com"));
        Pageable pageable = PageRequest.of(0, 10);
        Page<User> userPage = new PageImpl<>(users, pageable, users.size());

        when(userRepository.findAllActive(pageable)).thenReturn(userPage);
        when(employeeRepository.findByUserId(any(UUID.class))).thenReturn(Optional.of(testEmployee));
        when(userMapper.toUserResponse(any(User.class), any(Employee.class))).thenReturn(testUserResponse);

        // When
        Page<UserResponse> result = userService.getAllActiveUsers(pageable);

        // Then
        assertAll(
            () -> assertThat(result.getContent()).hasSize(2),
            () -> verify(userRepository).findAllActive(pageable),
            () -> verify(employeeRepository, times(2)).findByUserId(any(UUID.class)),
            () -> verify(userMapper, times(2)).toUserResponse(any(User.class), any(Employee.class))
        );
    }

    @Test
    @DisplayName("Should update user profile successfully")
    void shouldUpdateUserProfileSuccessfully() {
        // Given
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setGivenName("Updated");
        request.setFamilyName("Name");

        Employee updatedEmployee = Employee.builder()
            .id(testEmployee.getId())
            .user(testUser)
            .firstName("Updated")
            .lastName("Name")
            .fullName("Name Updated")
            .email(testUser.getEmail())
            .avatarUrl(testEmployee.getAvatarUrl())
            .build();

        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(employeeRepository.findByUserId(testUser.getId())).thenReturn(Optional.of(testEmployee));
        when(employeeRepository.save(any(Employee.class))).thenReturn(updatedEmployee);
        when(userMapper.toUserResponse(testUser, updatedEmployee)).thenReturn(testUserResponse);

        // When
        UserResponse result = userService.updateProfile(testUserPrincipal, request);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> verify(userRepository).findActiveById(testUser.getId()),
            () -> verify(employeeRepository).findByUserId(testUser.getId()),
            () -> verify(employeeRepository).save(any(Employee.class)),
            () -> verify(userMapper).toUserResponse(testUser, updatedEmployee)
        );
    }

    @Test
    @DisplayName("Should change password successfully")
    void shouldChangePasswordSuccessfully() {
        // Given
        ChangePasswordRequest request = new ChangePasswordRequest();
        request.setCurrentPassword("currentPassword");
        request.setNewPassword("newPassword123");

        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(passwordEncoder.matches("currentPassword", "encodedPassword")).thenReturn(true); // Use explicit value
        when(passwordEncoder.encode("newPassword123")).thenReturn("encodedNewPassword");
        when(userRepository.save(any(User.class))).thenReturn(testUser);

        // When
        userService.changePassword(testUserPrincipal, request);

        // Then
        verify(userRepository).findActiveById(testUser.getId());
        verify(passwordEncoder).matches("currentPassword", "encodedPassword"); // Use explicit value
        verify(passwordEncoder).encode("newPassword123");
        verify(userRepository).save(any(User.class));
    }

    @Test
    @DisplayName("Should throw ValidationException for invalid current password")
    void shouldThrowValidationExceptionForInvalidCurrentPassword() {
        // Given
        ChangePasswordRequest request = new ChangePasswordRequest();
        request.setCurrentPassword("wrongPassword");
        request.setNewPassword("newPassword123");

        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(passwordEncoder.matches("wrongPassword", "encodedPassword")).thenReturn(false); // Use explicit value

        // When & Then
        assertThatThrownBy(() -> userService.changePassword(testUserPrincipal, request))
                .isInstanceOf(ValidationException.class);

        verify(userRepository).findActiveById(testUser.getId());
        verify(passwordEncoder).matches("wrongPassword", "encodedPassword"); // Use explicit value
        verify(passwordEncoder, never()).encode(anyString());
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("Should deactivate account successfully")
    void shouldDeactivateAccountSuccessfully() {
        // Given
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(userRepository.save(any(User.class))).thenReturn(testUser);

        // When
        userService.deactivateAccount(testUserPrincipal);

        // Then
        verify(userRepository).findActiveById(testUser.getId());
        verify(userRepository).save(any(User.class));
        verify(userRoleService).ensureUserIsNotLastPrivilegedAccount(testUser.getId());
    }

    @Test
    @DisplayName("Should not deactivate the last active privileged account")
    void shouldNotDeactivateLastPrivilegedAccount() {
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        doThrow(new AccessDeniedException("last privileged account"))
                .when(userRoleService).ensureUserIsNotLastPrivilegedAccount(testUser.getId());

        assertThatThrownBy(() -> userService.deactivateAccount(testUserPrincipal))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("last privileged account");

        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("Should soft delete user successfully")
    void shouldSoftDeleteUserSuccessfully() {
        // Given
        UUID userId = testUser.getId();
        UUID deletedBy = UUID.randomUUID();

        when(userRepository.findActiveById(userId)).thenReturn(Optional.of(testUser));
        when(userRepository.save(any(User.class))).thenReturn(testUser);

        // When
        userService.softDeleteUser(userId, deletedBy);

        // Then
        verify(userRepository).findActiveById(userId);
        verify(userRepository).save(any(User.class));
        verify(userRoleService).ensureUserIsNotLastPrivilegedAccount(userId);
    }

    @Test
    @DisplayName("Should soft delete current user successfully")
    void shouldSoftDeleteCurrentUserSuccessfully() {
        // Given
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(userRepository.save(any(User.class))).thenReturn(testUser);

        // When
        userService.softDeleteCurrentUser(testUserPrincipal);

        // Then
        verify(userRepository).findActiveById(testUser.getId());
        verify(userRepository).save(any(User.class));
    }

    @Test
    @DisplayName("Should restore user successfully")
    void shouldRestoreUserSuccessfully() {
        // Given
        UUID userId = testUser.getId();
        UUID restoredBy = UUID.randomUUID();
        testUser.setIsDeleted(true);
        testUser.setDeletedAt(Instant.now());

        User restoredUser = User.builder()
                .id(testUser.getId())
                .email(testUser.getEmail())
                .password(testUser.getPassword())
                .isEnabled(testUser.getIsEnabled())
                .isDeleted(false)
                .deletedAt(null)
                .deletedBy(null)
                .createdAt(testUser.getCreatedAt())
                .build();

        when(userRepository.findDeletedById(userId)).thenReturn(Optional.of(testUser));
        when(userRepository.save(any(User.class))).thenReturn(restoredUser);
        when(employeeRepository.findByUserId(restoredUser.getId())).thenReturn(Optional.of(testEmployee));
        when(userMapper.toUserResponse(restoredUser, testEmployee)).thenReturn(testUserResponse);

        // When
        UserResponse result = userService.restoreUser(userId, restoredBy);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> verify(userRepository).findDeletedById(userId),
            () -> verify(userRepository).save(any(User.class)),
            () -> verify(employeeRepository).findByUserId(restoredUser.getId()),
            () -> verify(userMapper).toUserResponse(restoredUser, testEmployee)
        );
    }

    @Test
    @DisplayName("Should throw ValidationException when trying to restore non-deleted user")
    void shouldThrowValidationExceptionWhenTryingToRestoreNonDeletedUser() {
        // Given
        UUID userId = testUser.getId();
        UUID restoredBy = UUID.randomUUID();

        when(userRepository.findDeletedById(userId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> userService.restoreUser(userId, restoredBy))
                .isInstanceOf(ValidationException.class)
                .hasMessageContaining("User not found or not deleted");

        verify(userRepository).findDeletedById(userId);
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    @DisplayName("Should permanently delete user successfully")
    void shouldPermanentlyDeleteUserSuccessfully() {
        // Given
        UUID userId = testUser.getId();
        when(userRepository.findById(userId)).thenReturn(Optional.of(testUser));

        // When
        userService.permanentDeleteUser(userId);

        // Then
        verify(userRepository).findById(userId);
        verify(userRepository).delete(testUser);
        verify(userRoleService).ensureUserIsNotLastPrivilegedAccount(userId);
    }

    @Test
    @DisplayName("Should throw UserNotFoundException when trying to permanently delete non-existent user")
    void shouldThrowUserNotFoundExceptionWhenTryingToPermanentlyDeleteNonExistentUser() {
        // Given
        UUID nonExistentId = UUID.randomUUID();
        when(userRepository.findById(nonExistentId)).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> userService.permanentDeleteUser(nonExistentId))
                .isInstanceOf(UserNotFoundException.class);

        verify(userRepository).findById(nonExistentId);
        verify(userRepository, never()).delete(any(User.class));
    }

    @Test
    @DisplayName("Should get all users with includeDeleted true and false, search users, and aggregate stats")
    void shouldGetAllUsersSearchAndStats() {
        Pageable pageable = PageRequest.of(0, 10);
        Page<User> page = new PageImpl<>(List.of(testUser), pageable, 1);

        when(userRepository.findAll(pageable)).thenReturn(page);
        when(userRepository.findAllActive(pageable)).thenReturn(page);
        when(userRepository.searchByKeyword("test", true, pageable)).thenReturn(page);
        when(employeeRepository.findByUserId(testUser.getId())).thenReturn(Optional.of(testEmployee));
        when(userMapper.toUserResponse(testUser, testEmployee)).thenReturn(testUserResponse);

        when(userRepository.countTotal()).thenReturn(100L);
        when(userRepository.countActive()).thenReturn(80L);
        when(userRepository.countInactive()).thenReturn(10L);
        when(userRepository.countDeleted()).thenReturn(10L);

        ResourceStatsResponse stats = userService.getUserStats();

        assertAll(
            () -> assertThat(userService.getAllUsers(true, pageable).getContent()).hasSize(1),
            () -> assertThat(userService.getAllUsers(false, pageable).getContent()).hasSize(1),
            () -> assertThat(userService.searchUsers("test", true, pageable).getContent()).hasSize(1),
            () -> verify(userRepository).findAll(pageable),
            () -> verify(userRepository).findAllActive(pageable),
            () -> assertThat(stats.getTotal()).isEqualTo(100L),
            () -> assertThat(stats.getActive()).isEqualTo(80L),
            () -> assertThat(stats.getInactive()).isEqualTo(10L),
            () -> assertThat(stats.getDeleted()).isEqualTo(10L)
        );
    }

    @Test
    @DisplayName("Should activate and deactivate user by ID and throw UserNotFoundException when missing")
    void shouldActivateAndDeactivateUser() {
        UUID adminId = UUID.randomUUID();
        when(userRepository.findById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(employeeRepository.findByUserId(testUser.getId())).thenReturn(Optional.of(testEmployee));
        when(userMapper.toUserResponse(testUser, testEmployee)).thenReturn(testUserResponse);

        userService.deactivateUser(testUser.getId(), adminId);
        assertThat(testUser.getIsEnabled()).isFalse();

        userService.activateUser(testUser.getId(), adminId);
        assertThat(testUser.getIsEnabled()).isTrue();

        UUID missingId = UUID.randomUUID();
        when(userRepository.findById(missingId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> userService.activateUser(missingId, adminId)).isInstanceOf(UserNotFoundException.class);
        assertThatThrownBy(() -> userService.deactivateUser(missingId, adminId)).isInstanceOf(UserNotFoundException.class);
    }

    @Test
    @DisplayName("Should auto-create Employee when updating profile without existing employee and populate authorities")
    void shouldAutoCreateEmployeeAndPopulateAuthoritiesOnUpdateProfile() {
        Role role = Role.builder().code("ADMIN").displayName("Admin").build();
        Permission perm = Permission.builder().code("user:read").displayName("Read").resource("user").action("read").build();
        UserPrincipal richPrincipal = UserPrincipal.create(testUser, List.of(role), List.of(perm));

        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setGivenName("  Minh  ");
        request.setFamilyName("  Nguyen  ");
        request.setAvatarUrl("https://cdn/new-avatar.png");

        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.of(testUser));
        when(employeeRepository.findByUserId(testUser.getId())).thenReturn(Optional.empty());
        when(employeeRepository.save(any(Employee.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userMapper.toUserResponse(eq(testUser), any(Employee.class))).thenReturn(testUserResponse);

        UserResponse res = userService.updateProfile(richPrincipal, request);

        assertAll(
            () -> assertThat(res.getRoles()).containsExactly("ADMIN"),
            () -> assertThat(res.getPermissions()).containsExactly("user:read"),
            () -> verify(employeeRepository).save(argThat(emp ->
                    "Nguyen Minh".equals(emp.getFullName())
                    && "https://cdn/new-avatar.png".equals(emp.getAvatarUrl())
                    && testUser.getEmail().equals(emp.getEmail())
            ))
        );
    }

    @Test
    @DisplayName("Should throw UserNotFoundException on updateProfile, changePassword, deactivateAccount, softDeleteUser when missing")
    void shouldThrowUserNotFoundOnWriteOperationsWhenMissing() {
        when(userRepository.findActiveById(testUser.getId())).thenReturn(Optional.empty());

        assertAll(
            () -> assertThatThrownBy(() -> userService.updateProfile(testUserPrincipal, new UpdateProfileRequest()))
                    .isInstanceOf(UserNotFoundException.class),
            () -> assertThatThrownBy(() -> userService.changePassword(testUserPrincipal, new ChangePasswordRequest()))
                    .isInstanceOf(UserNotFoundException.class),
            () -> assertThatThrownBy(() -> userService.deactivateAccount(testUserPrincipal))
                    .isInstanceOf(UserNotFoundException.class),
            () -> assertThatThrownBy(() -> userService.softDeleteUser(testUser.getId(), UUID.randomUUID()))
                    .isInstanceOf(UserNotFoundException.class)
        );
    }
}
