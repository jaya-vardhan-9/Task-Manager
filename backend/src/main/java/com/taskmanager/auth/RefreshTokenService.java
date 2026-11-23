package com.taskmanager.auth;

import com.taskmanager.auth.token.RefreshToken;
import com.taskmanager.auth.token.RefreshTokenRepository;
import com.taskmanager.config.JwtProperties;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/**
 * Refresh tokens: long-lived, opaque (not JWTs), stored hashed, and ROTATING.
 *
 * <p>Rotation means every use of a refresh token returns a NEW one and marks the
 * old one used. If an old one shows up again, someone else is using a stolen copy
 * - so we revoke the whole family. The legitimate user's next refresh then fails
 * too, forcing a fresh login (their data is safe; the thief is locked out).
 *
 * <p>Hashing note: passwords use BCrypt (slow, salted, one-way). Refresh tokens are
 * random high-entropy UUIDs, so we hash them with SHA-256 instead - deterministic,
 * so we can look the row up by hash, and still one-way if the DB leaks.
 */
@Service
public class RefreshTokenService {

    private final RefreshTokenRepository repo;
    private final JwtProperties props;
    private final TransactionTemplate revocationTx;

    public RefreshTokenService(RefreshTokenRepository repo, JwtProperties props,
                               PlatformTransactionManager txManager) {
        this.repo = repo;
        this.props = props;
        // Revocation MUST survive even when the request then fails (we throw after
        // revoking). So it runs in its own REQUIRES_NEW transaction that commits
        // before the outer one rolls back.
        this.revocationTx = new TransactionTemplate(txManager);
        this.revocationTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Transactional
    public Rotated create(Long userId) {
        String raw = UUID.randomUUID().toString();
        String family = UUID.randomUUID().toString();
        RefreshToken t = new RefreshToken(userId, hash(raw), family,
                Instant.now().plus(props.refreshTokenTtl()));
        repo.save(t);
        return new Rotated(raw, t);
    }

    @Transactional
    public Rotated rotate(String raw) {
        RefreshToken t = repo.findByTokenHash(hash(raw))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "Invalid refresh token"));
        if (t.isRevoked() || t.isUsed() || t.getExpiresAt().isBefore(Instant.now())) {
            revokeFamily(t.getFamilyId());
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    t.isUsed() ? "Refresh token reused - family revoked" : "Refresh token expired or revoked");
        }
        t.setUsed(true);
        repo.save(t);

        String newRaw = UUID.randomUUID().toString();
        RefreshToken next = new RefreshToken(t.getUserId(), hash(newRaw), t.getFamilyId(),
                Instant.now().plus(props.refreshTokenTtl()));
        repo.save(next);
        return new Rotated(newRaw, next);
    }

    @Transactional
    public void revokeFamilyOf(String raw) {
        repo.findByTokenHash(hash(raw)).ifPresent(t -> revokeFamily(t.getFamilyId()));
    }

    /** Password change = possible compromise: kill every session of this user. */
    @Transactional
    public void revokeAllForUser(Long userId) {
        revocationTx.executeWithoutResult(status ->
                repo.findByUserId(userId).forEach(t -> {
                    t.setRevoked(true);
                    t.setUsed(true);
                    repo.save(t);
                }));
    }

    private void revokeFamily(String familyId) {
        revocationTx.executeWithoutResult(status ->
                repo.findByFamilyId(familyId).forEach(t -> {
                    t.setRevoked(true);
                    t.setUsed(true);
                    repo.save(t);
                }));
    }

    /** Deterministic one-way hash, so the raw token can be looked up by its hash. */
    private String hash(String raw) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }

    /** raw = what goes in the cookie; token = what is stored (hashed). */
    public record Rotated(String raw, RefreshToken token) {
    }
}
