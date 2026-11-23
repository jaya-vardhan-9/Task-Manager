package com.taskmanager.config;

import com.taskmanager.auth.JwtAuthenticationFilter;
import com.taskmanager.auth.JwtService;
import com.taskmanager.shared.ApiError;
import com.taskmanager.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * The rulebook:
 * - stateless: no session, the JWT filter decides who you are
 * - /api/auth/register|login|refresh are public; everything else needs a valid token
 * - actuator health/info public so Docker/K8s probes work later
 * - CORS: only the Vite dev server origin may call the API from a browser
 */
@Configuration
@EnableConfigurationProperties(JwtProperties.class)
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, JwtAuthenticationFilter jwtFilter)
            throws Exception {
        http.csrf(csrf -> csrf.disable()); // stateless API, no session to protect
        http.cors(c -> c.configurationSource(corsSource()));
        http.sessionManagement(s ->
                s.sessionCreationPolicy(org.springframework.security.config.http.SessionCreationPolicy.STATELESS));
        http.authorizeHttpRequests(a -> a
                .requestMatchers("/api/auth/register", "/api/auth/login", "/api/auth/refresh",
                        "/api/auth/logout").permitAll()
                .requestMatchers("/actuator/health", "/actuator/info").permitAll()
                .anyRequest().authenticated());
        http.exceptionHandling(h -> h
                .authenticationEntryPoint(this::unauthorized)
                .accessDeniedHandler(this::forbidden));
        http.addFilterBefore(jwtFilter, BasicAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public JwtAuthenticationFilter jwtFilter(JwtService jwtService, UserRepository users) {
        return new JwtAuthenticationFilter(jwtService, users);
    }

    @Bean
    public CorsConfigurationSource corsSource() {
        CorsConfiguration c = new CorsConfiguration();
        c.setAllowedOrigins(List.of("http://localhost:5173"));
        c.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        c.setAllowedHeaders(List.of("*"));
        c.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", c);
        return source;
    }

    private void unauthorized(HttpServletRequest req, HttpServletResponse res,
                              AuthenticationException e) throws IOException {
        ApiError.write(res, HttpStatus.UNAUTHORIZED, "Not authenticated", null, req.getRequestURI());
    }

    private void forbidden(HttpServletRequest req, HttpServletResponse res,
                           AccessDeniedException e) throws IOException {
        ApiError.write(res, HttpStatus.FORBIDDEN, "Forbidden", null, req.getRequestURI());
    }
}
