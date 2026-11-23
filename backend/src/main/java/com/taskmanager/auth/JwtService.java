package com.taskmanager.auth;

import com.taskmanager.config.JwtProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;

/**
 * Makes and reads the short-lived access token (the JWT).
 *
 * <p>A JWT is three base64 chunks: header.payload.signature. Anyone can READ the
 * payload (it is not encrypted), but the signature is computed with OUR secret, so
 * nobody can forge a token or change the user id inside it. That is why the secret
 * must stay secret.
 */
@Service
public class JwtService {

    private final JwtProperties props;
    private final io.jsonwebtoken.JwtParser parser;

    public JwtService(JwtProperties props) {
        this.props = props;
        this.parser = Jwts.parser().verifyWith(key()).build();
    }

    /** Access token: subject = user id, expires in 15 minutes. */
    public String createAccessToken(Long userId) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(userId.toString())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(props.accessTokenTtl())))
                .signWith(key())
                .compact();
    }

    /** Returns the user id inside the token, or throws JwtException if invalid/expired. */
    public Long extractUserId(String token) {
        Claims claims = parser.parseSignedClaims(token).getPayload();
        return Long.valueOf(claims.getSubject());
    }

    private SecretKey key() {
        byte[] bytes = props.secret().getBytes(StandardCharsets.UTF_8);
        return Keys.hmacShaKeyFor(bytes); // needs >= 32 bytes for HS256
    }
}
