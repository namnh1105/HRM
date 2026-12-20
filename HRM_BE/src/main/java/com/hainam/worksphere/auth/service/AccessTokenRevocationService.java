package com.hainam.worksphere.auth.service;

import com.hainam.worksphere.auth.domain.RevokedAccessToken;
import com.hainam.worksphere.auth.repository.RevokedAccessTokenRepository;
import com.hainam.worksphere.auth.util.JwtUtil;
import com.hainam.worksphere.shared.exception.InvalidTokenException;
import io.jsonwebtoken.Claims;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Date;

@Service
@RequiredArgsConstructor
public class AccessTokenRevocationService {

    private final RevokedAccessTokenRepository revokedAccessTokenRepository;
    private final JwtUtil jwtUtil;

    @Transactional
    public void revoke(String token) {
        Claims claims = jwtUtil.extractClaimsForRevocation(token);
        String tokenId = jwtUtil.getTokenRevocationId(token);
        Date expiration = claims.getExpiration();
        String tokenType = claims.get("tokenType", String.class);
        if ("refresh".equals(tokenType) || claims.getSubject() == null || expiration == null) {
            throw InvalidTokenException.invalid();
        }

        Instant expiresAt = expiration.toInstant();
        if (expiresAt.isAfter(Instant.now()) && !revokedAccessTokenRepository.existsById(tokenId)) {
            revokedAccessTokenRepository.save(RevokedAccessToken.builder()
                    .tokenId(tokenId)
                    .expiresAt(expiresAt)
                    .build());
        }
    }

    @Transactional(readOnly = true)
    public boolean isRevoked(String token) {
        return revokedAccessTokenRepository.existsById(jwtUtil.getTokenRevocationId(token));
    }

    @Scheduled(fixedRate = 3600000)
    @Transactional
    public void removeExpiredRevocations() {
        revokedAccessTokenRepository.deleteByExpiresAtBefore(Instant.now());
    }
}
