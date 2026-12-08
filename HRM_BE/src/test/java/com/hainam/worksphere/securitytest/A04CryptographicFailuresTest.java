package com.hainam.worksphere.securitytest;

import com.hainam.worksphere.shared.persistence.encryption.AesGcmStringEncryptor;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DisplayName("A04 Cryptographic Failures")
class A04CryptographicFailuresTest {

    private static final String AES_KEY = Base64.getEncoder().encodeToString(
            "0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));

    @Test
    @DisplayName("A04.1 AES-GCM encrypts the same plaintext with a different IV")
    void aesGcmUsesRandomIvAndRoundTrips() {
        AesGcmStringEncryptor encryptor = new AesGcmStringEncryptor(AES_KEY);

        String first = encryptor.encrypt("260001234567");
        String second = encryptor.encrypt("260001234567");

        assertThat(first).isNotEqualTo(second);
        assertThat(encryptor.decrypt(first)).isEqualTo("260001234567");
        assertThat(encryptor.decrypt(second)).isEqualTo("260001234567");
    }

    @Test
    @DisplayName("A04.2 AES-GCM rejects an invalid key size")
    void aesGcmRejectsInvalidKeySize() {
        String invalidKey = Base64.getEncoder().encodeToString("too-short".getBytes(StandardCharsets.UTF_8));

        assertThatThrownBy(() -> new AesGcmStringEncryptor(invalidKey))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    @DisplayName("A04.3 AES-GCM tampering is not decrypted")
    void aesGcmDetectsTampering() {
        AesGcmStringEncryptor encryptor = new AesGcmStringEncryptor(AES_KEY);
        byte[] encrypted = Base64.getDecoder().decode(encryptor.encrypt("sensitive"));
        encrypted[encrypted.length - 1] ^= 1;
        String tampered = Base64.getEncoder().encodeToString(encrypted);

        assertThat(encryptor.decrypt(tampered)).isNull();
    }

    @Test
    @DisplayName("A04.4 Passwords are stored with BCrypt and mismatches fail")
    void passwordsUseBCrypt() {
        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
        String hash = encoder.encode("A02-Test-Password-!@#");
        String secondHash = encoder.encode("A02-Test-Password-!@#");

        assertThat(hash).startsWith("$2");
        assertThat(hash).isNotEqualTo("A02-Test-Password-!@#");
        assertThat(secondHash).isNotEqualTo(hash);
        assertThat(encoder.matches("A02-Test-Password-!@#", hash)).isTrue();
        assertThat(encoder.matches("wrong-password", hash)).isFalse();
    }
}
