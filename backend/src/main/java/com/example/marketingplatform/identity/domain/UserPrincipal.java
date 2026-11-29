package com.example.marketingplatform.identity.domain;

import java.util.UUID;

public record UserPrincipal(UUID userId, String role, int tokenVersion) {
    public UserPrincipal(UUID userId, String role) { this(userId, role, 0); }
}
