package com.taskmanager.shared;

import com.taskmanager.auth.AuthUser;
import com.taskmanager.user.User;
import com.taskmanager.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

/** How any controller asks "who is making this request?". */
public final class SecurityUtils {

    private SecurityUtils() {
    }

    /** The caller's id, taken from the validated JWT - never from request input. */
    public static Long currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthUser authUser) {
            return authUser.id();
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Not authenticated");
    }

    /** The full caller row, for services that need more than the id. */
    public static User currentUser(UserRepository users) {
        return users.findById(currentUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }
}
