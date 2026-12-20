package com.hainam.worksphere.auth.config;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtPropertiesTest {

    @Test
    void acceptsBase64KeyWithAtLeast256Bits() {
        JwtProperties properties = new JwtProperties();
        properties.setSecret("MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MDE=");

        assertThatCode(properties::validateSecret).doesNotThrowAnyException();
    }

    @Test
    void rejectsShortKey() {
        JwtProperties properties = new JwtProperties();
        properties.setSecret("c2hvcnQ=");

        assertThatThrownBy(properties::validateSecret)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("at least 256 bits");
    }

    @Test
    void rejectsMalformedBase64Key() {
        JwtProperties properties = new JwtProperties();
        properties.setSecret("not a base64 key");

        assertThatThrownBy(properties::validateSecret)
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Base64-encoded key");
    }
}
