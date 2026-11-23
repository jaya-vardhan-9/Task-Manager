package com.taskmanager.auth;

import com.taskmanager.auth.dto.ChangePasswordRequest;
import com.taskmanager.auth.dto.LoginRequest;
import com.taskmanager.auth.dto.RegisterRequest;
import com.taskmanager.auth.dto.UserView;
import com.taskmanager.config.JwtProperties;
import com.taskmanager.user.User;
import com.taskmanager.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final RefreshTokenService refresh;
    private final LoginAttemptGuard guard;
    private final JwtProperties props;

    public AuthService(UserRepository users, PasswordEncoder encoder, JwtService jwt,
                       RefreshTokenService refresh, LoginAttemptGuard guard, JwtProperties props) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
        this.refresh = refresh;
        this.guard = guard;
        this.props = props;
    }

    @Transactional
    public UserView register(RegisterRequest req) {
        if (users.existsByEmailIgnoreCase(req.email())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }
        User user = new User();
        user.setEmail(req.email());
        user.setPassword(encoder.encode(req.password())); // BCrypt hash, never plaintext
        user.setDisplayName(req.displayName());
        users.save(user);
        return UserView.of(user);
    }

    // NOT readOnly: login writes the refresh-token row. H2 ignores the read-only
    // flag so tests pass either way, but PostgreSQL rejects the INSERT with
    // "cannot execute INSERT in a read-only transaction" (500 on /api/auth/login).
    @Transactional
    public LoginResult login(LoginRequest req) {
        guard.check(req.email());
        User user = users.findByEmailIgnoreCase(req.email()).orElse(null);
        if (user == null || !encoder.matches(req.password(), user.getPassword())) {
            guard.registerFailure(req.email());
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        guard.reset(req.email());

        RefreshTokenService.Rotated rotated = refresh.create(user.getId());
        return new LoginResult(
                jwt.createAccessToken(user.getId()),
                rotated.raw(),
                props.accessTokenTtl().getSeconds());
    }

    @Transactional
    public RefreshResult refresh(String rawRefreshToken) {
        RefreshTokenService.Rotated rotated = refresh.rotate(rawRefreshToken);
        User user = users.findById(rotated.token().getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "User no longer exists"));
        return new RefreshResult(
                jwt.createAccessToken(user.getId()),
                rotated.raw(),
                props.accessTokenTtl().getSeconds());
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        refresh.revokeFamilyOf(rawRefreshToken);
    }

    @Transactional
    public void changePassword(User user, ChangePasswordRequest req) {
        if (!encoder.matches(req.currentPassword(), user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Current password is incorrect");
        }
        user.setPassword(encoder.encode(req.newPassword()));
        users.save(user);
        refresh.revokeAllForUser(user.getId());
    }

    public record LoginResult(String accessToken, String refreshToken, long expiresInSeconds) {
    }

    public record RefreshResult(String accessToken, String refreshToken, long expiresInSeconds) {
    }
}
