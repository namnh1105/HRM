package com.hainam.worksphere.auth.config;

import lombok.Data;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import jakarta.annotation.PostConstruct;
@Component
@Data
public class JwtProperties {
    @Value("${JWT_SECRET}")
    private String secret;

    @Value("${JWT_ACCESS_TOKEN_EXPIRATION:900000}")
    private long accessTokenExpiration;

    @Value("${JWT_REFRESH_TOKEN_EXPIRATION:604800000}")
    private long refreshTokenExpiration;

    @PostConstruct
    public void validateSecret() {
        final byte[] keyBytes;
        try {
            keyBytes = java.util.Base64.getDecoder().decode(secret);
        } catch (IllegalArgumentException exception) {
            throw new IllegalStateException("JWT_SECRET must be a Base64-encoded key of at least 256 bits", exception);
        }
        if (keyBytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be a Base64-encoded key of at least 256 bits");
        }
    }
}
