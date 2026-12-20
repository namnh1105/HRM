package com.hainam.worksphere.shared.audit.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.shared.audit.config.AuditProperties;
import com.hainam.worksphere.shared.audit.domain.ActionType;
import com.hainam.worksphere.shared.audit.domain.AuditLog;
import com.hainam.worksphere.shared.audit.domain.AuditLogDetail;
import com.hainam.worksphere.shared.audit.domain.AuditStatus;
import com.hainam.worksphere.shared.audit.dto.AuditLogDetailDto;
import com.hainam.worksphere.shared.audit.dto.AuditLogDto;
import com.hainam.worksphere.shared.audit.dto.AuditLogSearchRequest;
import com.hainam.worksphere.shared.audit.dto.AuditStatisticDto;
import com.hainam.worksphere.shared.audit.repository.AuditLogDetailRepository;
import com.hainam.worksphere.shared.audit.repository.AuditLogRepository;
import com.hainam.worksphere.shared.domain.EntityType;
import com.hainam.worksphere.shared.web.HttpMethod;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@DisplayName("AuditService Tests")
class AuditServiceTest extends BaseUnitTest {

    @Mock
    private AuditLogRepository auditLogRepository;

    @Mock
    private AuditLogDetailRepository auditLogDetailRepository;

    @Mock
    private ObjectMapper objectMapper;

    @Mock
    private AuditProperties auditProperties;

    @InjectMocks
    private AuditService auditService;

    private AuditLog savedAuditLog;
    private UUID auditLogId;

    @BeforeEach
    void setUp() {
        auditLogId = UUID.randomUUID();
        savedAuditLog = AuditLog.builder()
                .id(auditLogId)
                .actionType(ActionType.UPDATE)
                .actionCode("UPDATE_USER")
                .entityType(EntityType.USER)
                .entityId("user-123")
                .status(AuditStatus.SUCCESS)
                .timestamp(Instant.now())
                .build();
    }

    @Test
    @DisplayName("Should skip creating audit log when auditing is disabled")
    void shouldSkipCreatingAuditLogWhenDisabled() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(false);

        // When
        auditService.createAuditLog(
                ActionType.CREATE, "CREATE_USER", EntityType.USER, "user-1",
                null, "new", AuditStatus.SUCCESS, null);

        // Then
        verifyNoInteractions(auditLogRepository, auditLogDetailRepository);
    }

    @Test
    @DisplayName("Should create audit log header only when fieldName is null")
    void shouldCreateAuditLogHeaderWithoutDetailWhenFieldNameIsNull() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditLogRepository.save(any(AuditLog.class))).thenReturn(savedAuditLog);

        // When
        auditService.createAuditLog(
                ActionType.CREATE, "CREATE_USER", EntityType.USER, "user-123",
                null, null, null, AuditStatus.SUCCESS, null, "req-1");

        // Then
        verify(auditLogRepository).save(any(AuditLog.class));
        verifyNoInteractions(auditLogDetailRepository);
    }

    @Test
    @DisplayName("Should create audit log header and detail when fieldName is provided")
    void shouldCreateAuditLogWithFieldDetailWhenFieldNameProvided() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditLogRepository.save(any(AuditLog.class))).thenReturn(savedAuditLog);
        when(auditProperties.getMaxValueLength()).thenReturn(1000);

        // When
        auditService.createAuditLog(
                ActionType.UPDATE, "UPDATE_EMAIL", EntityType.USER, "user-123",
                "email", "old", "new", AuditStatus.SUCCESS, null, "req-2");

        // Then
        verify(auditLogRepository).save(any(AuditLog.class));
        verify(auditLogDetailRepository).save(argThat(detail ->
                detail.getAuditLogId().equals(auditLogId)
                && "email".equals(detail.getFieldName())
                && "old".equals(detail.getOldValue())
                && "new".equals(detail.getNewValue())
        ));
    }

    @Test
    @DisplayName("Should save multiple details when createAuditLogWithDetails has field changes")
    void shouldCreateAuditLogWithMultipleDetailsSuccessfully() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditLogRepository.save(any(AuditLog.class))).thenReturn(savedAuditLog);
        when(auditProperties.getMaxValueLength()).thenReturn(1000);

        List<AuditLogDetailDto> changes = List.of(
                AuditLogDetailDto.builder().fieldName("email").oldValue("a@test.com").newValue("b@test.com").build(),
                AuditLogDetailDto.builder().fieldName("phone").oldValue("0901").newValue("0902").build()
        );

        // When
        auditService.createAuditLogWithDetails(
                ActionType.UPDATE, "UPDATE_PROFILE", EntityType.USER, "user-123", changes, "req-3");

        // Then
        verify(auditLogRepository).save(any(AuditLog.class));
        verify(auditLogDetailRepository).saveAll(argThat(list -> {
            int count = 0;
            for (AuditLogDetail ignored : list) {
                count++;
            }
            return count == 2;
        }));
    }

    @Test
    @DisplayName("Should not call saveAll when fieldChanges list is empty")
    void shouldNotSaveDetailsWhenFieldChangesEmpty() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditLogRepository.save(any(AuditLog.class))).thenReturn(savedAuditLog);

        // When
        auditService.createAuditLogWithDetails(
                ActionType.UPDATE, "UPDATE_PROFILE", EntityType.USER, "user-123",
                Collections.emptyList(), "req-4");

        // Then
        verify(auditLogRepository).save(any(AuditLog.class));
        verify(auditLogDetailRepository, never()).saveAll(anyList());
    }

    @Test
    @DisplayName("Should handle repository exception gracefully without rethrowing (fail-safe)")
    void shouldHandleRepositoryExceptionGracefully() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditLogRepository.save(any(AuditLog.class))).thenThrow(new RuntimeException("DB unavailable"));

        // When & Then
        assertThatCode(() -> auditService.createAuditLog(
                ActionType.DELETE, "DELETE_USER", EntityType.USER, "user-123",
                null, null))
                .doesNotThrowAnyException();

        verify(auditLogRepository).save(any(AuditLog.class));
    }

    @Test
    @DisplayName("Should route searchAuditLogs to findByCriteria when no field filter is set")
    void shouldSearchAuditLogsWithoutFieldFilters() {
        // Given
        Pageable pageable = PageRequest.of(0, 10);
        AuditLogSearchRequest request = new AuditLogSearchRequest();
        request.setUserId("user-1");
        request.setActionType(ActionType.UPDATE);

        Page<AuditLog> page = new PageImpl<>(List.of(savedAuditLog), pageable, 1);
        when(auditLogRepository.findByCriteria(
                eq("user-1"), eq(ActionType.UPDATE), any(), any(), any(), any(), eq(pageable)))
                .thenReturn(page);
        when(auditLogDetailRepository.findByAuditLogIdOrderByIdAsc(auditLogId))
                .thenReturn(Collections.emptyList());

        // When
        Page<AuditLogDto> result = auditService.searchAuditLogs(request, pageable);

        // Then
        assertThat(result.getContent()).hasSize(1);
        verify(auditLogRepository).findByCriteria(
                eq("user-1"), eq(ActionType.UPDATE), any(), any(), any(), any(), eq(pageable));
        verify(auditLogRepository, never()).findByAllCriteria(
                any(), any(), any(), any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("Should route searchAuditLogs to findByAllCriteria when fieldName filter is set")
    void shouldSearchAuditLogsWithFieldFilters() {
        // Given
        Pageable pageable = PageRequest.of(0, 10);
        AuditLogSearchRequest request = new AuditLogSearchRequest();
        request.setFieldName("email");

        Page<AuditLog> page = new PageImpl<>(List.of(savedAuditLog), pageable, 1);
        when(auditLogRepository.findByAllCriteria(
                any(), any(), any(), any(), any(), any(), eq("email"), any(), any(), eq(pageable)))
                .thenReturn(page);
        when(auditLogDetailRepository.findByAuditLogIdOrderByIdAsc(auditLogId))
                .thenReturn(Collections.emptyList());

        // When
        Page<AuditLogDto> result = auditService.searchAuditLogs(request, pageable);

        // Then
        assertThat(result.getContent()).hasSize(1);
        verify(auditLogRepository).findByAllCriteria(
                any(), any(), any(), any(), any(), any(), eq("email"), any(), any(), eq(pageable));
        verify(auditLogRepository, never()).findByCriteria(
                any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    @DisplayName("Should truncate values exceeding maxValueLength and serialize Enum/Object/JsonProcessingException")
    void shouldTruncateLongValuesAndSerializeObjects() throws Exception {
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditLogRepository.save(any(AuditLog.class))).thenReturn(savedAuditLog);
        when(auditProperties.getMaxValueLength()).thenReturn(10);

        // Long string truncation + Enum serialization
        auditService.createAuditLog(
                ActionType.UPDATE, "UPDATE_NOTE", EntityType.USER, "user-123",
                "note", "123456789012345", ActionType.DELETE, AuditStatus.SUCCESS, null, "req-trunc");

        verify(auditLogDetailRepository).save(argThat(detail ->
                "1234567...".equals(detail.getOldValue())
                && "DELETE".equals(detail.getNewValue())
        ));

        // Complex object JSON serialization + JsonProcessingException fallback to toString()
        Map<String, String> okObj = Map.of("k", "v");
        Object badObj = new Object() {
            @Override
            public String toString() {
                return "fallback";
            }
        };
        when(objectMapper.writeValueAsString(okObj)).thenReturn("{\"k\":\"v\"}");
        when(objectMapper.writeValueAsString(badObj)).thenThrow(new JsonProcessingException("err") {});

        auditService.createAuditLog(
                ActionType.UPDATE, "UPDATE_OBJ", EntityType.USER, "user-123",
                "payload", okObj, badObj, AuditStatus.SUCCESS, null, "req-json");

        verify(auditLogDetailRepository).save(argThat(detail ->
                "{\"k\":\"v\"}".equals(detail.getOldValue())
                && "fallback".equals(detail.getNewValue())
        ));
    }

    @Test
    @DisplayName("Should enrich AuditLog with SecurityContext UserDetails and HTTP request headers")
    void shouldEnrichAuditLogWithSecurityAndHttpContext() {
        try {
            UserDetails userDetails = User.withUsername("admin@worksphere.com")
                    .password("pw").authorities(Collections.emptyList()).build();
            SecurityContextHolder.getContext().setAuthentication(
                    new UsernamePasswordAuthenticationToken(userDetails, null, Collections.emptyList()));

            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/v1/users");
            req.addHeader("X-Forwarded-For", "203.0.113.5, 10.0.0.1");
            req.addHeader("User-Agent", "JUnit-Agent");
            RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(req));

            when(auditProperties.isEnabled()).thenReturn(true);
            when(auditLogRepository.save(any(AuditLog.class))).thenReturn(savedAuditLog);

            auditService.createAuditLog(ActionType.CREATE, "CREATE_USER", EntityType.USER, "u1", null, null);

            verify(auditLogRepository).save(argThat(log ->
                    "admin@worksphere.com".equals(log.getUsername())
                    && "203.0.113.5".equals(log.getIpAddress())
                    && "JUnit-Agent".equals(log.getUserAgent())
                    && log.getRequestMethod() == HttpMethod.POST
                    && log.getRequestId() != null && log.getRequestId().startsWith("REQ-")
            ));
        } finally {
            SecurityContextHolder.clearContext();
            RequestContextHolder.resetRequestAttributes();
        }
    }

    @Test
    @DisplayName("Should support legacy String overloads and parse action/entity/status with fallbacks")
    void shouldSupportLegacyStringOverloadsAndParsing() {
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditLogRepository.save(any(AuditLog.class))).thenReturn(savedAuditLog);
        when(auditProperties.getMaxValueLength()).thenReturn(1000);

        auditService.audit("REGISTER_ACCOUNT");
        auditService.auditEntity("EDIT_PROFILE", "EMPLOYEE", "e1", "old", "new");
        auditService.auditField("REMOVE_ROLE", "INVALID_ENTITY", "r1", "role", "A", "B", "req-leg");
        auditService.createAuditLog("VIEW_REPORT", "USER", "u1", null, null, "INVALID_STATUS", null);
        auditService.createAuditLogWithDetails("CUSTOM_OP", "USER", "u1", Collections.emptyList(), "req-det");

        verify(auditLogRepository, times(5)).save(any(AuditLog.class));
    }

    @Test
    @DisplayName("Should query logs by user, entity, failed status, and statistics")
    void shouldQueryLogsAndStatistics() {
        Pageable pageable = PageRequest.of(0, 10);
        AuditLogDetail detail = AuditLogDetail.builder()
                .id(1L).auditLogId(auditLogId).fieldName("email").oldValue("a").newValue("b").build();
        Page<AuditLog> page = new PageImpl<>(List.of(savedAuditLog), pageable, 1);

        when(auditLogRepository.findByUserIdOrderByTimestampDesc("u1", pageable)).thenReturn(page);
        when(auditLogRepository.findByEntityTypeAndEntityIdOrderByTimestampDesc(EntityType.USER, "u1", pageable)).thenReturn(page);
        when(auditLogRepository.findByStatusOrderByTimestampDesc(AuditStatus.FAILED, pageable)).thenReturn(page);
        when(auditLogDetailRepository.findByAuditLogIdOrderByIdAsc(auditLogId)).thenReturn(List.of(detail));

        Instant since = Instant.now().minusSeconds(3600);
        when(auditLogRepository.getAuditStatisticsByActionType(since))
                .thenReturn(Collections.singletonList(new Object[]{ActionType.CREATE, 12L}));
        when(auditLogRepository.getAuditStatisticsByActionCode(since))
                .thenReturn(Collections.singletonList(new Object[]{"CREATE_USER", 7L}));

        Page<AuditLogDto> byUser = auditService.getAuditLogsByUser("u1", pageable);
        Page<AuditLogDto> byEntity = auditService.getAuditLogsByEntity("USER", "u1", pageable);
        Page<AuditLogDto> failed = auditService.getFailedAuditLogs(pageable);
        List<AuditStatisticDto> byType = auditService.getAuditStatisticsByActionType(since);
        List<AuditStatisticDto> byCode = auditService.getAuditStatistics(since);

        assertThat(byUser.getContent().get(0).getFieldName()).isEqualTo("email");
        assertThat(byEntity.getContent()).hasSize(1);
        assertThat(failed.getContent()).hasSize(1);
        assertThat(byType).hasSize(1);
        assertThat(byType.get(0).getCount()).isEqualTo(12L);
        assertThat(byCode).hasSize(1);
        assertThat(byCode.get(0).getCount()).isEqualTo(7L);
    }
}
