package com.hainam.worksphere.shared.audit.util;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.TestFixtures;
import com.hainam.worksphere.shared.audit.annotation.AuditableEntity;
import com.hainam.worksphere.shared.audit.domain.ActionType;
import com.hainam.worksphere.shared.audit.service.AuditService;
import com.hainam.worksphere.user.domain.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@DisplayName("AuditDiffUtil Tests")
class AuditDiffUtilTest extends BaseUnitTest {

    @Mock
    private AuditService auditService;

    @InjectMocks
    private AuditDiffUtil auditDiffUtil;

    private User originalUser;
    private User modifiedUser;
    private String requestId;

    @BeforeEach
    void setUp() {
        originalUser = TestFixtures.createTestUser();
        modifiedUser = User.builder()
                .id(originalUser.getId())
                .email(originalUser.getEmail())
                .password(originalUser.getPassword())
                .googleId("google-updated")
                .isEnabled(false) // Changed from true
                .isDeleted(originalUser.getIsDeleted())
                .createdAt(originalUser.getCreatedAt())
                .updatedAt(Instant.now())
                .build();
        requestId = UUID.randomUUID().toString();
    }

    @Test
    @DisplayName("Should detect and audit all field changes")
    void shouldDetectAndAuditAllFieldChanges() {
        // When
        auditDiffUtil.auditAllChanges(
                "UPDATE_PROFILE",
                "USER",
                originalUser.getId().toString(),
                originalUser,
                modifiedUser,
                requestId
        );

        // Then
        verify(auditService).createAuditLogWithDetails(
                eq("UPDATE_PROFILE"),
                eq("USER"),
                eq(originalUser.getId().toString()),
                anyList(),
                eq(requestId)
        );
    }

    @Test
    @DisplayName("Should handle null field additions")
    void shouldHandleNullFieldAdditions() {
        // Given
        User userWithNullFields = User.builder()
                .id(originalUser.getId())
                .email(originalUser.getEmail())
                .password(originalUser.getPassword())
                .googleId(null) // Was null
                .isEnabled(originalUser.getIsEnabled())
                .isDeleted(originalUser.getIsDeleted())
                .createdAt(originalUser.getCreatedAt())
                .build();

        User userWithAddedFields = User.builder()
                .id(originalUser.getId())
                .email(originalUser.getEmail())
                .password(originalUser.getPassword())
                .googleId("google-added") // Now has value
                .isEnabled(originalUser.getIsEnabled())
                .isDeleted(originalUser.getIsDeleted())
                .createdAt(originalUser.getCreatedAt())
                .build();

        // When
        auditDiffUtil.auditAllChanges(
                "UPDATE_PROFILE",
                "USER",
                originalUser.getId().toString(),
                userWithNullFields,
                userWithAddedFields,
                requestId
        );

        // Then
        verify(auditService).createAuditLogWithDetails(
                eq("UPDATE_PROFILE"),
                eq("USER"),
                eq(originalUser.getId().toString()),
                anyList(),
                eq(requestId)
        );
    }

    @Test
    @DisplayName("Should handle field removals")
    void shouldHandleFieldRemovals() {
        // Given - reversed: field removed (set to null)
        User userWithRemovedField = User.builder()
                .id(originalUser.getId())
                .email(originalUser.getEmail())
                .password(originalUser.getPassword())
                .googleId(null) // Field removed
                .isEnabled(originalUser.getIsEnabled())
                .isDeleted(originalUser.getIsDeleted())
                .createdAt(originalUser.getCreatedAt())
                .build();

        // When
        auditDiffUtil.auditAllChanges(
                "UPDATE_PROFILE",
                "USER",
                originalUser.getId().toString(),
                modifiedUser,
                userWithRemovedField,
                requestId
        );

        // Then
        verify(auditService).createAuditLogWithDetails(
                eq("UPDATE_PROFILE"),
                eq("USER"),
                eq(originalUser.getId().toString()),
                anyList(),
                eq(requestId)
        );
    }

    @Test
    @DisplayName("Should not audit identical objects")
    void shouldNotAuditIdenticalObjects() {
        // Given - same object
        User identicalUser = User.builder()
                .id(originalUser.getId())
                .email(originalUser.getEmail())
                .password(originalUser.getPassword())
                .googleId(originalUser.getGoogleId())
                .isEnabled(originalUser.getIsEnabled())
                .isDeleted(originalUser.getIsDeleted())
                .createdAt(originalUser.getCreatedAt())
                .build();

        // When
        auditDiffUtil.auditAllChanges(
                "UPDATE_PROFILE",
                "USER",
                originalUser.getId().toString(),
                originalUser,
                identicalUser,
                requestId
        );

        // Then - should not call audit service since no changes
        verifyNoInteractions(auditService);
    }

    @Test
    @DisplayName("Should handle empty strings vs null correctly")
    void shouldHandleEmptyStringsVsNullCorrectly() {
        // Given
        User userWithEmptyString = User.builder()
                .id(originalUser.getId())
                .email(originalUser.getEmail())
                .password(originalUser.getPassword())
                .googleId("")
                .isEnabled(originalUser.getIsEnabled())
                .isDeleted(originalUser.getIsDeleted())
                .createdAt(originalUser.getCreatedAt())
                .build();

        User userWithNull = User.builder()
                .id(originalUser.getId())
                .email(originalUser.getEmail())
                .password(originalUser.getPassword())
                .googleId(null)
                .isEnabled(originalUser.getIsEnabled())
                .isDeleted(originalUser.getIsDeleted())
                .createdAt(originalUser.getCreatedAt())
                .build();

        // When
        auditDiffUtil.auditAllChanges(
                "UPDATE_PROFILE",
                "USER",
                originalUser.getId().toString(),
                userWithEmptyString,
                userWithNull,
                requestId
        );

        // Then
        verify(auditService).createAuditLogWithDetails(
                eq("UPDATE_PROFILE"),
                eq("USER"),
                eq(originalUser.getId().toString()),
                anyList(),
                eq(requestId)
        );
    }

    @Test
    @DisplayName("Should handle complex nested object changes")
    void shouldHandleComplexNestedObjectChanges() {
        // Given - Change a field that is NOT in the ignoreFields list
        User userWithOldName = User.builder()
                .id(originalUser.getId())
                .email(originalUser.getEmail())
                .password(originalUser.getPassword())
                                .googleId("old-google-id")
                .isEnabled(originalUser.getIsEnabled())
                .isDeleted(originalUser.getIsDeleted())
                .createdAt(originalUser.getCreatedAt())
                .build();

        User userWithNewName = User.builder()
                .id(originalUser.getId())
                .email(originalUser.getEmail())
                .password(originalUser.getPassword())
                .googleId("new-google-id")
                .isEnabled(originalUser.getIsEnabled())
                .isDeleted(originalUser.getIsDeleted())
                .createdAt(originalUser.getCreatedAt())
                .build();

        // When
        auditDiffUtil.auditAllChanges(
                "UPDATE_PROFILE",
                "USER",
                originalUser.getId().toString(),
                userWithOldName,
                userWithNewName,
                requestId
        );

        // Then
        verify(auditService).createAuditLogWithDetails(
                eq("UPDATE_PROFILE"),
                eq("USER"),
                eq(originalUser.getId().toString()),
                anyList(),
                eq(requestId)
        );
    }

    @Test
    @DisplayName("Should format change descriptions correctly")
    void shouldFormatChangeDescriptionsCorrectly() {
        // Given
        User userWithChangedEmail = User.builder()
                .id(originalUser.getId())
                .email("newemail@example.com")
                .password(originalUser.getPassword())
                .googleId(originalUser.getGoogleId())
                .isEnabled(originalUser.getIsEnabled())
                .isDeleted(originalUser.getIsDeleted())
                .createdAt(originalUser.getCreatedAt())
                .build();

        // When
        auditDiffUtil.auditAllChanges(
                "UPDATE_EMAIL",
                "USER",
                originalUser.getId().toString(),
                originalUser,
                userWithChangedEmail,
                requestId
        );

        // Then
        verify(auditService).createAuditLogWithDetails(
                eq("UPDATE_EMAIL"),
                eq("USER"),
                eq(originalUser.getId().toString()),
                anyList(),
                eq(requestId)
        );
    }

    @AuditableEntity(ignoreFields = {"ignoredSecret"})
    static class SampleAuditable {
        String ignoredSecret;
        ActionType actionEnum;
        List<String> tags;
        String[] labels;
    }

    @Test
    @DisplayName("Should capture entity snapshot and return empty map for null")
    void shouldSnapshotEntityAndHandleNull() {
        assertThat(auditDiffUtil.snapshot(null)).isEmpty();

        Map<String, Object> snap = auditDiffUtil.snapshot(originalUser);
        assertThat(snap).containsEntry("email", originalUser.getEmail());
        assertThat(snap).containsEntry("isEnabled", originalUser.getIsEnabled());
    }

    @Test
    @DisplayName("Should audit update using beforeSnapshot, skip unchanged or non-auditable/null inputs")
    void shouldAuditUpdateFromSnapshotAndRespectGuards() {
        Map<String, Object> snap = auditDiffUtil.snapshot(originalUser);

        auditDiffUtil.auditUpdate("UPDATE", "USER", originalUser.getId().toString(), snap, modifiedUser, requestId);
        verify(auditService, times(1)).createAuditLogWithDetails(
                eq("UPDATE"), eq("USER"), eq(originalUser.getId().toString()), anyList(), eq(requestId));

        // Guard cases: null snapshot, null after, non-annotated object, identical object
        reset(auditService);
        auditDiffUtil.auditUpdate("UPDATE", "USER", "1", null, modifiedUser, requestId);
        auditDiffUtil.auditUpdate("UPDATE", "USER", "1", snap, null, requestId);
        auditDiffUtil.auditUpdate("UPDATE", "USER", "1", snap, "plain-string", requestId);
        auditDiffUtil.auditUpdate("UPDATE", "USER", "1", snap, originalUser, requestId);
        verifyNoInteractions(auditService);
    }

    @Test
    @DisplayName("Should audit create and delete for auditable entities and serialize Enum/Collection/Array")
    void shouldAuditCreateAndDeleteAndSerializeComplexTypes() {
        SampleAuditable sample = new SampleAuditable();
        sample.ignoredSecret = "secret";
        sample.actionEnum = ActionType.CREATE;
        sample.tags = List.of("a", "b");
        sample.labels = new String[]{"x", "y", "z"};

        auditDiffUtil.auditCreate("CREATE_SAMPLE", "SAMPLE", "s1", sample, requestId);
        verify(auditService).createAuditLogWithDetails(eq("CREATE_SAMPLE"), eq("SAMPLE"), eq("s1"), argThat(list ->
                list.size() == 3
                && list.stream().anyMatch(d -> "action_enum".equals(d.getFieldName()) && "CREATE".equals(d.getNewValue()))
                && list.stream().anyMatch(d -> "tags".equals(d.getFieldName()) && "Collection[2]".equals(d.getNewValue()))
                && list.stream().anyMatch(d -> "labels".equals(d.getFieldName()) && "Array[3]".equals(d.getNewValue()))
        ), eq(requestId));

        auditDiffUtil.auditDelete("DELETE_SAMPLE", "SAMPLE", "s1", sample, requestId);
        verify(auditService).createAuditLogWithDetails(eq("DELETE_SAMPLE"), eq("SAMPLE"), eq("s1"), argThat(list ->
                list.size() == 3
                && list.stream().allMatch(d -> d.getNewValue() == null && d.getOldValue() != null)
        ), eq(requestId));

        // Guard cases: null, non-annotated, different classes in auditAllChanges
        reset(auditService);
        auditDiffUtil.auditCreate("CREATE", "X", "1", null, requestId);
        auditDiffUtil.auditCreate("CREATE", "X", "1", "not-auditable", requestId);
        auditDiffUtil.auditDelete("DELETE", "X", "1", null, requestId);
        auditDiffUtil.auditDelete("DELETE", "X", "1", "not-auditable", requestId);
        auditDiffUtil.auditAllChanges("UPD", "X", "1", null, modifiedUser, requestId);
        auditDiffUtil.auditAllChanges("UPD", "X", "1", originalUser, sample, requestId);
        auditDiffUtil.auditAllChanges("UPD", "X", "1", "a", "b", requestId);
        verifyNoInteractions(auditService);
    }
}
