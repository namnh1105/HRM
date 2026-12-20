package com.hainam.worksphere.auth.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

@Service
@Slf4j
public class TokenBlacklistService {

    private static final String BLACKLIST_PREFIX = "auth:blacklist:";

    private final RedisTemplate<String, Object> redisTemplate;
    private final Map<String, Instant> localBlacklist = new ConcurrentHashMap<>();

    public TokenBlacklistService(@Autowired(required = false) RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    public void blacklistToken(String token, long ttlMillis) {
        if (token == null || token.isBlank() || ttlMillis <= 0) {
            return;
        }
        Instant expiresAt = Instant.now().plusMillis(ttlMillis);
        localBlacklist.put(token, expiresAt);

        if (redisTemplate != null) {
            try {
                redisTemplate.opsForValue().set(BLACKLIST_PREFIX + token, "revoked", ttlMillis, TimeUnit.MILLISECONDS);
            } catch (Exception e) {
                log.warn("Could not store blacklisted token in Redis, using local fallback: {}", e.getMessage());
            }
        }
    }

    public boolean isBlacklisted(String token) {
        if (token == null || token.isBlank()) {
            return false;
        }

        Instant localExpiry = localBlacklist.get(token);
        if (localExpiry != null) {
            if (localExpiry.isAfter(Instant.now())) {
                return true;
            }
            localBlacklist.remove(token);
        }

        if (redisTemplate != null) {
            try {
                Boolean exists = redisTemplate.hasKey(BLACKLIST_PREFIX + token);
                if (Boolean.TRUE.equals(exists)) {
                    return true;
                }
            } catch (Exception e) {
                log.warn("Could not check blacklisted token in Redis: {}", e.getMessage());
            }
        }

        return false;
    }
}
