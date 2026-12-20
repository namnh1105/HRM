package com.hainam.worksphere.authorization.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.authorization.domain.Role;
import com.hainam.worksphere.authorization.domain.UserRole;
import com.hainam.worksphere.authorization.repository.UserRoleRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.springframework.security.access.AccessDeniedException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@DisplayName("UserRoleService privilege tests")
class UserRoleServiceTest extends BaseUnitTest {

    @Mock
    private UserRoleRepository userRoleRepository;

    @Mock
    private RoleService roleService;

    @InjectMocks
    private UserRoleService userRoleService;

    @Test
    @DisplayName("Should not allow an administrator to assign SUPER_ADMIN")
    void shouldDenySuperAdminRoleAssignment() {
        UUID actorId = UUID.randomUUID();
        UUID targetUserId = UUID.randomUUID();
        UUID roleId = UUID.randomUUID();
        Role superAdminRole = Role.builder()
                .id(roleId)
                .code("SUPER_ADMIN")
                .isActive(true)
                .isDeleted(false)
                .build();
        when(roleService.getRoleById(roleId)).thenReturn(superAdminRole);
        when(roleService.userHasRole(actorId, "SUPER_ADMIN")).thenReturn(false);

        assertThatThrownBy(() -> userRoleService.assignRoleToUser(targetUserId, roleId, actorId))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Only a super administrator");

        verifyNoInteractions(userRoleRepository);
    }

    @Test
    @DisplayName("Should not allow an administrator to change their own roles")
    void shouldDenySelfRoleChanges() {
        UUID actorId = UUID.randomUUID();
        UUID roleId = UUID.randomUUID();
        Role userRole = Role.builder()
                .id(roleId)
                .code("HR")
                .isActive(true)
                .isDeleted(false)
                .build();
        when(roleService.getRoleById(roleId)).thenReturn(userRole);
        when(roleService.userHasRole(actorId, "SUPER_ADMIN")).thenReturn(false);

        assertThatThrownBy(() -> userRoleService.assignRoleToUser(actorId, roleId, actorId))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("own roles");

        verifyNoInteractions(userRoleRepository);
    }

    @Test
    @DisplayName("Should not remove the last active administrator")
    void shouldDenyRemovingLastAdministrator() {
        UUID actorId = UUID.randomUUID();
        UUID targetUserId = UUID.randomUUID();
        UUID roleId = UUID.randomUUID();
        Role adminRole = Role.builder()
                .id(roleId)
                .code("ADMIN")
                .isActive(true)
                .isDeleted(false)
                .build();
        UserRole assignment = UserRole.builder()
                .userId(targetUserId)
                .role(adminRole)
                .isActive(true)
                .build();
        when(userRoleRepository.findByUserIdAndRoleId(targetUserId, roleId))
                .thenReturn(Optional.of(assignment));
        when(roleService.userHasRole(actorId, "SUPER_ADMIN")).thenReturn(true);
        when(userRoleRepository.countActiveUsersByRoleId(roleId)).thenReturn(1L);

        assertThatThrownBy(() -> userRoleService.removeRoleFromUser(targetUserId, roleId, actorId))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("last active ADMIN");

        verify(userRoleRepository, never()).save(any(UserRole.class));
    }

    @Test
    @DisplayName("Should not deactivate the last active administrator account")
    void shouldDenyDeactivatingLastAdministrator() {
        UUID userId = UUID.randomUUID();
        UUID roleId = UUID.randomUUID();
        Role adminRole = Role.builder()
                .id(roleId)
                .code("ADMIN")
                .isActive(true)
                .isDeleted(false)
                .build();
        UserRole assignment = UserRole.builder()
                .userId(userId)
                .role(adminRole)
                .isActive(true)
                .build();
        when(userRoleRepository.findByUserIdAndIsActiveTrue(userId)).thenReturn(List.of(assignment));
        when(userRoleRepository.countActiveUsersByRoleId(roleId)).thenReturn(1L);

        assertThatThrownBy(() -> userRoleService.ensureUserIsNotLastPrivilegedAccount(userId))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("last active ADMIN");
    }
}
