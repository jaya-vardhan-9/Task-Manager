package com.taskmanager.project;

import com.taskmanager.user.User;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProjectRepository extends JpaRepository<Project, Long> {

    List<Project> findByOwner(User owner);

    Optional<Project> findByIdAndOwner(Long id, User owner);

    boolean existsByOwnerAndNameIgnoreCase(User owner, String name);
}
