package com.taskmanager.task;

import static org.assertj.core.api.Assertions.assertThat;

import com.taskmanager.auth.dto.LoginRequest;
import com.taskmanager.auth.dto.RegisterRequest;
import com.taskmanager.project.dto.CreateProjectRequest;
import com.taskmanager.task.dto.UpdateTaskRequest;
import java.time.LocalDate;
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

/**
 * End-to-end HTTP tests for the task surface: CRUD, trash/restore/purge,
 * owner isolation, filters + pagination, bulk, stats, CSV export, tags.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class TaskApiTest {

    @LocalServerPort
    private int port;

    private RestClient rest;
    private String base;

    @BeforeEach
    void setUp() {
        base = "http://localhost:" + port;
        rest = RestClient.builder()
                .baseUrl(base)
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

    private org.springframework.web.client.RestClient.RequestHeadersSpec<?> auth(
            org.springframework.web.client.RestClient.RequestHeadersSpec<?> spec, String token) {
        spec.headers(h -> h.setBearerAuth(token));
        return spec;
    }

    private ResponseEntity<Map> post(String path, Object body, String token) {
        var spec = body == null ? rest.post().uri(path) : rest.post().uri(path).body(body);
        return auth(spec, token).retrieve().toEntity(Map.class);
    }

    private ResponseEntity<Map> get(String path, String token) {
        return auth(rest.get().uri(path), token).retrieve().toEntity(Map.class);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> content(ResponseEntity<Map> list) {
        return (List<Map<String, Object>>) list.getBody().get("content");
    }

    @Test
    void fullTaskLifecycle() {
        String token = registerAndLogin("task@example.com");

        // create -> 201, defaults applied
        ResponseEntity<Map> created = post("/api/tasks",
                Map.of("title", "Buy milk", "priority", "HIGH", "dueDate", "2026-12-01",
                        "tags", List.of("home", "urgent"), "displayOrder", 5), token);
        assertThat(created.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        Map<String, Object> task = created.getBody();
        Long id = ((Number) task.get("id")).longValue();
        assertThat(task.get("status")).isEqualTo("TODO");
        assertThat(task.get("priority")).isEqualTo("HIGH");
        assertThat(task.get("projectId")).isNull();
        assertThat(task.get("displayOrder")).isEqualTo(5);

        // read it back
        assertThat(get("/api/tasks/" + id, token).getStatusCode()).isEqualTo(HttpStatus.OK);

        // PATCH: title + status -> DONE sets completedAt
        ResponseEntity<Map> patched = auth(rest.patch().uri("/api/tasks/" + id)
                .body(new UpdateTaskRequest(
                        "Buy oat milk", null, TaskStatus.DONE, null, null, null, null, null, null, null)),
                token).retrieve().toEntity(Map.class);
        assertThat(patched.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(patched.getBody().get("title")).isEqualTo("Buy oat milk");
        assertThat(patched.getBody().get("status")).isEqualTo("DONE");
        assertThat(patched.getBody().get("completedAt")).isNotNull();

        // list shows it
        assertThat(content(get("/api/tasks", token))).hasSize(1);

        // delete -> trash; hidden from list, visible in trash
        assertThat(auth(rest.delete().uri("/api/tasks/" + id), token)
                .retrieve().toEntity(Void.class).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(content(get("/api/tasks", token))).isEmpty();
        assertThat(content(get("/api/tasks/trash", token))).hasSize(1);

        // restore -> back in the list
        ResponseEntity<Map> restored = post("/api/tasks/" + id + "/restore", null, token);
        assertThat(restored.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(content(get("/api/tasks", token))).hasSize(1);

        // delete again -> trash, then purge -> gone for good
        assertThat(auth(rest.delete().uri("/api/tasks/" + id), token)
                .retrieve().toEntity(Void.class).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(auth(rest.delete().uri("/api/tasks/" + id + "/purge"), token)
                .retrieve().toEntity(Void.class).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(content(get("/api/tasks", token))).isEmpty();
    }

    @Test
    void taskCanMoveBetweenFoldersAndLeaveThem() {
        String token = registerAndLogin("move@example.com");
        Long alpha = createProject(token, "Alpha", "#111111");
        Long beta = createProject(token, "Beta", "#222222");
        Long taskId = ((Number) post("/api/tasks", Map.of("title", "Movable"), token)
                .getBody().get("id")).longValue();

        // assign to Alpha, move to Beta, then 0 = take it out of its folder
        assertThat(patchProject(token, taskId, alpha).get("projectName")).isEqualTo("Alpha");
        assertThat(patchProject(token, taskId, beta).get("projectName")).isEqualTo("Beta");
        assertThat(patchProject(token, taskId, 0).get("projectId")).isNull();

        // a project id that isn't yours -> 404
        assertThat(auth(rest.patch().uri("/api/tasks/" + taskId)
                .body(new UpdateTaskRequest(null, null, null, null, null, null, null, null, null, 999999L)),
                token).retrieve().toEntity(Map.class).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    private Long createProject(String token, String name, String color) {
        return ((Number) rest.post().uri("/api/projects")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .body(new CreateProjectRequest(name, color))
                .retrieve().toEntity(Map.class).getBody().get("id")).longValue();
    }

    private Map patchProject(String token, Long taskId, long projectId) {
        return auth(rest.patch().uri("/api/tasks/" + taskId)
                .body(new UpdateTaskRequest(null, null, null, null, null, null, null, null, null, projectId)),
                token).retrieve().toEntity(Map.class).getBody();
    }

    @Test
    void usersCannotSeeOrTouchEachOthersTasks() {
        String alice = registerAndLogin("owner-a@example.com");
        String bob = registerAndLogin("owner-b@example.com");

        Long mineId = ((Number) post("/api/tasks", Map.of("title", "Alice secret"), alice)
                .getBody().get("id")).longValue();

        // Bob's list is empty, and he cannot read/patch/delete Alice's task
        assertThat(content(get("/api/tasks", bob))).isEmpty();
        assertThat(get("/api/tasks/" + mineId, bob).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(auth(rest.patch().uri("/api/tasks/" + mineId)
                .body(new UpdateTaskRequest("hacked", null, null, null, null, null, null, null, null, null)),
                bob).retrieve().toEntity(Map.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(auth(rest.delete().uri("/api/tasks/" + mineId), bob)
                .retrieve().toEntity(Void.class).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void filtersSearchSortAndPagination() {
        String token = registerAndLogin("filter@example.com");

        post("/api/tasks", Map.of("title", "Alpha work", "status", "TODO",
                "dueDate", "2026-11-20", "tags", List.of("work"), "priority", "LOW"), token);
        post("/api/tasks", Map.of("title", "Beta personal", "status", "DONE",
                "dueDate", "2026-11-01", "tags", List.of("home")), token);
        post("/api/tasks", Map.of("title", "Gamma work item", "status", "IN_PROGRESS",
                "dueDate", "2026-12-31", "priority", "URGENT", "tags", List.of("work")), token);

        // keyword search
        assertThat(content(get("/api/tasks?q=alpha", token))).hasSize(1);

        // status filter
        assertThat(content(get("/api/tasks?status=DONE", token))).hasSize(1);

        // tag filter
        assertThat(content(get("/api/tasks?tag=work", token))).hasSize(2);

        // priority filter
        assertThat(content(get("/api/tasks?priority=URGENT", token))).hasSize(1);

        // date range: both of the two tasks dated <= 2026-11-30
        assertThat(content(get("/api/tasks?dueBefore=2026-11-30", token))).hasSize(2);
        // only the task dated > 2026-11-30
        assertThat(content(get("/api/tasks?dueAfter=2026-11-30", token))).hasSize(1);

        // pagination: page size 2 over 3 items -> page 2 has 1 item, totals right
        ResponseEntity<Map> page = get("/api/tasks?size=2&page=1&sort=dueDate,asc", token);
        assertThat(content(page)).hasSize(1);
        assertThat(((Number) page.getBody().get("totalElements")).longValue()).isEqualTo(3L);
        assertThat(((Number) page.getBody().get("totalPages")).intValue()).isEqualTo(2);

        // status=TODO + due on/before 2026-11-30 -> only Alpha (Beta is DONE, Gamma is IN_PROGRESS)
        assertThat(content(get("/api/tasks?dueBefore=2026-11-30&status=TODO", token))).hasSize(1);
    }

    @Test
    void overdueFilterShowsOnlyOverdueActiveTasks() {
        String token = registerAndLogin("overdue@example.com");
        String yesterday = LocalDate.now().minusDays(1).toString();
        String tomorrow = LocalDate.now().plusDays(1).toString();

        post("/api/tasks", Map.of("title", "Late todo", "dueDate", yesterday), token);
        post("/api/tasks", Map.of("title", "Future todo", "dueDate", tomorrow), token);
        post("/api/tasks", Map.of("title", "Late but done", "dueDate", yesterday,
                "status", "DONE"), token);
        post("/api/tasks", Map.of("title", "No date at all"), token);

        // only the past-due, not-done task counts
        List<Map<String, Object>> overdue = content(get("/api/tasks?overdue=true", token));
        assertThat(overdue).hasSize(1);
        assertThat(overdue.get(0).get("title")).isEqualTo("Late todo");

        // combining with status keeps working (DONE excluded even if past due)
        assertThat(content(get("/api/tasks?overdue=true&status=DONE", token))).isEmpty();

        // trashed tasks never show up as overdue either
        Long lateId = ((Number) overdue.get(0).get("id")).longValue();
        assertThat(auth(rest.delete().uri("/api/tasks/" + lateId), token)
                .retrieve().toEntity(Void.class).getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        assertThat(content(get("/api/tasks?overdue=true", token))).isEmpty();
    }

    @Test
    void bulkCompleteAndBulkDelete() {
        String token = registerAndLogin("bulk@example.com");
        Long a = ((Number) post("/api/tasks", Map.of("title", "One"), token)
                .getBody().get("id")).longValue();
        Long b = ((Number) post("/api/tasks", Map.of("title", "Two"), token)
                .getBody().get("id")).longValue();

        ResponseEntity<Map> done = post("/api/tasks/bulk/complete", Map.of("ids", List.of(a, b)), token);
        assertThat(((Number) done.getBody().get("count")).intValue()).isEqualTo(2);
        assertThat(((Number) get("/api/tasks?status=DONE", token)
                .getBody().get("totalElements")).longValue()).isEqualTo(2L);

        ResponseEntity<Map> trashed = post("/api/tasks/bulk/delete", Map.of("ids", List.of(a, b)), token);
        assertThat(((Number) trashed.getBody().get("count")).intValue()).isEqualTo(2);
        assertThat(((Number) get("/api/tasks", token)
                .getBody().get("totalElements")).longValue()).isEqualTo(0L);
        assertThat(((Number) get("/api/tasks/trash", token)
                .getBody().get("totalElements")).longValue()).isEqualTo(2L);
    }

    @Test
    void validationAndNotFound() {
        String token = registerAndLogin("validate@example.com");

        // blank title -> 400 with field errors
        ResponseEntity<Map> bad = post("/api/tasks", Map.of("title", "  "), token);
        assertThat(bad.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(bad.getBody().get("details")).isNotNull();

        // unknown id -> 404
        assertThat(get("/api/tasks/99999", token).getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);

        // bad enum value -> 400
        ResponseEntity<Map> badEnum = post("/api/tasks",
                Map.of("title", "X", "status", "SUPER_DONE"), token);
        assertThat(badEnum.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void csvExportAndStatsAndTags() {
        String token = registerAndLogin("csv@example.com");

        post("/api/tasks", Map.of("title", "Commas, \"quoted\" and more",
                "dueDate", "2026-11-30", "tags", List.of("work", "home")), token);
        post("/api/tasks", Map.of("title", "Done one", "status", "DONE"), token);

        // CSV export: header + 2 rows (ignore trailing newline), escaping works
        ResponseEntity<String> csv = auth(rest.get().uri("/api/tasks/export.csv"), token)
                .retrieve().toEntity(String.class);
        assertThat(csv.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(csv.getHeaders().getContentType().toString()).contains("text/csv");
        List<String> lines = csv.getBody().lines()
                .filter(l -> !l.isBlank()).toList();
        assertThat(lines).hasSize(3); // header + 2 tasks
        assertThat(lines.get(0)).contains("id,title,status");
        assertThat(lines.get(1)).contains("\"Commas, \"\"quoted\"\" and more\"");

        // stats: 1 active (not DONE), 0 overdue, 1 done this week, 2 total, 0 trash
        Map<String, Object> stats = get("/api/stats/overview", token).getBody();
        assertThat(stats).isNotNull();
        assertThat(((Number) stats.get("active")).longValue()).isEqualTo(1);
        assertThat(((Number) stats.get("total")).longValue()).isEqualTo(2);
        assertThat(((Number) stats.get("doneThisWeek")).longValue()).isEqualTo(1);
        assertThat(((Number) stats.get("overdue")).longValue()).isEqualTo(0);

        // series endpoint returns `days` zero-filled buckets
        ResponseEntity<List> series = auth(rest.get().uri("/api/stats/series?days=3"), token)
                .retrieve().toEntity(List.class);
        assertThat(series.getBody()).hasSize(3);

        // tags endpoint lists distinct tags used
        ResponseEntity<List> tags = auth(rest.get().uri("/api/tags"), token)
                .retrieve().toEntity(List.class);
        assertThat(tags.getBody()).contains("work", "home");
    }
}