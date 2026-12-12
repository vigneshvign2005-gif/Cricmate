package com.cricmate.users;

import com.cricmate.common.AuditLogService;
import com.cricmate.common.Enums.RoleName;
import com.cricmate.common.PageResponse;
import com.cricmate.common.ResourceNotFoundException;
import com.cricmate.users.UserDtos.*;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class UserService {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final AuditLogService auditLogService;

    public UserService(UserRepository userRepository, RoleRepository roleRepository, AuditLogService auditLogService) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(Long userId) {
        User user = getEntity(userId);
        return UserResponse.from(user);
    }

    @Transactional
    public UserResponse updateProfile(Long userId, UpdateProfileRequest req) {
        User user = getEntity(userId);
        user.setFullName(req.fullName().trim());
        user.setPhone(req.phone());
        user.setProfileImageUrl(req.profileImageUrl());
        userRepository.save(user);
        auditLogService.log(userId, "USER_PROFILE_UPDATED", "USER", userId, "Updated profile");
        return UserResponse.from(user);
    }

    @Transactional(readOnly = true)
    public PageResponse<UserResponse> listUsers(String search, Pageable pageable) {
        var page = (search == null || search.isBlank())
                ? userRepository.findAll(pageable)
                : userRepository.findByFullNameContainingIgnoreCaseOrEmailContainingIgnoreCase(search.trim(), search.trim(), pageable);
        return PageResponse.from(page.map(UserResponse::from));
    }

    @Transactional(readOnly = true)
    public List<UserResponse> listByRole(RoleName roleName) {
        return userRepository.findActiveByRole(roleName).stream().map(UserResponse::from).toList();
    }

    @Transactional
    public UserResponse assignRoles(Long actorId, Long targetUserId, AssignRolesRequest req) {
        User target = getEntity(targetUserId);
        Set<Role> newRoles = new HashSet<>();
        for (RoleName rn : req.roles()) {
            Role role = roleRepository.findByName(rn)
                    .orElseThrow(() -> new ResourceNotFoundException("Role not found: " + rn));
            newRoles.add(role);
        }
        target.setRoles(newRoles);
        userRepository.save(target);
        auditLogService.log(actorId, "USER_ROLES_UPDATED", "USER", targetUserId, "Roles=" + req.roles());
        return UserResponse.from(target);
    }

    @Transactional
    public UserResponse updateStatus(Long actorId, Long targetUserId, boolean active) {
        User target = getEntity(targetUserId);
        target.setActive(active);
        userRepository.save(target);
        auditLogService.log(actorId, "USER_STATUS_UPDATED", "USER", targetUserId, "Active=" + active);
        return UserResponse.from(target);
    }

    public User getEntity(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
    }
}

