package com.hainam.worksphere.shared.audit.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.shared.audit.config.AuditProperties;
import com.hainam.worksphere.shared.audit.domain.AuditLog;
import com.hainam.worksphere.shared.audit.repository.AuditLogRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.springframework.data.domain.PageRequest;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@DisplayName("AuditCleanupService Tests")
class AuditCleanupServiceTest extends BaseUnitTest {

    @Mock
    private AuditLogRepository auditLogRepository;

    @Mock
    private AuditProperties auditProperties;

    @InjectMocks
    private AuditCleanupService auditCleanupService;

    @Test
    @DisplayName("Should skip cleanup when auditing is disabled")
    void shouldSkipCleanupWhenAuditingDisabled() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(false);

        // When
        auditCleanupService.cleanupOldAuditLogs();

        // Then
        verifyNoInteractions(auditLogRepository);
    }

    @Test
    @DisplayName("Should exit immediately without deleting when no old audit logs exist")
    void shouldNotDeleteWhenNoOldAuditLogsFound() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditProperties.getRetentionDays()).thenReturn(90);
        when(auditLogRepository.count()).thenReturn(10L);
        when(auditLogRepository.findTop1000ByTimestampBeforeOrderByTimestampAsc(
                any(Instant.class), eq(PageRequest.of(0, 1000))))
                .thenReturn(Collections.emptyList());

        // When
        auditCleanupService.cleanupOldAuditLogs();

        // Then
        verify(auditLogRepository, never()).deleteAll(anyList());
        verify(auditLogRepository, times(2)).count();
    }

    @Test
    @DisplayName("Should delete single batch of old audit logs and stop when batch size < 1000")
    void shouldDeleteSingleBatchOfOldAuditLogs() {
        // Given
        AuditLog oldLog1 = AuditLog.builder().id(UUID.randomUUID()).build();
        AuditLog oldLog2 = AuditLog.builder().id(UUID.randomUUID()).build();
        List<AuditLog> oldLogs = List.of(oldLog1, oldLog2);

        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditProperties.getRetentionDays()).thenReturn(30);
        when(auditLogRepository.count()).thenReturn(5L, 3L);
        when(auditLogRepository.findTop1000ByTimestampBeforeOrderByTimestampAsc(
                any(Instant.class), eq(PageRequest.of(0, 1000))))
                .thenReturn(oldLogs);

        // When
        auditCleanupService.cleanupOldAuditLogs();

        // Then
        verify(auditLogRepository, times(1)).deleteAll(oldLogs);
        verify(auditLogRepository, times(1)).findTop1000ByTimestampBeforeOrderByTimestampAsc(
                any(Instant.class), eq(PageRequest.of(0, 1000)));
    }

    @Test
    @DisplayName("Should handle repository exception gracefully during cleanup")
    void shouldHandleExceptionGracefullyDuringCleanup() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditProperties.getRetentionDays()).thenReturn(30);
        when(auditLogRepository.count()).thenThrow(new RuntimeException("DB error"));

        // When & Then
        assertThatCode(() -> auditCleanupService.cleanupOldAuditLogs())
                .doesNotThrowAnyException();
    }

    @Test
    @DisplayName("Should skip logging statistics when auditing is disabled")
    void shouldSkipLoggingStatisticsWhenDisabled() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(false);

        // When
        auditCleanupService.logAuditStatistics();

        // Then
        verifyNoInteractions(auditLogRepository);
    }

    @Test
    @DisplayName("Should collect audit statistics successfully when enabled")
    void shouldLogAuditStatisticsWhenEnabled() {
        // Given
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditLogRepository.count()).thenReturn(50L);
        when(auditLogRepository.countByUserIdAndTimestampAfter(eq(null), any(Instant.class)))
                .thenReturn(null);

        // When & Then
        assertThatCode(() -> auditCleanupService.logAuditStatistics())
                .doesNotThrowAnyException();

        verify(auditLogRepository).count();
        verify(auditLogRepository).countByUserIdAndTimestampAfter(eq(null), any(Instant.class));
    }

    @Test
    @DisplayName("Should delete multiple batches when first batch equals 1000 and stop on smaller batch")
    void shouldDeleteMultipleBatchesWhenFirstBatchIsFull() {
        List<AuditLog> fullBatch = IntStream.range(0, 1000)
                .mapToObj(i -> AuditLog.builder().id(UUID.randomUUID()).build())
                .toList();
        List<AuditLog> finalBatch = List.of(AuditLog.builder().id(UUID.randomUUID()).build());

        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditProperties.getRetentionDays()).thenReturn(30);
        when(auditLogRepository.count()).thenReturn(1500L, 499L);
        when(auditLogRepository.findTop1000ByTimestampBeforeOrderByTimestampAsc(
                any(Instant.class), eq(PageRequest.of(0, 1000))))
                .thenReturn(fullBatch)
                .thenReturn(finalBatch);

        auditCleanupService.cleanupOldAuditLogs();

        verify(auditLogRepository, times(2)).deleteAll(anyList());
        verify(auditLogRepository, times(2)).findTop1000ByTimestampBeforeOrderByTimestampAsc(
                any(Instant.class), eq(PageRequest.of(0, 1000)));
    }

    @Test
    @DisplayName("Should handle exception gracefully during logAuditStatistics")
    void shouldHandleExceptionGracefullyDuringLogStatistics() {
        when(auditProperties.isEnabled()).thenReturn(true);
        when(auditLogRepository.count()).thenThrow(new RuntimeException("Stats DB error"));

        assertThatCode(() -> auditCleanupService.logAuditStatistics())
                .doesNotThrowAnyException();
    }
}
