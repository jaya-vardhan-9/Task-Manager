package com.taskmanager.auth;

import com.taskmanager.auth.dto.AuthResponse;
import com.taskmanager.auth.dto.ChangePasswordRequest;
import com.taskmanager.auth.dto.LoginRequest;
import com.taskmanager.auth.dto.RegisterRequest;
import com.taskmanager.auth.dto.UserView;
import com.taskmanager.shared.SecurityUtils;
import com.taskmanager.user.User;
import com.taskmanager.user.UserRepository;
import jakarta.validation.Valid;
import java.time.Duration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService auth;
    private final UserRepository users;
    private final boolean cookieSecure;

    public AuthController(AuthService auth, UserRepository users,
                          @org.springframework.beans.factory.annotation.Value(
                                  "${app.auth.refresh-cookie.secure:false}") boolean cookieSecure) {
        this.auth = auth;
        this.users = users;
        this.cookieSecure = cookieSecure;
    }

    @PostMapping("/register")
    public ResponseEntity<UserView> register(@Valid @RequestBody RegisterRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(auth.register(req));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req) {
        AuthService.LoginResult r = auth.login(req);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, refreshCookie(r.refreshToken(), false))
                .body(new AuthResponse(r.accessToken(), "Bearer", r.expiresInSeconds()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(
            @CookieValue(value = "refresh_token", required = false) String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Missing refresh token");
        }
        AuthService.RefreshResult r = auth.refresh(raw);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, refreshCookie(r.refreshToken(), false))
                .body(new AuthResponse(r.accessToken(), "Bearer", r.expiresInSeconds()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(value = "refresh_token", required = false) String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Missing refresh token");
        }
        auth.logout(raw);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, refreshCookie("", true))
                .build();
    }

    @PatchMapping("/change-password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest req) {
        User user = users.findById(SecurityUtils.currentUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        auth.changePassword(user, req);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public UserView me() {
        User user = users.findById(SecurityUtils.currentUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        return UserView.of(user);
    }

    private String refreshCookie(String raw, boolean clear) {
        ResponseCookie.ResponseCookieBuilder b = ResponseCookie.from("refresh_token", raw)
                .httpOnly(true)          // JS cannot read it (XSS protection)
                .path("/api/auth")       // shared by /refresh AND /logout - the tightest
                                       // common prefix, so both endpoints receive it
                .sameSite("Lax");         // CSRF-safe default for our flow
        if (clear) {
            return b.maxAge(Duration.ZERO).secure(cookieSecure).build().toString();
        }
        return b.maxAge(Duration.ofDays(14)).secure(cookieSecure).build().toString();
    }
}
