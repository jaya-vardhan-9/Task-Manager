package com.taskmanager.auth.dto;

/** Body returned by /login and /refresh. The refresh token travels in a cookie,
 *  never in this JSON. */
public record AuthResponse(String accessToken, String tokenType, long expiresInSeconds) {
}
