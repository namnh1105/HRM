package com.hainam.worksphere.securitytest;

import com.hainam.worksphere.shared.persistence.encryption.AesGcmStringEncryptor;
import com.hainam.worksphere.auth.config.PasswordEncoderConfig;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DisplayName("A04 cryptographic implementation unit tests")
class A04CryptographicFailuresTest {

    private static final String AES_KEY = Base64.getEncoder().encodeToString(
            "0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));

    @Test
    @DisplayName("AES-GCM uses a fresh IV and round-trips plaintext")
    void aesGcmUsesRandomIvAndRoundTrips() {
        AesGcmStringEncryptor encryptor = new AesGcmStringEncryptor(AES_KEY);

        String first = encryptor.encrypt("260001234567");
        String second = encryptor.encrypt("260001234567");

        assertThat(first).isNotEqualTo(second);
        assertThat(encryptor.decrypt(first)).isEqualTo("260001234567");
        assertThat(encryptor.decrypt(second)).isEqualTo("260001234567");
    }

    @Test
    @DisplayName("AES-GCM rejects an invalid key size")
    void aesGcmRejectsInvalidKeySize() {
        String invalidKey = Base64.getEncoder().encodeToString("too-short".getBytes(StandardCharsets.UTF_8));

        assertThatThrownBy(() -> new AesGcmStringEncryptor(invalidKey))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    @DisplayName("AES-GCM detects ciphertext tampering")
    void aesGcmDetectsTampering() {
        AesGcmStringEncryptor encryptor = new AesGcmStringEncryptor(AES_KEY);
        byte[] encrypted = Base64.getDecoder().decode(encryptor.encrypt("sensitive"));
        encrypted[encrypted.length - 1] ^= 1;
        String tampered = Base64.getEncoder().encodeToString(encrypted);

        assertThat(encryptor.decrypt(tampered)).isNull();
    }

    @Test
    @DisplayName("Production password encoder stores BCrypt hashes")
    void passwordsUseBCrypt() {
        PasswordEncoder encoder = new PasswordEncoderConfig().passwordEncoder();
        String hash = encoder.encode("A04-Test-Password-!@#");
        String secondHash = encoder.encode("A04-Test-Password-!@#");

        assertThat(encoder).isInstanceOf(BCryptPasswordEncoder.class);
        assertThat(hash).startsWith("$2");
        assertThat(hash).isNotEqualTo("A04-Test-Password-!@#");
        assertThat(secondHash).isNotEqualTo(hash);
        assertThat(encoder.matches("A04-Test-Password-!@#", hash)).isTrue();
        assertThat(encoder.matches("wrong-password", hash)).isFalse();
    }
}
