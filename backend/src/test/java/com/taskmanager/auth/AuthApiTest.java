package com.taskmanager.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.taskmanager.auth.dto.ChangePasswordRequest;
import com.taskmanager.auth.dto.LoginRequest;
import com.taskmanager.auth.dto.RegisterRequest;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.client.RestClient;

/**
 * Full HTTP walkthrough of the auth surface against the in-memory H2 DB - the same
 * flow the React frontend will perform. Uses RestClient (Spring's modern client)
 * because Boot 4's TestRestTemplate is broken in this release.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AuthApiTest {

    @LocalServerPort
    private int port;

    private RestClient rest;

    @BeforeEach
    void setUp() {
        rest = RestClient.builder()
                .baseUrl("http://localhost:" + port)
                // never throw on 4xx/5xx: this test asserts on status codes directly
                .defaultStatusHandler(status -> true, (req, res) -> { })
                .build();
    }

    @Test
    void registerLoginMeChangePasswordFlow() {
        String email = "flow@example.com";
        RegisterRequest reg = new RegisterRequest(email, "password123", "Tester");

        // register -> 201
        assertThat(post("/api/auth/register", reg).getStatusCode()).isEqualTo(HttpStatus.CREATED);
        // duplicate email -> 409
        assertThat(post("/api/auth/register", reg).getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        // bad payload (password too short) -> 400
        assertThat(post("/api/auth/register",
                new RegisterRequest("other@example.com", "short", "X")).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        // protected endpoint without token -> 401
        assertThat(rest.get().uri("/api/auth/me").retrieve().toEntity(Map.class)
                .getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);

        // wrong password -> 401
        assertThat(post("/api/auth/login", new LoginRequest(email, "wrongpass")).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);

        // login ok -> access token + refresh cookie
        ResponseEntity<Map> login = post("/api/auth/login", new LoginRequest(email, "password123"));
        assertThat(login.getStatusCode()).isEqualTo(HttpStatus.OK);
        String access = (String) login.getBody().get("accessToken");
        assertThat(access).isNotNull();
        assertThat(login.getHeaders().getFirst(HttpHeaders.SET_COOKIE)).contains("refresh_token=");

        // /me with token -> 200 and it is really this user
        ResponseEntity<Map> me = getWithToken("/api/auth/me", access);
        assertThat(me.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(me.getBody().get("email")).isEqualTo(email);

        // change password: wrong current -> 401
        assertThat(patchWithToken("/api/auth/change-password",
                new ChangePasswordRequest("nope", "newpass123"), access).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);

        // change password: correct current -> 204
        assertThat(patchWithToken("/api/auth/change-password",
                new ChangePasswordRequest("password123", "newpass123"), access).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);

        // old password rejected, new password accepted
        assertThat(post("/api/auth/login", new LoginRequest(email, "password123")).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(post("/api/auth/login", new LoginRequest(email, "newpass123")).getStatusCode())
                .isEqualTo(HttpStatus.OK);
    }

    @Test
    void refreshRotatesTokenAndReuseKillsFamily() {
        String email = "refresh@example.com";
        post("/api/auth/register", new RegisterRequest(email, "password123", "R"));

        String cookie1 = cookieFrom(post("/api/auth/login", new LoginRequest(email, "password123")));

        // first refresh works, returns new access + new cookie
        ResponseEntity<Map> r1 = postWithCookie("/api/auth/refresh", cookie1);
        assertThat(r1.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r1.getBody().get("accessToken")).isNotNull();
        String cookie2 = cookieFrom(r1);

        // replaying cookie1 = theft -> 401 ...
        assertThat(postWithCookie("/api/auth/refresh", cookie1).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        // ... and the whole family is revoked, so cookie2 is dead too
        assertThat(postWithCookie("/api/auth/refresh", cookie2).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void logoutInvalidatesTheCookie() {
        String email = "logout@example.com";
        post("/api/auth/register", new RegisterRequest(email, "password123", "L"));
        String cookie = cookieFrom(post("/api/auth/login", new LoginRequest(email, "password123")));

        ResponseEntity<Void> out = rest.post().uri("/api/auth/logout")
                .header(HttpHeaders.COOKIE, cookie)
                .retrieve().toEntity(Void.class);
        assertThat(out.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);

        // cookie is dead
        assertThat(postWithCookie("/api/auth/refresh", cookie).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void refreshCookiePathCoversBothRefreshAndLogout() {
        String email = "cookiepath@example.com";
        post("/api/auth/register", new RegisterRequest(email, "password123", "C"));

        // login sets the cookie scoped to /api/auth, so BOTH /refresh and /logout get it
        ResponseEntity<Map> login = post("/api/auth/login", new LoginRequest(email, "password123"));
        assertThat(login.getHeaders().getFirst(HttpHeaders.SET_COOKIE))
                .contains("Path=/api/auth;", "HttpOnly");
        String cookie1 = cookieFrom(login);

        // the cookie works for refresh, and the rotated one keeps the same path
        ResponseEntity<Map> r1 = postWithCookie("/api/auth/refresh", cookie1);
        assertThat(r1.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(r1.getHeaders().getFirst(HttpHeaders.SET_COOKIE))
                .contains("Path=/api/auth;");
        String cookie2 = cookieFrom(r1);

        // the rotated cookie works for logout, and the clear uses the SAME path +
        // Max-Age=0 (otherwise a browser would keep the old cookie alive)
        ResponseEntity<Map> out = rest.post().uri("/api/auth/logout")
                .header(HttpHeaders.COOKIE, cookie2)
                .retrieve().toEntity(Map.class);
        assertThat(out.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(out.getHeaders().getFirst(HttpHeaders.SET_COOKIE))
                .contains("Path=/api/auth;", "Max-Age=0", "refresh_token=");

        // and the family is dead
        assertThat(postWithCookie("/api/auth/refresh", cookie2).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void tooManyFailedLoginsAreRateLimited() {
        String email = "lock@example.com";
        post("/api/auth/register", new RegisterRequest(email, "password123", "L"));

        for (int i = 0; i < 6; i++) {
            ResponseEntity<Map> resp = post("/api/auth/login",
                    new LoginRequest(email, "wrongpass" + i));
            if (i < 5) {
                assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
            } else {
                assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
            }
        }
    }

    @Test
    void changingPasswordKillsExistingSessions() {
        String email = "pwrevoke@example.com";
        post("/api/auth/register", new RegisterRequest(email, "password123", "P"));

        // a session on "another device" - just a login + its refresh cookie
        String cookie = cookieFrom(post("/api/auth/login", new LoginRequest(email, "password123")));

        // change the password from this device
        ResponseEntity<Map> login2 = post("/api/auth/login", new LoginRequest(email, "password123"));
        String access2 = (String) login2.getBody().get("accessToken");
        assertThat(patchWithToken("/api/auth/change-password",
                new ChangePasswordRequest("password123", "rotatedPass123"), access2).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);

        // the old session's refresh cookie must now be dead
        assertThat(postWithCookie("/api/auth/refresh", cookie).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void actuatorHealthIsPublic() {
        ResponseEntity<Map> health = rest.get().uri("/actuator/health").retrieve().toEntity(Map.class);
        assertThat(health.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(health.getBody().get("status")).isEqualTo("UP");
    }

    private ResponseEntity<Map> post(String path, Object body) {
        return rest.post().uri(path).body(body).retrieve().toEntity(Map.class);
    }

    private ResponseEntity<Map> postWithCookie(String path, String cookie) {
        return rest.post().uri(path).header(HttpHeaders.COOKIE, cookie)
                .retrieve().toEntity(Map.class);
    }

    private ResponseEntity<Map> getWithToken(String path, String access) {
        return rest.get().uri(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + access)
                .retrieve().toEntity(Map.class);
    }

    private ResponseEntity<Void> patchWithToken(String path, Object body, String access) {
        return rest.patch().uri(path).header(HttpHeaders.AUTHORIZATION, "Bearer " + access)
                .body(body).retrieve().toEntity(Void.class);
    }

    private String cookieFrom(ResponseEntity<?> response) {
        return response.getHeaders().getFirst(HttpHeaders.SET_COOKIE).split(";")[0];
    }
}
