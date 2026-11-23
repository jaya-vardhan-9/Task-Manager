package com.taskmanager.shared;

import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.core.PropertyReferenceException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

/** Turns every exception into the same JSON shape defined by ApiError. */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError.Body> validation(HttpServletRequest request,
                                                    MethodArgumentNotValidException e) {
        List<String> details = e.getBindingResult().getFieldErrors().stream()
                .map(fe -> fe.getField() + ": " + fe.getDefaultMessage())
                .toList();
        return respond(request, HttpStatus.BAD_REQUEST, "Validation failed", details);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ApiError.Body> status(HttpServletRequest request, ResponseStatusException e) {
        HttpStatus status = (HttpStatus) e.getStatusCode();
        return respond(request, status, e.getReason(), null);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiError.Body> method(HttpServletRequest request,
                                                HttpRequestMethodNotSupportedException e) {
        return respond(request, HttpStatus.METHOD_NOT_ALLOWED, "Unsupported method", null);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError.Body> unreadable(HttpServletRequest request,
                                                    HttpMessageNotReadableException e) {
        return respond(request, HttpStatus.BAD_REQUEST, "Malformed request body", null);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiError.Body> typeMismatch(HttpServletRequest request,
                                                      MethodArgumentTypeMismatchException e) {
        return respond(request, HttpStatus.BAD_REQUEST,
                "Invalid value for parameter: " + e.getName(), null);
    }

    @ExceptionHandler(PropertyReferenceException.class)
    public ResponseEntity<ApiError.Body> badSort(HttpServletRequest request,
                                                 PropertyReferenceException e) {
        return respond(request, HttpStatus.BAD_REQUEST, "Unknown sort field", null);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError.Body> fallback(HttpServletRequest request, Exception e) {
        log.error("Unhandled error for {} {}", request.getMethod(), request.getRequestURI(), e);
        return respond(request, HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong", null);
    }

    private ResponseEntity<ApiError.Body> respond(HttpServletRequest request, HttpStatus status,
                                                  String message, List<String> details) {
        var body = new ApiError.Body(Instant.now().toString(), status.value(), status.getReasonPhrase(),
                message, request.getRequestURI(), details);
        return ResponseEntity.status(status).body(body);
    }
}
