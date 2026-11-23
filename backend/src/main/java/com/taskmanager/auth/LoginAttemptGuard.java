package com.taskmanager.auth;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * The "cheap" rate limit from the plan: per email, 5 failed logins in 15 minutes
 * locks that email out. In-memory only - fine for one server, noted as a gap for
 * the multi-instance phase.
 */
@Component
public class LoginAttemptGuard {

    private static final int MAX_FAILURES = 5;
    private static final Duration LOCK = Duration.ofMinutes(15);

    private final Map<String, Attempts> attempts = new ConcurrentHashMap<>();

    private record Attempts(int failures, Instant lockUntil) {
    }

    public void check(String email) {
        Attempts a = attempts.get(email);
        if (a != null && a.lockUntil != null && Instant.now().isBefore(a.lockUntil)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Too many failed logins. Try again later.");
        }
    }

    public void registerFailure(String email) {
        Attempts a = attempts.getOrDefault(email, new Attempts(0, null));
        int failures = a.failures() + 1;
        Instant lockUntil = failures >= MAX_FAILURES ? Instant.now().plus(LOCK) : null;
        attempts.put(email, new Attempts(failures, lockUntil));
    }

    public void reset(String email) {
        attempts.remove(email);
    }
}
