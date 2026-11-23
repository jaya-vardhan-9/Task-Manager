package com.taskmanager.task.dto;

import com.taskmanager.task.Priority;
import com.taskmanager.task.TaskStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;

/** What the API returns for a task - never the entity itself. */
public record TaskView(Long id, String title, String description, TaskStatus status,
                       Priority priority, LocalDate startDate, LocalDate dueDate,
                       String notes, Set<String> tags, Long projectId, String projectName,
                       int displayOrder, Instant completedAt, Instant deletedAt,
                       Instant createdAt, Instant updatedAt) {
}
