package com.taskmanager.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.taskmanager.config.JwtProperties;
import io.jsonwebtoken.JwtException;
import java.time.Duration;
import org.junit.jupiter.api.Test;

/** Pure unit test - no Spring context, no DB. */
class JwtServiceTest {

    private static final String SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef";

    private final JwtService jwt =
            new JwtService(new JwtProperties(SECRET, Duration.ofMinutes(15), Duration.ofDays(14)));

    @Test
    void roundTripsUserId() {
        String token = jwt.createAccessToken(42L);
        assertThat(jwt.extractUserId(token)).isEqualTo(42L);
    }

    @Test
    void rejectsTamperedToken() {
        String token = jwt.createAccessToken(1L);
        // flip the first character of the signature section
        int lastDot = token.lastIndexOf('.');
        char c = token.charAt(lastDot + 1);
        String tampered = token.substring(0, lastDot + 1) + (c == 'A' ? 'B' : 'A')
                + token.substring(lastDot + 2);
        assertThatThrownBy(() -> jwt.extractUserId(tampered))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void rejectsExpiredToken() throws Exception {
        JwtService shortLived = new JwtService(
                new JwtProperties(SECRET, Duration.ofMillis(1), Duration.ofDays(14)));
        String token = shortLived.createAccessToken(1L);
        Thread.sleep(20);
        assertThatThrownBy(() -> shortLived.extractUserId(token))
                .isInstanceOf(JwtException.class);
    }
}
