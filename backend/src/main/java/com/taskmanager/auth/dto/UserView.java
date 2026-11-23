package com.taskmanager.auth.dto;

import com.taskmanager.user.User;

/** Safe public view of a user - never carries the password hash. */
public record UserView(Long id, String email, String displayName) {

    public static UserView of(User u) {
        return new UserView(u.getId(), u.getEmail(), u.getDisplayName());
    }
}
