package com.taskmanager.task.dto;

import com.taskmanager.task.Priority;
import com.taskmanager.task.TaskStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.Set;

public record CreateTaskRequest(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 2000) String description,
        TaskStatus status,
        Priority priority,
        LocalDate startDate,
        LocalDate dueDate,
        @Size(max = 2000) String notes,
        Long projectId,
        @Size(max = 20) Set<@Size(max = 30) String> tags,
        Integer displayOrder) {
}
