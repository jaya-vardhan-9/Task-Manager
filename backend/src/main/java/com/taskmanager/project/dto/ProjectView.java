package com.taskmanager.project.dto;

import java.time.Instant;

public record ProjectView(Long id, String name, String color, Instant createdAt,
                          long taskCount) {
}
