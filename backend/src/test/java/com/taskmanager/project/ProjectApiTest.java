package com.taskmanager.project;

import static org.assertj.core.api.Assertions.assertThat;

import com.taskmanager.auth.dto.LoginRequest;
import com.taskmanager.auth.dto.RegisterRequest;
import com.taskmanager.project.dto.CreateProjectRequest;
import com.taskmanager.project.dto.UpdateProjectRequest;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.client.RestClient;

/** Projects API: CRUD, task counts, delete-unassigns, duplicate names, isolation. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ProjectApiTest {

    @LocalServerPort
    private int port;

    private RestClient rest;

    @BeforeEach
    void setUp() {
        rest = RestClient.builder()
                .baseUrl("http://localhost:" + port)
                .defaultStatusHandler(status -> true, (req, res) -> { })
                .build();
    }

    private String registerAndLogin(String email) {
        rest.post().uri("/api/auth/register")
                .body(new RegisterRequest(email, "password123", "T"))
                .retrieve().toEntity(Map.class);
        ResponseEntity<Map> login = rest.post().uri("/api/auth/login")
                .body(new LoginRequest(email, "password123"))
                .retrieve().toEntity(Map.class);
        return (String) login.getBody().get("accessToken");
    }

    @Test
    void projectCrudAndTaskCounting() {
        String token = registerAndLogin("proj@example.com");

        // create
        ResponseEntity<Map> created = rest.post().uri("/api/projects")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .body(new com.taskmanager.project.dto.CreateProjectRequest("Work", "#4f46e5"))
                .retrieve().toEntity(Map.class);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Long projectId = ((Number) created.getBody().get("id")).longValue();

        // one task in the project
        rest.post().uri("/api/tasks")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .body(Map.of("title", "In the folder", "projectId", projectId))
                .retrieve().toEntity(Map.class);

        // list shows one project with one task count
        ResponseEntity<List> list = rest.get().uri("/api/projects")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .retrieve().toEntity(List.class);
        assertThat(list.getBody()).hasSize(1);
        assertThat(((Number) ((Map) list.getBody().get(0)).get("taskCount")).longValue())
                .isEqualTo(1L);

        // PATCH color only
        ResponseEntity<Map> patched = rest.patch().uri("/api/projects/" + projectId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .body(new com.taskmanager.project.dto.UpdateProjectRequest(null, "#ff0000"))
                .retrieve().toEntity(Map.class);
        assertThat(patched.getBody().get("color")).isEqualTo("#ff0000");

        // duplicate name -> 409
        assertThat(rest.post().uri("/api/projects")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .body(new CreateProjectRequest("work", "#000000"))
                .retrieve().toEntity(Map.class).getStatusCode())
                .isEqualTo(HttpStatus.CONFLICT);

        // delete unassigns tasks instead of deleting them
        assertThat(rest.delete().uri("/api/projects/" + projectId)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .retrieve().toEntity(Void.class).getStatusCode())
                .isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(((Number) rest.get().uri("/api/tasks")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .retrieve().toEntity(Map.class).getBody().get("totalElements")).longValue())
                .isEqualTo(1L);
    }

    @Test
    void invalidColorIsRejected() {
        String token = registerAndLogin("color@example.com");

        // not a hex color -> 400
        assertThat(rest.post().uri("/api/projects")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .body(new CreateProjectRequest("Colors", "red"))
                .retrieve().toEntity(Map.class).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        // valid 3-digit hex is accepted
        assertThat(rest.post().uri("/api/projects")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .body(new CreateProjectRequest("Colors", "#abc"))
                .retrieve().toEntity(Map.class).getStatusCode())
                .isEqualTo(HttpStatus.CREATED);
    }

    @Test
    void projectsAreIsolatedPerUser() {
        String alice = registerAndLogin("proj-a@example.com");
        String bob = registerAndLogin("proj-b@example.com");

        ResponseEntity<Map> created = rest.post().uri("/api/projects")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice)
                .body(new CreateProjectRequest("Mine", "#111111"))
                .retrieve().toEntity(Map.class);
        Long aliceProject = ((Number) created.getBody().get("id")).longValue();

        // Bob sees none of Alice's projects
        assertThat(rest.get().uri("/api/projects")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + bob)
                .retrieve().toEntity(List.class).getBody()).isEmpty();

        // Bob cannot patch Alice's project
        assertThat(rest.patch().uri("/api/projects/" + aliceProject)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + bob)
                .body(new UpdateProjectRequest("nope", null))
                .retrieve().toEntity(Map.class).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);

        // Bob cannot delete Alice's project
        assertThat(rest.delete().uri("/api/projects/" + aliceProject)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + bob)
                .retrieve().toEntity(Void.class).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }
}