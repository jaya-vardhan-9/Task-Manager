package com.taskmanager.stats;

import com.taskmanager.task.TaskRepository;
import com.taskmanager.task.TaskStatus;
import com.taskmanager.user.User;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StatsService {

    private final TaskRepository tasks;

    public StatsService(TaskRepository tasks) {
        this.tasks = tasks;
    }

    @Transactional(readOnly = true)
    public Overview overview(User owner) {
        Instant weekStart = LocalDate.now(ZoneOffset.UTC)
                .minusDays(LocalDate.now(ZoneOffset.UTC).getDayOfWeek().getValue() - 1)
                .atStartOfDay(ZoneOffset.UTC).toInstant();
        return new Overview(
                tasks.countByOwnerAndDeletedAtIsNullAndStatusNot(owner, TaskStatus.DONE),
                tasks.countByOwnerAndDeletedAtIsNullAndDueDateBeforeAndStatusNot(
                        owner, LocalDate.now(ZoneOffset.UTC), TaskStatus.DONE),
                tasks.countByOwnerAndCompletedAtBetween(owner, weekStart, Instant.now()),
                tasks.countByOwnerAndDeletedAtIsNull(owner),
                tasks.countByOwnerAndDeletedAtNotNull(owner));
    }

    /** One bucket per day for the last `days` days (zero-filled), UTC. */
    @Transactional(readOnly = true)
    public List<DayCount> series(User owner, int days) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        Instant from = today.minusDays(days - 1L).atStartOfDay(ZoneOffset.UTC).toInstant();
        Map<LocalDate, Long> counts = tasks
                .findCompletedAtByOwnerAndStatusAndCompletedAtBetween(owner, TaskStatus.DONE, from, Instant.now())
                .stream()
                .collect(Collectors.groupingBy(
                        instant -> LocalDate.ofInstant(instant, ZoneOffset.UTC),
                        Collectors.counting()));
        return IntStream.rangeClosed(1, days)
                .mapToObj(i -> today.minusDays(days - i))
                .map(d -> new DayCount(d, counts.getOrDefault(d, 0L)))
                .toList();
    }

    public record Overview(long active, long overdue, long doneThisWeek, long total, long trashed) {
    }

    public record DayCount(LocalDate date, long completed) {
    }
}
