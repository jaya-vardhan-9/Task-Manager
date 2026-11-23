package com.taskmanager.stats;

import com.taskmanager.shared.SecurityUtils;
import com.taskmanager.user.User;
import com.taskmanager.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/stats")
public class StatsController {

    private final StatsService service;
    private final UserRepository users;

    public StatsController(StatsService service, UserRepository users) {
        this.service = service;
        this.users = users;
    }

    @GetMapping("/overview")
    public StatsService.Overview overview() {
        return service.overview(currentUser());
    }

    @GetMapping("/series")
    public List<StatsService.DayCount> series(@RequestParam(defaultValue = "7") int days) {
        if (days < 1 || days > 90) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "days must be 1..90");
        }
        return service.series(currentUser(), days);
    }

    private User currentUser() {
        return SecurityUtils.currentUser(users);
    }
}
