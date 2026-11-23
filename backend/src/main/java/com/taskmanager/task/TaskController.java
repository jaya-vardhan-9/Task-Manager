package com.taskmanager.task;

import com.taskmanager.shared.SecurityUtils;
import com.taskmanager.task.dto.CreateTaskRequest;
import com.taskmanager.task.dto.TaskPage;
import com.taskmanager.task.dto.TaskQuery;
import com.taskmanager.task.dto.TaskView;
import com.taskmanager.task.dto.UpdateTaskRequest;
import com.taskmanager.user.User;
import com.taskmanager.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final TaskService service;
    private final UserRepository users;

    public TaskController(TaskService service, UserRepository users) {
        this.service = service;
        this.users = users;
    }

    @PostMapping
    public ResponseEntity<TaskView> create(@Valid @RequestBody CreateTaskRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(currentUser(), req));
    }

    @GetMapping
    public TaskPage list(@RequestParam(required = false) String q,
                         @RequestParam(required = false) TaskStatus status,
                         @RequestParam(required = false) Priority priority,
                         @RequestParam(required = false) Long projectId,
                         @RequestParam(required = false) String tag,
                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dueBefore,
                         @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dueAfter,
                         @RequestParam(defaultValue = "false") boolean includeTrash,
                         @RequestParam(defaultValue = "false") boolean overdue,
                         @PageableDefault(size = 20, sort = "createdAt",
                                 direction = Sort.Direction.DESC) Pageable pageable) {
        return service.list(currentUser(),
                new TaskQuery(q, status, priority, projectId, tag, dueBefore, dueAfter,
                        includeTrash, overdue),
                pageable);
    }

    @GetMapping("/trash")
    public TaskPage trash(@PageableDefault(size = 20, sort = "createdAt",
            direction = Sort.Direction.DESC) Pageable pageable) {
        return service.list(currentUser(),
                new TaskQuery(null, null, null, null, null, null, null, true, false), pageable);
    }

    @GetMapping(value = "/export.csv", produces = "text/csv")
    public ResponseEntity<String> exportCsv() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"tasks.csv\"")
                .body(service.exportCsv(currentUser()));
    }

    @GetMapping("/{id}")
    public TaskView get(@PathVariable Long id) {
        return service.find(id, currentUser());
    }

    @PatchMapping("/{id}")
    public TaskView update(@PathVariable Long id, @Valid @RequestBody UpdateTaskRequest req) {
        return service.update(id, currentUser(), req);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> softDelete(@PathVariable Long id) {
        service.softDelete(id, currentUser());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/restore")
    public TaskView restore(@PathVariable Long id) {
        return service.restore(id, currentUser());
    }

    @DeleteMapping("/{id}/purge")
    public ResponseEntity<Void> purge(@PathVariable Long id) {
        service.purge(id, currentUser());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/bulk/complete")
    public BulkResult bulkComplete(@Valid @RequestBody TaskIds body) {
        return new BulkResult(service.bulkComplete(currentUser(), body.ids()));
    }

    @PostMapping("/bulk/delete")
    public BulkResult bulkDelete(@Valid @RequestBody TaskIds body) {
        return new BulkResult(service.bulkDelete(currentUser(), body.ids()));
    }

    /** Resolves the authenticated user once per request. */
    private User currentUser() {
        return SecurityUtils.currentUser(users);
    }

    public record TaskIds(@NotEmpty List<Long> ids) {
    }

    public record BulkResult(long count) {
    }
}
