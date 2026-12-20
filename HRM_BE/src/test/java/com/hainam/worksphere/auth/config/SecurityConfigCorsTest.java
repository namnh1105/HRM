package com.hainam.worksphere.auth.config;

import com.hainam.worksphere.auth.security.*;
import com.hainam.worksphere.shared.config.SecurityProperties;
import com.hainam.worksphere.shared.ratelimit.RateLimitFilter;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.cors.CorsConfiguration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class SecurityConfigCorsTest {

    @Test
    void allowsOnlyExplicitOriginsWhenCredentialsAreEnabled() {
        SecurityConfig securityConfig = new SecurityConfig(
                mock(CustomUserDetailsService.class),
                mock(JwtAuthenticationFilter.class),
                mock(CustomAuthenticationEntryPoint.class),
                mock(CustomAccessDeniedHandler.class),
                mock(OAuth2AuthenticationSuccessHandler.class),
                mock(PasswordEncoder.class),
                mock(SecurityProperties.class),
                mock(RateLimitFilter.class));
        ReflectionTestUtils.setField(securityConfig, "allowedOrigins", "https://hr.example.com, http://localhost:3000");

        CorsConfiguration cors = securityConfig.corsConfigurationSource()
                .getCorsConfiguration(new MockHttpServletRequest("GET", "/api/v1/users"));

        assertThat(cors).isNotNull();
        assertThat(cors.getAllowedOrigins())
                .containsExactly("https://hr.example.com", "http://localhost:3000")
                .doesNotContain("*");
        assertThat(cors.getAllowCredentials()).isTrue();
        assertThat(cors.checkOrigin("https://evil.example")).isNull();
        assertThat(cors.checkOrigin("https://hr.example.com")).isEqualTo("https://hr.example.com");
    }
}
