package com.hainam.worksphere.auth.service;

import com.hainam.worksphere.BaseUnitTest;
import com.hainam.worksphere.TestFixtures;
import com.hainam.worksphere.auth.domain.RefreshToken;
import com.hainam.worksphere.auth.repository.RefreshTokenRepository;
import com.hainam.worksphere.auth.util.JwtUtil;
import com.hainam.worksphere.shared.exception.RefreshTokenException;
import com.hainam.worksphere.user.domain.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@DisplayName("RefreshTokenService Tests")
class RefreshTokenServiceTest extends BaseUnitTest {

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private JwtUtil jwtUtil;

    @InjectMocks
    private RefreshTokenService refreshTokenService;

    private User testUser;
    private RefreshToken testRefreshToken;

    @BeforeEach
    void setUp() {
        testUser = TestFixtures.createTestUser();
        testRefreshToken = TestFixtures.createTestRefreshToken();
        testRefreshToken.setUser(testUser);
    }

    @Test
    @DisplayName("Should create refresh token successfully")
    void shouldCreateRefreshTokenSuccessfully() {
        // Given
        long refreshTokenExpiration = 604800000L; // 7 days in milliseconds
        when(jwtUtil.getRefreshTokenExpiration()).thenReturn(refreshTokenExpiration);
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(invocation -> invocation.getArgument(0));

        // When
        String result = refreshTokenService.createRefreshToken(testUser);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> assertThat(result).isNotEqualTo(testRefreshToken.getTokenHash()),
            () -> assertThat(testRefreshToken.getTokenHash()).isNotNull(),
            () -> verify(refreshTokenRepository).revokeAllTokensByUser(testUser),
            () -> verify(refreshTokenRepository).save(argThat(token ->
                    token.getUser().equals(testUser)
                            && token.getTokenHash().equals(sha256(result))
                            && !token.getTokenHash().equals(result)))
        );
    }

    @Test
    @DisplayName("Should find refresh token by token successfully")
    void shouldFindRefreshTokenByTokenSuccessfully() {
        // Given
        String tokenValue = "test-refresh-token";
        when(refreshTokenRepository.findByTokenHashAndIsRevokedFalse(sha256(tokenValue)))
                .thenReturn(Optional.of(testRefreshToken));

        // When
        Optional<RefreshToken> result = refreshTokenService.findByToken(tokenValue);

        // Then
        assertAll(
            () -> assertThat(result).isPresent(),
            () -> assertThat(result.get()).isEqualTo(testRefreshToken),
            () -> verify(refreshTokenRepository).findByTokenHashAndIsRevokedFalse(sha256(tokenValue))
        );
    }

    @Test
    @DisplayName("Should return empty when refresh token not found")
    void shouldReturnEmptyWhenRefreshTokenNotFound() {
        // Given
        String nonExistentToken = "non-existent-token";
        when(refreshTokenRepository.findByTokenHashAndIsRevokedFalse(sha256(nonExistentToken)))
                .thenReturn(Optional.empty());

        // When
        Optional<RefreshToken> result = refreshTokenService.findByToken(nonExistentToken);

        // Then
        assertAll(
            () -> assertThat(result).isEmpty(),
            () -> verify(refreshTokenRepository).findByTokenHashAndIsRevokedFalse(sha256(nonExistentToken))
        );
    }

    @Test
    @DisplayName("Should verify refresh token successfully for valid token")
    void shouldVerifyRefreshTokenSuccessfullyForValidToken() {
        // Given
        testRefreshToken.setExpiresAt(Instant.now().plus(7, ChronoUnit.DAYS));
        testRefreshToken.setIsRevoked(false);

        // When
        RefreshToken result = refreshTokenService.verifyExpiration(testRefreshToken);

        // Then
        assertThat(result).isEqualTo(testRefreshToken);
    }

    @Test
    @DisplayName("Should throw RefreshTokenException for expired token")
    void shouldThrowRefreshTokenExceptionForExpiredToken() {
        // Given
        RefreshToken expiredToken = RefreshToken.builder()
                .id(UUID.randomUUID())
                .tokenHash("expired-token")
                .user(testUser)
                .expiresAt(Instant.now().minus(1, ChronoUnit.HOURS))
                .isRevoked(false)
                .createdAt(Instant.now().minus(8, ChronoUnit.DAYS))
                .build();

        // When & Then
        assertThatThrownBy(() -> refreshTokenService.verifyExpiration(expiredToken))
                .isInstanceOf(RefreshTokenException.class)
                .hasMessageContaining("expired");

        verify(refreshTokenRepository).delete(expiredToken);
    }

    @Test
    @DisplayName("Should throw RefreshTokenException for revoked token")
    void shouldThrowRefreshTokenExceptionForRevokedToken() {
        // Given
        RefreshToken revokedToken = RefreshToken.builder()
                .id(UUID.randomUUID())
                .tokenHash("revoked-token")
                .user(testUser)
                .expiresAt(Instant.now().plus(7, ChronoUnit.DAYS))
                .isRevoked(true)
                .createdAt(Instant.now())
                .build();

        // When & Then
        assertThatThrownBy(() -> refreshTokenService.verifyExpiration(revokedToken))
                .isInstanceOf(RefreshTokenException.class)
                .hasMessageContaining("revoked");

        verify(refreshTokenRepository).delete(revokedToken);
    }

    @Test
    @DisplayName("Should revoke all tokens by user successfully")
    void shouldRevokeAllTokensByUserSuccessfully() {
        // When
        refreshTokenService.revokeByUser(testUser);

        // Then
        verify(refreshTokenRepository).revokeAllTokensByUser(testUser);
    }

    @Test
    @DisplayName("Should revoke specific token successfully")
    void shouldRevokeSpecificTokenSuccessfully() {
        // Given
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(invocation -> invocation.getArgument(0));

        // When
        refreshTokenService.revokeToken(testRefreshToken);

        // Then
        assertAll(
            () -> assertThat(testRefreshToken.getIsRevoked()).isTrue(),
            () -> verify(refreshTokenRepository).save(testRefreshToken)
        );
    }

    @Test
    @DisplayName("Should remove expired tokens successfully")
    void shouldRemoveExpiredTokensSuccessfully() {
        // When
        refreshTokenService.removeExpiredTokens();

        // Then
        verify(refreshTokenRepository).deleteExpiredAndRevokedTokens(any(Instant.class));
    }

    @Test
    @DisplayName("Should handle token creation when user has existing tokens")
    void shouldHandleTokenCreationWhenUserHasExistingTokens() {
        // Given
        long refreshTokenExpiration = 604800000L;
        when(jwtUtil.getRefreshTokenExpiration()).thenReturn(refreshTokenExpiration);
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(invocation -> invocation.getArgument(0));

        // When
        String result = refreshTokenService.createRefreshToken(testUser);

        // Then
        assertAll(
            () -> assertThat(result).isNotNull(),
            () -> verify(refreshTokenRepository).revokeAllTokensByUser(testUser), // Should revoke existing tokens first
            () -> verify(refreshTokenRepository).save(any(RefreshToken.class))
        );
    }

    @Test
    @DisplayName("Should set correct expiration time for new tokens")
    void shouldSetCorrectExpirationTimeForNewTokens() {
        // Given
        long refreshTokenExpiration = 604800000L; // 7 days
        when(jwtUtil.getRefreshTokenExpiration()).thenReturn(refreshTokenExpiration);
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(invocation -> {
            RefreshToken token = invocation.getArgument(0);
            // Verify expiration is set correctly (approximately)
            Instant expectedExpiration = Instant.now().plusSeconds(refreshTokenExpiration / 1000);
            assertThat(token.getExpiresAt()).isAfterOrEqualTo(expectedExpiration.minusSeconds(1));
            assertThat(token.getExpiresAt()).isBeforeOrEqualTo(expectedExpiration.plusSeconds(1));
            return token;
        });

        // When
        refreshTokenService.createRefreshToken(testUser);

        // Then
        verify(refreshTokenRepository).save(any(RefreshToken.class));
    }

    @Test
    @DisplayName("Should generate unique token strings")
    void shouldGenerateUniqueTokenStrings() {
        // Given
        long refreshTokenExpiration = 604800000L;
        when(jwtUtil.getRefreshTokenExpiration()).thenReturn(refreshTokenExpiration);

        RefreshToken token1 = RefreshToken.builder()
                .tokenHash("token-hash-1")
                .user(testUser)
                .expiresAt(Instant.now().plus(7, ChronoUnit.DAYS))
                .isRevoked(false)
                .build();

        RefreshToken token2 = RefreshToken.builder()
                .tokenHash("token-hash-2")
                .user(testUser)
                .expiresAt(Instant.now().plus(7, ChronoUnit.DAYS))
                .isRevoked(false)
                .build();

        when(refreshTokenRepository.save(any(RefreshToken.class)))
                .thenReturn(token1)
                .thenReturn(token2);

        // When
        String result1 = refreshTokenService.createRefreshToken(testUser);
        String result2 = refreshTokenService.createRefreshToken(testUser);

        // Then
        assertThat(result1).isNotEqualTo(result2);
    }

    @Test
    @DisplayName("Should rotate refresh tokens once and persist only the replacement hash")
    void shouldRotateRefreshTokenOnce() {
        testRefreshToken.setId(UUID.randomUUID());
        testRefreshToken.setIsRevoked(false);
        testRefreshToken.setExpiresAt(Instant.now().plus(7, ChronoUnit.DAYS));
        when(jwtUtil.getRefreshTokenExpiration()).thenReturn(604800000L);
        when(refreshTokenRepository.revokeIfActive(eq(testRefreshToken.getId()), any(Instant.class))).thenReturn(1);
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(invocation -> invocation.getArgument(0));

        String replacement = refreshTokenService.rotateToken(testRefreshToken);

        assertAll(
                () -> assertThat(replacement).isNotEqualTo(testRefreshToken.getTokenHash()),
                () -> assertThat(testRefreshToken.getIsRevoked()).isTrue(),
                () -> verify(refreshTokenRepository).revokeIfActive(eq(testRefreshToken.getId()), any(Instant.class)),
                () -> verify(refreshTokenRepository).save(argThat(token ->
                        token.getTokenHash().equals(sha256(replacement))
                                && !token.getTokenHash().equals(replacement)))
        );
    }

    @Test
    @DisplayName("Should reject a refresh token that has already been consumed")
    void shouldRejectAlreadyUsedRefreshToken() {
        testRefreshToken.setId(UUID.randomUUID());
        when(refreshTokenRepository.revokeIfActive(eq(testRefreshToken.getId()), any(Instant.class))).thenReturn(0);

        assertThatThrownBy(() -> refreshTokenService.rotateToken(testRefreshToken))
                .isInstanceOf(RefreshTokenException.class)
                .hasMessageContaining("revoked");

        verify(refreshTokenRepository, never()).save(any(RefreshToken.class));
    }

    private static String sha256(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (Exception exception) {
            throw new AssertionError(exception);
        }
    }
}
