package com.cricmate.users;

import com.cricmate.auth.SecurityUtils;
import com.cricmate.common.ApiResponse;
import com.cricmate.common.Enums.RoleName;
import com.cricmate.common.PageResponse;
import com.cricmate.users.UserDtos.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
@Tag(name = "Users", description = "User profile and admin role management")
public class UserController {
    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user profile")
    public ResponseEntity<ApiResponse<UserResponse>> getMe() {
        return ResponseEntity.ok(ApiResponse.ok(userService.getProfile(SecurityUtils.currentUserId())));
    }

    @PutMapping("/me")
    @Operation(summary = "Update current authenticated user profile")
    public ResponseEntity<ApiResponse<UserResponse>> updateMe(@Valid @RequestBody UpdateProfileRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Profile updated",
                userService.updateProfile(SecurityUtils.currentUserId(), req)));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List all users (ADMIN only)")
    public ResponseEntity<ApiResponse<PageResponse<UserResponse>>> listUsers(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                userService.listUsers(search, PageRequest.of(page, size, Sort.by("id").descending()))));
    }

    @GetMapping("/by-role/{roleName}")
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @Operation(summary = "List active users by role (e.g., ROLE_SCORER)")
    public ResponseEntity<ApiResponse<List<UserResponse>>> listByRole(@PathVariable RoleName roleName) {
        return ResponseEntity.ok(ApiResponse.ok(userService.listByRole(roleName)));
    }

    @PutMapping("/{id}/roles")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Assign roles to a user (ADMIN only)")
    public ResponseEntity<ApiResponse<UserResponse>> assignRoles(
            @PathVariable Long id,
            @Valid @RequestBody AssignRolesRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Roles updated",
                userService.assignRoles(SecurityUtils.currentUserId(), id, req)));
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Activate or deactivate a user (ADMIN only)")
    public ResponseEntity<ApiResponse<UserResponse>> updateStatus(
            @PathVariable Long id,
            @RequestBody UpdateStatusRequest req) {
        return ResponseEntity.ok(ApiResponse.ok("Status updated",
                userService.updateStatus(SecurityUtils.currentUserId(), id, req.active())));
    }
}

