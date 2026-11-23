package com.taskmanager.project.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** PATCH body: null means "leave unchanged". */
public record UpdateProjectRequest(@Size(max = 80) String name,
                                   @Size(max = 7)
                                   @Pattern(regexp = "^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$",
                                           message = "color must be a hex color like #4f46e5")
                                   String color) {
}
