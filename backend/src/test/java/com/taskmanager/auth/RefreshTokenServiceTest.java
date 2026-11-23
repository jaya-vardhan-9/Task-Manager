package com.taskmanager.auth;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.taskmanager.config.JwtProperties;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Proves rotation + the token-theft alarm (family revocation).
 *
 * <p>KEY LESSON: @DataJpaTest normally wraps the test in a transaction that rolls
 * back. That breaks REQUIRES_NEW logic (the revocation runs in a different
 * transaction and cannot see uncommitted rows). So the test runs with
 * propagation = NOT_SUPPORTED and lets the SERVICE's own transactions commit.
 */
@DataJpaTest
@Import({RefreshTokenService.class, RefreshTokenServiceTest.TestConfig.class})
class RefreshTokenServiceTest {

    private static final String SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef";

    @Autowired
    private RefreshTokenService svc;

    @TestConfiguration
    static class TestConfig {

        @Bean
        JwtProperties jwtProperties() {
            return new JwtProperties(SECRET, Duration.ofMinutes(15), Duration.ofDays(14));
        }
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void rotationWorksAndReuseRevokesWholeFamily() {
        // first token in a new family
        RefreshTokenService.Rotated first = svc.create(7L);

        // rotate: old token becomes used, successor issued in same family
        RefreshTokenService.Rotated second = svc.rotate(first.raw());

        // replaying the OLD token = theft -> 401
        assertThatThrownBy(() -> svc.rotate(first.raw()))
                .isInstanceOf(ResponseStatusException.class)
                .hasFieldOrPropertyWithValue("statusCode", HttpStatus.UNAUTHORIZED);

        // and the family is dead: even the fresh successor now fails
        assertThatThrownBy(() -> svc.rotate(second.raw()))
                .isInstanceOf(ResponseStatusException.class);
    }
}
