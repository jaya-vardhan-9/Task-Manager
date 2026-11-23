package com.taskmanager.project;

import com.taskmanager.project.dto.CreateProjectRequest;
import com.taskmanager.project.dto.ProjectView;
import com.taskmanager.project.dto.UpdateProjectRequest;
import com.taskmanager.shared.SecurityUtils;
import com.taskmanager.user.User;
import com.taskmanager.user.UserRepository;
import jakarta.validation.Valid;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService service;
    private final UserRepository users;

    public ProjectController(ProjectService service, UserRepository users) {
        this.service = service;
        this.users = users;
    }

    @PostMapping
    public ResponseEntity<ProjectView> create(@Valid @RequestBody CreateProjectRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(currentUser(), req));
    }

    @GetMapping
    public List<ProjectView> list() {
        return service.list(currentUser());
    }

    @PatchMapping("/{id}")
    public ProjectView update(@PathVariable Long id, @Valid @RequestBody UpdateProjectRequest req) {
        return service.update(id, currentUser(), req);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id, currentUser());
        return ResponseEntity.noContent().build();
    }

    private User currentUser() {
        return SecurityUtils.currentUser(users);
    }
}
