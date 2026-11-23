package com.taskmanager.task;

import com.taskmanager.project.Project;
import com.taskmanager.user.User;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TaskRepository extends JpaRepository<Task, Long>,
        JpaSpecificationExecutor<Task> {

    List<Task> findByOwnerAndDeletedAtIsNull(User owner, Sort sort);

    Page<Task> findByOwnerAndDeletedAtIsNull(User owner, Pageable pageable);

    Optional<Task> findByIdAndOwnerAndDeletedAtIsNull(Long id, User owner);

    Optional<Task> findByIdAndOwnerAndDeletedAtIsNotNull(Long id, User owner);

    long countByOwnerAndDeletedAtIsNull(User owner);

    long countByOwnerAndDeletedAtIsNullAndStatus(User owner, TaskStatus status);

    long countByOwnerAndDeletedAtIsNullAndStatusNot(User owner, TaskStatus status);

    long countByOwnerAndDeletedAtIsNullAndDueDateBeforeAndStatusNot(User owner,
                                                                    LocalDate dueDate,
                                                                    TaskStatus status);

    long countByOwnerAndDeletedAtNotNull(User owner);

    long countByOwnerAndCompletedAtBetween(User owner, Instant from, Instant to);

    @Query("select t.completedAt from Task t where t.owner = :owner and t.status = :status " +
            "and t.completedAt between :from and :to")
    List<Instant> findCompletedAtByOwnerAndStatusAndCompletedAtBetween(@Param("owner") User owner,
                                                                       @Param("status") TaskStatus status,
                                                                       @Param("from") Instant from,
                                                                       @Param("to") Instant to);

    List<Task> findByOwnerAndDeletedAtIsNullAndIdIn(User owner, List<Long> ids);

    List<Task> findByOwnerAndProjectAndDeletedAtIsNull(User owner, Project project);

    long countByOwnerAndProjectAndDeletedAtIsNull(User owner, Project project);
}
