package com.taskmanager.task.dto;

import com.taskmanager.task.Priority;
import com.taskmanager.task.TaskStatus;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.Set;

/** PATCH body: null means "leave unchanged"; projectId 0 means "remove from folder". */
public record UpdateTaskRequest(
        @Size(max = 200) String title,
        @Size(max = 2000) String description,
        TaskStatus status,
        Priority priority,
        LocalDate startDate,
        LocalDate dueDate,
        @Size(max = 2000) String notes,
        Integer displayOrder,
        @Size(max = 20) Set<@Size(max = 30) String> tags,
        Long projectId) {
}
