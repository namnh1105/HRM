package com.hainam.worksphere.authorization.service;

import com.hainam.worksphere.authorization.domain.Role;
import com.hainam.worksphere.authorization.domain.UserRole;
import com.hainam.worksphere.authorization.repository.UserRoleRepository;
import com.hainam.worksphere.shared.config.CacheConfig;
import com.hainam.worksphere.shared.exception.DuplicateResourceException;
import com.hainam.worksphere.shared.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Caching;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class UserRoleService {

    private final UserRoleRepository userRoleRepository;
    private final RoleService roleService;

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = CacheConfig.USER_ROLES_CACHE, key = "#userId.toString()"),
        @CacheEvict(value = CacheConfig.USER_PERMISSIONS_CACHE, key = "#userId.toString()")
    })
    public UserRole assignRoleToUser(UUID userId, UUID roleId) {
        return assignRoleToUserInternal(userId, roleService.getRoleById(roleId));
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = CacheConfig.USER_ROLES_CACHE, key = "#userId.toString()"),
        @CacheEvict(value = CacheConfig.USER_PERMISSIONS_CACHE, key = "#userId.toString()")
    })
    public UserRole assignRoleToUser(UUID userId, UUID roleId, UUID actorId) {
        Role role = roleService.getRoleById(roleId);
        ensureMayChangeRoles(actorId, userId, List.of(role));
        return assignRoleToUserInternal(userId, role);
    }

    private UserRole assignRoleToUserInternal(UUID userId, Role role) {
        if (!Boolean.TRUE.equals(role.getIsActive()) || Boolean.TRUE.equals(role.getIsDeleted())) {
            throw new AccessDeniedException("Cannot assign an inactive role");
        }
        UUID roleId = role.getId();
        Optional<UserRole> existing = userRoleRepository.findByUserIdAndRoleId(userId, roleId);
        if (existing.isPresent()) {
            if (existing.get().getIsActive()) {
                throw new DuplicateResourceException("Role is already assigned to user");
            } else {
                existing.get().setIsActive(true);
                return userRoleRepository.save(existing.get());
            }
        }

        UserRole userRole = UserRole.builder()
                .userId(userId)
                .role(role)
                .isActive(true)
                .build();

        return userRoleRepository.save(userRole);
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = CacheConfig.USER_ROLES_CACHE, key = "#userId.toString()"),
        @CacheEvict(value = CacheConfig.USER_PERMISSIONS_CACHE, key = "#userId.toString()")
    })
    public void removeRoleFromUser(UUID userId, UUID roleId, UUID actorId) {
        UserRole userRole = userRoleRepository.findByUserIdAndRoleId(userId, roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Role assignment not found"));
        ensureMayChangeRoles(actorId, userId, List.of(userRole.getRole()));
        ensurePrivilegedRoleWillRemain(userId, userRole.getRole());

        userRole.setIsActive(false);
        userRoleRepository.save(userRole);
    }

    public Optional<UserRole> getUserRole(UUID userId, UUID roleId) {
        return userRoleRepository.findByUserIdAndRoleId(userId, roleId);
    }

    public List<UserRole> getUserRolesByUserId(UUID userId) {
        return userRoleRepository.findByUserId(userId);
    }

    public List<UserRole> getActiveUserRolesByUserId(UUID userId) {
        return userRoleRepository.findByUserIdAndIsActiveTrue(userId);
    }

    public List<UserRole> getUserRolesByRoleId(UUID roleId) {
        return userRoleRepository.findByRoleId(roleId);
    }

    public List<UserRole> getActiveUserRolesByRoleId(UUID roleId) {
        return userRoleRepository.findByRoleIdAndIsActiveTrue(roleId);
    }

    public boolean userHasRole(UUID userId, UUID roleId) {
        return userRoleRepository.existsByUserIdAndRoleIdAndIsActiveTrue(userId, roleId);
    }

    public boolean userHasRole(UUID userId, String roleCode) {
        return userRoleRepository.existsByUserIdAndRoleCodeAndIsActiveTrue(userId, roleCode);
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = CacheConfig.USER_ROLES_CACHE, key = "#userId.toString()"),
        @CacheEvict(value = CacheConfig.USER_PERMISSIONS_CACHE, key = "#userId.toString()")
    })
    public void deactivateAllRolesForUser(UUID userId) {
        userRoleRepository.deactivateByUserId(userId);
    }

    @Transactional
    @CacheEvict(value = CacheConfig.USER_ROLES_CACHE, allEntries = true)
    public void deactivateAllUsersForRole(UUID roleId) {
        userRoleRepository.deactivateByRoleId(roleId);
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = CacheConfig.USER_ROLES_CACHE, key = "#userId.toString()"),
        @CacheEvict(value = CacheConfig.USER_PERMISSIONS_CACHE, key = "#userId.toString()")
    })
    public void activateUserRole(UUID userId, UUID roleId) {
        userRoleRepository.activate(userId, roleId);
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = CacheConfig.USER_ROLES_CACHE, key = "#userId.toString()"),
        @CacheEvict(value = CacheConfig.USER_PERMISSIONS_CACHE, key = "#userId.toString()")
    })
    public void deactivateUserRole(UUID userId, UUID roleId) {
        userRoleRepository.deactivate(userId, roleId);
    }

    public long countActiveUsersByRoleId(UUID roleId) {
        return userRoleRepository.countActiveUsersByRoleId(roleId);
    }

    public void ensureUserIsNotLastPrivilegedAccount(UUID userId) {
        userRoleRepository.findByUserIdAndIsActiveTrue(userId).stream()
                .map(UserRole::getRole)
                .filter(role -> role != null && Boolean.TRUE.equals(role.getIsActive())
                        && !Boolean.TRUE.equals(role.getIsDeleted()))
                .filter(role -> "ADMIN".equals(role.getCode()) || "SUPER_ADMIN".equals(role.getCode()))
                .filter(role -> userRoleRepository.countActiveUsersByRoleId(role.getId()) == 1)
                .findFirst()
                .ifPresent(role -> {
                    throw new AccessDeniedException(
                            "Cannot deactivate or delete the last active " + role.getCode() + " account");
                });
    }

    public long countActiveRolesByUserId(UUID userId) {
        return userRoleRepository.countActiveRolesByUserId(userId);
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = CacheConfig.USER_ROLES_CACHE, key = "#userId.toString()"),
        @CacheEvict(value = CacheConfig.USER_PERMISSIONS_CACHE, key = "#userId.toString()")
    })
    public void assignRolesToUser(UUID userId, List<UUID> roleIds, UUID actorId) {
        List<Role> roles = roleIds.stream().map(roleService::getRoleById).toList();
        ensureMayChangeRoles(actorId, userId, roles);
        for (UUID roleId : roleIds) {
            assignRoleToUser(userId, roleId, actorId);
        }
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = CacheConfig.USER_ROLES_CACHE, key = "#userId.toString()"),
        @CacheEvict(value = CacheConfig.USER_PERMISSIONS_CACHE, key = "#userId.toString()")
    })
    public void removeRolesFromUser(UUID userId, List<UUID> roleIds, UUID actorId) {
        log.info("Removing {} roles from user {}", roleIds.size(), userId);

        for (UUID roleId : roleIds) {
            removeRoleFromUser(userId, roleId, actorId);
        }
    }

    @Transactional
    @Caching(evict = {
        @CacheEvict(value = CacheConfig.USER_ROLES_CACHE, key = "#userId.toString()"),
        @CacheEvict(value = CacheConfig.USER_PERMISSIONS_CACHE, key = "#userId.toString()")
    })
    public void replaceUserRoles(UUID userId, List<UUID> newRoleIds, UUID actorId) {
        List<Role> newRoles = newRoleIds.stream().map(roleService::getRoleById).toList();
        ensureMayChangeRoles(actorId, userId, newRoles);
        List<UserRole> existingAssignments = userRoleRepository.findByUserIdAndIsActiveTrue(userId);
        for (UserRole assignment : existingAssignments) {
            if (newRoleIds.stream().noneMatch(id -> id.equals(assignment.getRole().getId()))) {
                ensurePrivilegedRoleWillRemain(userId, assignment.getRole());
            }
        }
        deactivateAllRolesForUser(userId);

        assignRolesToUser(userId, newRoleIds, actorId);
    }

    private void ensureMayChangeRoles(UUID actorId, UUID userId, List<Role> requestedRoles) {
        boolean superAdmin = roleService.userHasRole(actorId, "SUPER_ADMIN");
        if (!superAdmin && actorId.equals(userId)) {
            throw new AccessDeniedException("You cannot change your own roles");
        }
        if (!superAdmin && roleService.userHasRole(userId, "SUPER_ADMIN")) {
            throw new AccessDeniedException("Only a super administrator can modify a super administrator");
        }
        if (!superAdmin && requestedRoles.stream().anyMatch(role -> "SUPER_ADMIN".equals(role.getCode()))) {
            throw new AccessDeniedException("Only a super administrator can assign the SUPER_ADMIN role");
        }
    }

    private void ensurePrivilegedRoleWillRemain(UUID userId, Role role) {
        if (("ADMIN".equals(role.getCode()) || "SUPER_ADMIN".equals(role.getCode()))
                && userRoleRepository.countActiveUsersByRoleId(role.getId()) == 1
                && userRoleRepository.findByUserIdAndRoleId(userId, role.getId())
                        .filter(UserRole::getIsActive)
                        .isPresent()) {
            throw new AccessDeniedException("Cannot remove the last active " + role.getCode() + " account");
        }
    }
}
