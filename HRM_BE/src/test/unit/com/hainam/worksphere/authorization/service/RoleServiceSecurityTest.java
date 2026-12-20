package com.hainam.worksphere.authorization.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.authorization.domain.Role;
import com.hainam.worksphere.authorization.repository.RoleRepository;
import com.hainam.worksphere.authorization.repository.UserRoleRepository;
import com.hainam.worksphere.shared.exception.BusinessRuleViolationException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@DisplayName("RoleService security tests")
class RoleServiceSecurityTest extends BaseUnitTest {

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private UserRoleRepository userRoleRepository;

    @InjectMocks
    private RoleService roleService;

    @Test
    @DisplayName("Should not create a custom role using a reserved system code")
    void shouldDenyCreatingReservedRoleCode() {
        Role customRole = Role.builder().code("admin").build();

        assertThatThrownBy(() -> roleService.createRole(customRole))
                .isInstanceOf(BusinessRuleViolationException.class)
                .hasMessageContaining("reserved for built-in roles");

        verifyNoInteractions(roleRepository, userRoleRepository);
    }

    @Test
    @DisplayName("Should not rename a custom role to a reserved system code")
    void shouldDenyRenamingCustomRoleToReservedCode() {
        UUID roleId = UUID.randomUUID();
        Role currentRole = Role.builder()
                .id(roleId)
                .code("CUSTOM")
                .isActive(true)
                .isDeleted(false)
                .build();
        Role requestedRole = Role.builder()
                .id(roleId)
                .code("SUPER_ADMIN")
                .isActive(true)
                .build();
        when(roleRepository.findByIdWithPermissions(roleId)).thenReturn(Optional.of(currentRole));

        assertThatThrownBy(() -> roleService.updateRole(roleId, requestedRole))
                .isInstanceOf(BusinessRuleViolationException.class)
                .hasMessageContaining("reserved for built-in roles");

        verify(roleRepository, never()).save(any(Role.class));
    }

    @Test
    @DisplayName("Should not deactivate the ADMIN role while active users are assigned")
    void shouldDenyDeactivatingAssignedAdminRole() {
        UUID roleId = UUID.randomUUID();
        Role adminRole = Role.builder()
                .id(roleId)
                .code("ADMIN")
                .isActive(true)
                .isDeleted(false)
                .build();
        Role deactivatedRole = Role.builder()
                .id(roleId)
                .code("ADMIN")
                .isActive(false)
                .isDeleted(false)
                .build();
        when(roleRepository.findByIdWithPermissions(roleId)).thenReturn(Optional.of(adminRole));
        when(userRoleRepository.countActiveUsersByRoleId(roleId)).thenReturn(1L);

        assertThatThrownBy(() -> roleService.updateRole(roleId, deactivatedRole))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("while active users are assigned");

        verify(roleRepository, never()).save(any(Role.class));
    }
}
