package com.taskmanager.shared;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import jakarta.servlet.http.HttpServletResponse;

/** One error shape for every failure, so the React app can always parse it. */
public final class ApiError {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private ApiError() {
    }

    /** timestamp is an ISO-8601 string - trivially parseable by any frontend. */
    public record Body(String timestamp, int status, String error, String message,
                       String path, List<String> details) {
    }

    /** Writes a JSON error body directly (used by the security entry points). */
    public static void write(HttpServletResponse response, HttpStatus status,
                             String message, List<String> details, String path) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        Body body = new Body(Instant.now().toString(), status.value(), status.getReasonPhrase(),
                message, path, details);
        response.getWriter().write(MAPPER.writeValueAsString(body));
    }
}
