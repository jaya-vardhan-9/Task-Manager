package com.taskmanager.task;

import com.taskmanager.shared.SecurityUtils;
import com.taskmanager.user.User;
import com.taskmanager.user.UserRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Tags live on tasks; this endpoint just lists the distinct ones you use. */
@RestController
@RequestMapping("/api/tags")
public class TagController {

    private final TaskService tasks;
    private final UserRepository users;

    public TagController(TaskService tasks, UserRepository users) {
        this.tasks = tasks;
        this.users = users;
    }

    @GetMapping
    public List<String> list() {
        return tasks.distinctTags(currentUser());
    }

    private User currentUser() {
        return SecurityUtils.currentUser(users);
    }
}
