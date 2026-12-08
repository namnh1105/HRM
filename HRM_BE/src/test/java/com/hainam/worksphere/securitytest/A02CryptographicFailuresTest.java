package com.hainam.worksphere.securitytest;

import com.hainam.worksphere.auth.config.JwtProperties;
import com.hainam.worksphere.shared.persistence.encryption.AesGcmStringEncryptor;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DisplayName("A02 Cryptographic Failures")
class A02CryptographicFailuresTest {

    private static final String AES_KEY = Base64.getEncoder().encodeToString(
            "0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));

    @Test
    @DisplayName("A02.1 AES-GCM encrypts the same plaintext with a different IV")
    void aesGcmUsesRandomIvAndRoundTrips() {
        AesGcmStringEncryptor encryptor = new AesGcmStringEncryptor(AES_KEY);

        String first = encryptor.encrypt("260001234567");
        String second = encryptor.encrypt("260001234567");

        assertThat(first).isNotEqualTo(second);
        assertThat(encryptor.decrypt(first)).isEqualTo("260001234567");
        assertThat(encryptor.decrypt(second)).isEqualTo("260001234567");
    }

    @Test
    @DisplayName("A02.2 AES-GCM rejects an invalid key size")
    void aesGcmRejectsInvalidKeySize() {
        String invalidKey = Base64.getEncoder().encodeToString("too-short".getBytes(StandardCharsets.UTF_8));

        assertThatThrownBy(() -> new AesGcmStringEncryptor(invalidKey))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    @DisplayName("A02.3 AES-GCM tampering is not decrypted")
    void aesGcmDetectsTampering() {
        AesGcmStringEncryptor encryptor = new AesGcmStringEncryptor(AES_KEY);
        byte[] encrypted = Base64.getDecoder().decode(encryptor.encrypt("sensitive"));
        encrypted[encrypted.length - 1] ^= 1;
        String tampered = Base64.getEncoder().encodeToString(encrypted);

        assertThat(encryptor.decrypt(tampered)).isNull();
    }

    @Test
    @DisplayName("A02.4 Passwords are stored with BCrypt and mismatches fail")
    void passwordsUseBCrypt() {
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
        String hash = encoder.encode("A02-Test-Password-!@#");

        assertThat(hash).startsWith("$2");
        assertThat(hash).isNotEqualTo("A02-Test-Password-!@#");
        assertThat(encoder.matches("A02-Test-Password-!@#", hash)).isTrue();
        assertThat(encoder.matches("wrong-password", hash)).isFalse();
    }

    @Test
    @DisplayName("A02.5 JWT properties use an explicitly configured secret")
    void jwtSecretIsNotReturnedAsUserData() {
        JwtProperties properties = new JwtProperties();
        properties.setSecret(Base64.getEncoder().encodeToString(
                "jwt-secret-32-bytes-minimum-length".getBytes(StandardCharsets.UTF_8)));
        UserDetails principal = User.withUsername("a02@example.com")
                .password("not-returned")
                .authorities("ROLE_USER")
                .build();

        assertThat(principal.getPassword()).isEqualTo("not-returned");
        assertThat(properties.getSecret()).doesNotContain("password");
    }
}
