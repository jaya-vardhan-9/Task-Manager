package com.taskmanager.project;

import com.taskmanager.task.TaskRepository;
import com.taskmanager.project.dto.CreateProjectRequest;
import com.taskmanager.project.dto.ProjectView;
import com.taskmanager.project.dto.UpdateProjectRequest;
import com.taskmanager.user.User;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class ProjectService {

    private final ProjectRepository projects;
    private final TaskRepository tasks;

    public ProjectService(ProjectRepository projects, TaskRepository tasks) {
        this.projects = projects;
        this.tasks = tasks;
    }

    public ProjectView create(User owner, CreateProjectRequest req) {
        if (projects.existsByOwnerAndNameIgnoreCase(owner, req.name())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Project name already exists");
        }
        Project p = new Project();
        p.setOwner(owner);
        p.setName(req.name());
        p.setColor(req.color());
        projects.save(p);
        return toView(p, 0);
    }

    @Transactional(readOnly = true)
    public List<ProjectView> list(User owner) {
        return projects.findByOwner(owner).stream()
                .map(p -> toView(p, tasks.countByOwnerAndProjectAndDeletedAtIsNull(owner, p)))
                .toList();
    }

    public ProjectView update(Long id, User owner, UpdateProjectRequest req) {
        Project p = loadOwned(id, owner);
        if (req.name() != null) {
            if (req.name().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "name must not be blank");
            }
            if (projects.existsByOwnerAndNameIgnoreCase(owner, req.name())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Project name already exists");
            }
            p.setName(req.name());
        }
        if (req.color() != null) p.setColor(req.color());
        projects.save(p);
        return toView(p, tasks.countByOwnerAndProjectAndDeletedAtIsNull(owner, p));
    }

    /** Deleting a folder unassigns its tasks rather than deleting them. */
    public void delete(Long id, User owner) {
        Project p = loadOwned(id, owner);
        tasks.findByOwnerAndProjectAndDeletedAtIsNull(owner, p).forEach(t -> t.setProject(null));
        projects.delete(p);
    }

    private Project loadOwned(Long id, User owner) {
        return projects.findByIdAndOwner(id, owner)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));
    }

    private ProjectView toView(Project p, long taskCount) {
        return new ProjectView(p.getId(), p.getName(), p.getColor(), p.getCreatedAt(), taskCount);
    }
}
