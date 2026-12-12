package com.cricmate.users;

import com.cricmate.common.Enums.RoleName;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Set;

public final class UserDtos {
    private UserDtos() {}

    public record UserResponse(
            Long id,
            String fullName,
            String email,
            String phone,
            String profileImageUrl,
            boolean active,
            List<String> roles,
            Instant createdAt
    ) {
        public static UserResponse from(User u) {
            return new UserResponse(
                    u.getId(),
                    u.getFullName(),
                    u.getEmail(),
                    u.getPhone(),
                    u.getProfileImageUrl(),
                    u.isActive(),
                    u.getRoles().stream().map(r -> r.getName().name()).sorted().toList(),
                    u.getCreatedAt()
            );
        }
    }

    public record UpdateProfileRequest(
            @NotBlank @Size(max = 120) String fullName,
            @Size(max = 30) String phone,
            @Size(max = 500) String profileImageUrl
    ) {}

    public record AssignRolesRequest(
            @NotEmpty Set<RoleName> roles
    ) {}

    public record UpdateStatusRequest(boolean active) {}
}

