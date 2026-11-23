package com.taskmanager.task.dto;

import java.util.List;

/** Paginated task list - the React app renders exactly this shape. */
public record TaskPage(List<TaskView> content, int page, int size,
                       long totalElements, int totalPages) {
}
