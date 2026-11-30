package com.example.marketingplatform.member.application;

import org.springframework.beans.factory.annotation.Value;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;

@Service
public class MemberAuthService {
    private static final Logger log = LoggerFactory.getLogger(MemberAuthService.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final NamedParameterJdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final PasswordResetEmailOutboxService resetOutbox;
    private final String mailFrom;
    private final int tokenTtl;

    public MemberAuthService(NamedParameterJdbcTemplate jdbc, PasswordEncoder passwords,
            PasswordResetEmailOutboxService resetOutbox,
            @Value("${MAIL_FROM:}") String mailFrom,
            @Value("${PASSWORD_RESET_TOKEN_TTL_MINUTES:30}") int tokenTtl) {
        this.jdbc = jdbc;
        this.passwords = passwords;
        this.resetOutbox = resetOutbox;
        this.mailFrom = mailFrom;
        this.tokenTtl = Math.max(5, Math.min(tokenTtl, 120));
        if (mailFrom.isBlank()) log.warn("Password reset email is disabled: SMTP sender configuration is incomplete.");
    }

    @Transactional
    public Map<String, Object> register(String email, String name, String rawPassword) {
        Instant now = Instant.now();
        UUID userId = UUID.randomUUID();
        UUID memberId = UUID.randomUUID();
        try {
            jdbc.update("INSERT INTO users(id,email,password_hash,role,status,created_at,updated_at) VALUES(:id,:email,:hash,'MEMBER','ACTIVE',:now,:now)",
                    Map.of("id", userId, "email", email, "hash", passwords.encode(rawPassword), "now", Timestamp.from(now)));
            jdbc.update("INSERT INTO members(id,user_id,display_name,registered_at,membership_tier,order_count,total_spending,created_at,updated_at) VALUES(:id,:uid,:name,:now,'STANDARD',0,0,:now,:now)",
                    Map.of("id", memberId, "uid", userId, "name", name, "now", Timestamp.from(now)));
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "EMAIL_ALREADY_REGISTERED");
        }
        return Map.of("data", Map.of("userId", userId, "memberId", memberId, "email", email,
                "displayName", name, "role", "MEMBER", "status", "ACTIVE"));
    }

    @Transactional
    public Map<String, Object> requestReset(String email) {
        var rows = jdbc.query("SELECT id FROM users WHERE lower(btrim(email))=:email AND role='MEMBER' AND status='ACTIVE'",
                Map.of("email", email), (rs, n) -> rs.getObject(1, UUID.class));
        if (!rows.isEmpty() && !mailFrom.isBlank()) {
            UUID userId = rows.get(0);
            String token = randomToken();
            Instant now = Instant.now();
            jdbc.update("UPDATE password_reset_tokens SET revoked_at=:now WHERE user_id=:uid AND consumed_at IS NULL AND revoked_at IS NULL",
                    Map.of("now", Timestamp.from(now), "uid", userId));
            jdbc.update("INSERT INTO password_reset_tokens(id,user_id,token_hash,created_at,expires_at) VALUES(:id,:uid,:hash,:now,:expires)",
                    Map.of("id", UUID.randomUUID(), "uid", userId, "hash", sha256(token), "now", Timestamp.from(now),
                            "expires", Timestamp.from(now.plus(tokenTtl, ChronoUnit.MINUTES))));
            resetOutbox.enqueue(userId, token);
        }
        return Map.of("data", Map.of("message",
                "If this email belongs to an eligible member account, a password reset link will be sent."));
    }

    @Transactional
    public void confirmReset(String rawToken, String newPassword) {
        String hash = sha256(rawToken);
        Instant now = Instant.now();
        var rows = jdbc.query("SELECT id,user_id FROM password_reset_tokens WHERE token_hash=:hash AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>:now FOR UPDATE",
                Map.of("hash", hash, "now", Timestamp.from(now)),
                (rs, n) -> Map.of("id", rs.getObject("id", UUID.class), "userId", rs.getObject("user_id", UUID.class)));
        if (rows.isEmpty()) throw resetInvalid();
        UUID tokenId = (UUID) rows.get(0).get("id");
        UUID userId = (UUID) rows.get(0).get("userId");
        int changed = jdbc.update("UPDATE users SET password_hash=:password,token_version=token_version+1,updated_at=:now WHERE id=:uid AND role='MEMBER' AND status='ACTIVE'",
                Map.of("password", passwords.encode(newPassword), "now", Timestamp.from(now), "uid", userId));
        if (changed != 1) throw resetInvalid();
        jdbc.update("UPDATE password_reset_tokens SET consumed_at=:now WHERE id=:id",
                Map.of("now", Timestamp.from(now), "id", tokenId));
        jdbc.update("UPDATE password_reset_tokens SET revoked_at=:now WHERE user_id=:uid AND id<>:id AND consumed_at IS NULL AND revoked_at IS NULL",
                Map.of("now", Timestamp.from(now), "uid", userId, "id", tokenId));
        jdbc.update("UPDATE refresh_token_sessions SET revoked_at=:now WHERE user_id=:uid AND revoked_at IS NULL",
                Map.of("now", Timestamp.from(now), "uid", userId));
    }

    private String randomToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    private ResponseStatusException resetInvalid() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "PASSWORD_RESET_INVALID");
    }
}
