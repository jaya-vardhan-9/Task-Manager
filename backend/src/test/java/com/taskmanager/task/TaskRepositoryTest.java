package com.taskmanager.task;

import static org.assertj.core.api.Assertions.assertThat;

import com.taskmanager.user.User;
import com.taskmanager.user.UserRepository;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.data.domain.Sort;

/**
 * Proves the two properties the whole app depends on:
 * 1. queries are owner-scoped (user A never sees user B's rows)
 * 2. soft delete really hides rows (deletedAt set => not returned)
 */
@DataJpaTest
class TaskRepositoryTest {

    @Autowired
    private TaskRepository tasks;

    @Autowired
    private UserRepository users;

    @Test
    void ownerSeesOnlyOwnsTasksAndTrashIsHidden() {
        User alice = new User();
        alice.setEmail("alice@example.com");
        alice.setPassword("hash-a");
        users.save(alice);

        User bob = new User();
        bob.setEmail("bob@example.com");
        bob.setPassword("hash-b");
        users.save(bob);

        Task mine = new Task();
        mine.setOwner(alice);
        mine.setTitle("Ship v1");
        mine.setStatus(TaskStatus.TODO);
        mine.setTags(Set.of("work", "urgent"));
        tasks.save(mine);

        Task bobs = new Task();
        bobs.setOwner(bob);
        bobs.setTitle("Not yours");
        bobs.setStatus(TaskStatus.TODO);
        tasks.save(bobs);

        // Alice's list must contain only her task
        List<Task> aliceTasks = tasks.findByOwnerAndDeletedAtIsNull(alice, Sort.by("displayOrder"));
        assertThat(aliceTasks).hasSize(1);
        assertThat(aliceTasks.get(0).getTitle()).isEqualTo("Ship v1");
        assertThat(aliceTasks.get(0).getTags()).contains("work", "urgent");

        // Bob must not be able to fetch Alice's row by id
        assertThat(tasks.findByIdAndOwnerAndDeletedAtIsNull(mine.getId(), bob)).isEmpty();

        // Soft delete: set deletedAt, row disappears from the list
        mine.setDeletedAt(Instant.now());
        tasks.save(mine);
        assertThat(tasks.findByOwnerAndDeletedAtIsNull(alice, Sort.by("displayOrder"))).isEmpty();
        assertThat(tasks.countByOwnerAndDeletedAtIsNull(alice)).isEqualTo(0);

        // ...but it is NOT gone from the DB (trash can restore it)
        assertThat(tasks.findById(mine.getId())).isPresent();
    }
}
