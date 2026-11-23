package com.taskmanager.task.dto;

import com.taskmanager.task.Priority;
import com.taskmanager.task.TaskStatus;
import java.time.LocalDate;

/** All list filters. includeTrash=false hides soft-deleted rows. */
public record TaskQuery(String q, TaskStatus status, Priority priority, Long projectId,
                        String tag, LocalDate dueBefore, LocalDate dueAfter,
                        boolean includeTrash, boolean overdue) {
}
