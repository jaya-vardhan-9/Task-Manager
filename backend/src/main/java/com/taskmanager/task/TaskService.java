package com.taskmanager.task;

import com.taskmanager.project.Project;
import com.taskmanager.project.ProjectRepository;
import com.taskmanager.task.dto.CreateTaskRequest;
import com.taskmanager.task.dto.TaskPage;
import com.taskmanager.task.dto.TaskQuery;
import com.taskmanager.task.dto.TaskView;
import com.taskmanager.task.dto.UpdateTaskRequest;
import com.taskmanager.user.User;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class TaskService {

    private final TaskRepository tasks;
    private final ProjectRepository projects;

    public TaskService(TaskRepository tasks, ProjectRepository projects) {
        this.tasks = tasks;
        this.projects = projects;
    }

    public TaskView create(User owner, CreateTaskRequest req) {
        Task t = new Task();
        t.setOwner(owner);
        t.setTitle(req.title());
        t.setDescription(req.description());
        TaskStatus status = req.status() != null ? req.status() : TaskStatus.TODO;
        t.setStatus(status);
        if (status == TaskStatus.DONE) {
            t.setCompletedAt(Instant.now());
        }
        t.setPriority(req.priority() != null ? req.priority() : Priority.MEDIUM);
        t.setStartDate(req.startDate());
        t.setDueDate(req.dueDate());
        t.setNotes(req.notes());
        t.setDisplayOrder(req.displayOrder() != null ? req.displayOrder() : 0);
        t.setProject(resolveProject(owner, req.projectId()));
        t.setTags(normalizeTags(req.tags()));
        tasks.save(t);
        return toView(t);
    }

    /** PATCH: only the fields present in the body change. */
    public TaskView update(Long id, User owner, UpdateTaskRequest req) {
        Task t = loadOwned(id, owner);
        if (req.title() != null) {
            if (req.title().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "title must not be blank");
            }
            t.setTitle(req.title());
        }
        if (req.description() != null) t.setDescription(req.description());
        if (req.notes() != null) t.setNotes(req.notes());
        if (req.priority() != null) t.setPriority(req.priority());
        if (req.startDate() != null) t.setStartDate(req.startDate());
        if (req.dueDate() != null) t.setDueDate(req.dueDate());
        if (req.displayOrder() != null) t.setDisplayOrder(req.displayOrder());
        if (req.tags() != null) t.setTags(normalizeTags(req.tags()));
        if (req.projectId() != null) {
            // 0 = take the task out of its folder; anything else must be one of YOUR folders
            t.setProject(req.projectId() == 0 ? null : resolveProject(owner, req.projectId()));
        }
        if (req.status() != null && req.status() != t.getStatus()) {
            t.setStatus(req.status());
            // completedAt follows status: set when entering DONE, cleared when leaving it
            t.setCompletedAt(req.status() == TaskStatus.DONE ? Instant.now() : null);
        }
        tasks.save(t);
        return toView(t);
    }

    @Transactional(readOnly = true)
    public TaskView find(Long id, User owner) {
        return toView(loadOwned(id, owner));
    }

    @Transactional(readOnly = true)
    public TaskPage list(User owner, TaskQuery q, Pageable pageable) {
        Page<Task> page = tasks.findAll(buildSpec(owner, q), pageable);
        return new TaskPage(
                page.getContent().stream().map(this::toView).toList(),
                page.getNumber(), page.getSize(),
                page.getTotalElements(), page.getTotalPages());
    }

    public void softDelete(Long id, User owner) {
        loadOwned(id, owner).setDeletedAt(Instant.now());
    }

    public TaskView restore(Long id, User owner) {
        Task t = tasks.findByIdAndOwnerAndDeletedAtIsNotNull(id, owner)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found"));
        t.setDeletedAt(null);
        tasks.save(t);
        return toView(t);
    }

    public void purge(Long id, User owner) {
        tasks.delete(tasks.findByIdAndOwnerAndDeletedAtIsNotNull(id, owner)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found")));
    }

    public long bulkComplete(User owner, List<Long> ids) {
        List<Task> found = tasks.findByOwnerAndDeletedAtIsNullAndIdIn(owner, ids);
        Instant now = Instant.now();
        found.forEach(t -> {
            t.setStatus(TaskStatus.DONE);
            t.setCompletedAt(now);
        });
        tasks.saveAll(found);
        return found.size();
    }

    public long bulkDelete(User owner, List<Long> ids) {
        List<Task> found = tasks.findByOwnerAndDeletedAtIsNullAndIdIn(owner, ids);
        Instant now = Instant.now();
        found.forEach(t -> t.setDeletedAt(now));
        return found.size();
    }

    public List<String> distinctTags(User owner) {
        return tasks.findByOwnerAndDeletedAtIsNull(owner, Sort.by("createdAt")).stream()
                .flatMap(t -> t.getTags().stream())
                .distinct().sorted().toList();
    }

    public String exportCsv(User owner) {
        List<Task> all = tasks.findByOwnerAndDeletedAtIsNull(owner, Sort.by("createdAt"));
        StringBuilder sb = new StringBuilder();
        sb.append("id,title,status,priority,project,startDate,dueDate,notes,tags,createdAt\n");
        for (Task t : all) {
            sb.append(t.getId()).append(',')
                    .append(esc(t.getTitle())).append(',')
                    .append(t.getStatus()).append(',')
                    .append(t.getPriority()).append(',')
                    .append(esc(t.getProject() != null ? t.getProject().getName() : null)).append(',')
                    .append(t.getStartDate()).append(',')
                    .append(t.getDueDate()).append(',')
                    .append(esc(t.getNotes())).append(',')
                    .append(esc(String.join(" ", t.getTags()))).append(',')
                    .append(t.getCreatedAt()).append('\n');
        }
        return sb.toString();
    }

    /** The one rule everything hangs on: only this user's rows, never someone else's. */
    private Task loadOwned(Long id, User owner) {
        return tasks.findByIdAndOwnerAndDeletedAtIsNull(id, owner)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found"));
    }

    private Project resolveProject(User owner, Long projectId) {
        if (projectId == null) {
            return null;
        }
        return projects.findByIdAndOwner(projectId, owner)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Project not found"));
    }

    private Set<String> normalizeTags(Set<String> tags) {
        if (tags == null) {
            return new TreeSet<>();
        }
        if (tags.size() > 20) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At most 20 tags per task");
        }
        return tags.stream()
                .map(tag -> tag == null ? "" : tag.trim().toLowerCase())
                .filter(tag -> !tag.isEmpty())
                .peek(tag -> {
                    if (tag.length() > 30) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                                "Tags are max 30 chars: " + tag);
                    }
                })
                .collect(Collectors.toCollection(TreeSet::new));
    }

    /** RFC-4180 escaping: wrap in quotes if the field contains , " or newline. */
    private String esc(Object value) {
        if (value == null) {
            return "";
        }
        String s = String.valueOf(value);
        if (s.contains(",") || s.contains("\"") || s.contains("\n")) {
            s = "\"" + s.replace("\"", "\"\"") + "\"";
        }
        return s;
    }

    /** Composes the WHERE clause from whichever filters the request actually sent. */
    private Specification<Task> buildSpec(User owner, TaskQuery q) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.equal(root.get("owner"), owner));
            p.add(q.includeTrash()
                    ? cb.isNotNull(root.get("deletedAt"))
                    : cb.isNull(root.get("deletedAt")));
            if (q.status() != null) p.add(cb.equal(root.get("status"), q.status()));
            if (q.priority() != null) p.add(cb.equal(root.get("priority"), q.priority()));
            if (q.projectId() != null) p.add(cb.equal(root.get("project").get("id"), q.projectId()));
            if (q.tag() != null && !q.tag().isBlank()) {
                p.add(cb.isMember(q.tag().trim().toLowerCase(), root.get("tags")));
            }
            if (q.dueBefore() != null) p.add(cb.lessThanOrEqualTo(root.get("dueDate"), q.dueBefore()));
            if (q.dueAfter() != null) p.add(cb.greaterThanOrEqualTo(root.get("dueDate"), q.dueAfter()));
            if (q.overdue()) {
                // overdue = has a due date, it is already past (UTC), and not DONE.
                // Null dueDate rows drop out of the < comparison on their own.
                LocalDate today = LocalDate.now(ZoneOffset.UTC);
                p.add(cb.and(
                        cb.lessThan(root.get("dueDate"), today),
                        cb.notEqual(root.get("status"), TaskStatus.DONE)));
            }
            if (q.q() != null && !q.q().isBlank()) {
                String like = "%" + q.q().toLowerCase() + "%";
                p.add(cb.or(
                        cb.like(cb.lower(root.get("title")), like),
                        cb.like(cb.lower(root.get("description")), like),
                        cb.like(cb.lower(root.get("notes")), like)));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };
    }

    private TaskView toView(Task t) {
        return new TaskView(
                t.getId(), t.getTitle(), t.getDescription(), t.getStatus(), t.getPriority(),
                t.getStartDate(), t.getDueDate(), t.getNotes(),
                new TreeSet<>(t.getTags()),
                t.getProject() != null ? t.getProject().getId() : null,
                t.getProject() != null ? t.getProject().getName() : null,
                t.getDisplayOrder(), t.getCompletedAt(), t.getDeletedAt(),
                t.getCreatedAt(), t.getUpdatedAt());
    }
}
