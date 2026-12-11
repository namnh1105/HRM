package com.hainam.worksphere.shared.cache;

import com.hainam.worksphere.BaseUnitTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.springframework.cache.Cache;
import org.springframework.cache.support.SimpleValueWrapper;
import org.springframework.data.redis.RedisConnectionFailureException;

import java.util.concurrent.Callable;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.mockito.Mockito.*;

@DisplayName("FallbackCache Unit Tests")
class FallbackCacheTest extends BaseUnitTest {

    @Mock
    private Cache delegateRedisCache;

    private FallbackCache fallbackCache;

    @BeforeEach
    void setUp() {
        fallbackCache = new FallbackCache(delegateRedisCache, "users");
    }

    @Test
    @DisplayName("Should delegate all cache operations when Redis is healthy")
    void shouldDelegateAllOperationsWhenRedisHealthy() {
        Cache.ValueWrapper wrapper = new SimpleValueWrapper("val");
        when(delegateRedisCache.getNativeCache()).thenReturn("native");
        when(delegateRedisCache.get("k1")).thenReturn(wrapper);
        when(delegateRedisCache.get("k1", String.class)).thenReturn("val");
        when(delegateRedisCache.get(eq("k1"), any(Callable.class))).thenReturn("loaded");
        when(delegateRedisCache.putIfAbsent("k1", "val")).thenReturn(wrapper);
        when(delegateRedisCache.evictIfPresent("k1")).thenReturn(true);

        fallbackCache.put("k1", "val");
        fallbackCache.evict("k1");
        fallbackCache.clear();

        assertAll(
            () -> assertThat(fallbackCache.getName()).isEqualTo("users"),
            () -> assertThat(fallbackCache.getNativeCache()).isEqualTo("native"),
            () -> assertThat(fallbackCache.get("k1")).isSameAs(wrapper),
            () -> assertThat(fallbackCache.get("k1", String.class)).isEqualTo("val"),
            () -> assertThat(fallbackCache.get("k1", () -> "direct")).isEqualTo("loaded"),
            () -> assertThat(fallbackCache.putIfAbsent("k1", "val")).isSameAs(wrapper),
            () -> assertThat(fallbackCache.evictIfPresent("k1")).isTrue(),
            () -> verify(delegateRedisCache).put("k1", "val"),
            () -> verify(delegateRedisCache).evict("k1"),
            () -> verify(delegateRedisCache).clear()
        );
    }

    @Test
    @DisplayName("Should mark Redis unavailable on RedisConnectionFailureException and short-circuit subsequent calls")
    void shouldShortCircuitAfterRedisConnectionFailure() {
        when(delegateRedisCache.get("k1")).thenThrow(new RedisConnectionFailureException("Connection refused"));

        // First call triggers failure and marks redisAvailable = false
        assertThat(fallbackCache.get("k1")).isNull();

        // Subsequent calls must short-circuit without hitting delegateRedisCache
        assertAll(
            () -> assertThat(fallbackCache.get("k1")).isNull(),
            () -> assertThat(fallbackCache.get("k1", String.class)).isNull(),
            () -> assertThat(fallbackCache.get("k1", () -> "from-loader")).isEqualTo("from-loader"),
            () -> assertThat(fallbackCache.putIfAbsent("k1", "v")).isNull(),
            () -> assertThat(fallbackCache.evictIfPresent("k1")).isFalse()
        );
        fallbackCache.put("k1", "v");
        fallbackCache.evict("k1");
        fallbackCache.clear();

        verify(delegateRedisCache, times(1)).get("k1");
        verifyNoMoreInteractions(delegateRedisCache);
    }

    @Test
    @DisplayName("Should invoke valueLoader on Redis failure and wrap loader error in ValueRetrievalException")
    void shouldInvokeValueLoaderAndWrapErrors() {
        when(delegateRedisCache.get(eq("k1"), any(Callable.class)))
                .thenThrow(new RedisConnectionFailureException("Down"));

        String loaded = fallbackCache.get("k1", () -> "direct-value");
        assertThat(loaded).isEqualTo("direct-value");

        Callable<String> failingLoader = () -> {
            throw new IllegalStateException("DB failed");
        };
        assertThatThrownBy(() -> fallbackCache.get("k2", failingLoader))
                .isInstanceOf(Cache.ValueRetrievalException.class);
    }

    @Test
    @DisplayName("Should handle generic exceptions without flipping redisAvailable flag")
    void shouldHandleGenericExceptionsGracefully() {
        when(delegateRedisCache.get("k1")).thenThrow(new RuntimeException("Serialization error"));
        when(delegateRedisCache.get("k1", String.class)).thenThrow(new RuntimeException("Type error"));
        when(delegateRedisCache.get(eq("k1"), any(Callable.class))).thenThrow(new RuntimeException("Loader error"));
        doThrow(new RuntimeException("Put error")).when(delegateRedisCache).put("k1", "v");
        when(delegateRedisCache.putIfAbsent("k1", "v")).thenThrow(new RuntimeException("PutIfAbsent error"));
        doThrow(new RuntimeException("Evict error")).when(delegateRedisCache).evict("k1");
        when(delegateRedisCache.evictIfPresent("k1")).thenThrow(new RuntimeException("EvictIfPresent error"));
        doThrow(new RuntimeException("Clear error")).when(delegateRedisCache).clear();

        assertAll(
            () -> assertThat(fallbackCache.get("k1")).isNull(),
            () -> assertThat(fallbackCache.get("k1", String.class)).isNull(),
            () -> assertThat(fallbackCache.get("k1", () -> "fallback-val")).isEqualTo("fallback-val"),
            () -> assertThat(fallbackCache.putIfAbsent("k1", "v")).isNull(),
            () -> assertThat(fallbackCache.evictIfPresent("k1")).isFalse()
        );
        fallbackCache.put("k1", "v");
        fallbackCache.evict("k1");
        fallbackCache.clear();

        // Still invokes delegate on every call (redisAvailable remained true)
        verify(delegateRedisCache).clear();
    }

    @Test
    @DisplayName("Should handle RedisConnectionFailureException across put, putIfAbsent, evict, evictIfPresent, clear, get(Class)")
    void shouldHandleConnectionFailureAcrossAllMethods() {
        FallbackCache c1 = new FallbackCache(delegateRedisCache, "c1");
        when(delegateRedisCache.get("k", String.class)).thenThrow(new RedisConnectionFailureException("down"));
        assertThat(c1.get("k", String.class)).isNull();

        FallbackCache c2 = new FallbackCache(delegateRedisCache, "c2");
        doThrow(new RedisConnectionFailureException("down")).when(delegateRedisCache).put("k", "v");
        c2.put("k", "v");

        FallbackCache c3 = new FallbackCache(delegateRedisCache, "c3");
        when(delegateRedisCache.putIfAbsent("k", "v")).thenThrow(new RedisConnectionFailureException("down"));
        assertThat(c3.putIfAbsent("k", "v")).isNull();

        FallbackCache c4 = new FallbackCache(delegateRedisCache, "c4");
        doThrow(new RedisConnectionFailureException("down")).when(delegateRedisCache).evict("k");
        c4.evict("k");

        FallbackCache c5 = new FallbackCache(delegateRedisCache, "c5");
        when(delegateRedisCache.evictIfPresent("k")).thenThrow(new RedisConnectionFailureException("down"));
        assertThat(c5.evictIfPresent("k")).isFalse();

        FallbackCache c6 = new FallbackCache(delegateRedisCache, "c6");
        doThrow(new RedisConnectionFailureException("down")).when(delegateRedisCache).clear();
        c6.clear();
    }
}
