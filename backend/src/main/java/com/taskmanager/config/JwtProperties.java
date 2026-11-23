package com.taskmanager.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Reads app.jwt.* from application.properties (or env vars). */
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(String secret, Duration accessTokenTtl, Duration refreshTokenTtl) {
}
