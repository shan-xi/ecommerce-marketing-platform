package com.example.marketingplatform.member.application;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailParseException;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.lang.reflect.Method;
import java.net.ConnectException;
import java.net.NoRouteToHostException;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Base64;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.HexFormat;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

@Service
public class PasswordResetEmailOutboxService {
    private static final Logger log = LoggerFactory.getLogger(PasswordResetEmailOutboxService.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int MAX_ATTEMPTS = 5;

    private final NamedParameterJdbcTemplate jdbc;
    private final JavaMailSender mail;
    private final MeterRegistry metrics;
    private final String from;
    private final String baseUrl;
    private final int ttl;
    private final SecretKeySpec key;
    private final AtomicBoolean workerRunning = new AtomicBoolean(false);
    private final AtomicLong lastCompletedPollAt = new AtomicLong();

    public PasswordResetEmailOutboxService(
            NamedParameterJdbcTemplate jdbc,
            ObjectProvider<JavaMailSender> mailProvider,
            ObjectProvider<MeterRegistry> metricsProvider,
            @Value("${MAIL_FROM:}") String from,
            @Value("${APP_PUBLIC_BASE_URL:http://localhost:5173}") String baseUrl,
            @Value("${PASSWORD_RESET_TOKEN_TTL_MINUTES:30}") int ttl,
            @Value("${PASSWORD_RESET_EMAIL_ENCRYPTION_KEY:local-dev-key-change-before-production}") String encryptionKey,
            @Value("${spring.profiles.active:}") String activeProfiles) {
        this.jdbc = jdbc;
        this.mail = mailProvider.getIfAvailable();
        this.metrics = metricsProvider.getIfAvailable();
        this.from = from;
        this.baseUrl = baseUrl.replaceAll("/+$", "");
        this.ttl = Math.max(5, Math.min(ttl, 120));
        try {
            this.key = new SecretKeySpec(MessageDigest.getInstance("SHA-256")
                    .digest(encryptionKey.getBytes(StandardCharsets.UTF_8)), "AES");
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
        boolean production = Arrays.stream(Objects.toString(activeProfiles, "").split(","))
                .anyMatch(profile -> "prod".equalsIgnoreCase(profile.trim()) || "production".equalsIgnoreCase(profile.trim()));
        if ("local-dev-key-change-before-production".equals(encryptionKey)) {
            if (production) throw new IllegalStateException("PASSWORD_RESET_EMAIL_ENCRYPTION_KEY must be configured in production.");
            log.warn("Password-reset outbox uses the development encryption key; configure PASSWORD_RESET_EMAIL_ENCRYPTION_KEY in production.");
        }
        if (production && encryptionKey.length() < 32) {
            throw new IllegalStateException("PASSWORD_RESET_EMAIL_ENCRYPTION_KEY must be at least 32 characters in production.");
        }
        if (!production && encryptionKey.length() < 32) {
            log.warn("Password-reset outbox encryption key is weak; use a high-entropy 32+ character secret outside local development.");
        }
        if (this.metrics != null) {
            Gauge.builder("password.reset.email.outbox.pending", this, service -> service.countByStatus("PENDING")).register(this.metrics);
            Gauge.builder("password.reset.email.outbox.processing", this, service -> service.countByStatus("PROCESSING")).register(this.metrics);
            Gauge.builder("password.reset.email.outbox.oldest.pending.seconds", this, PasswordResetEmailOutboxService::oldestPendingAgeSeconds).register(this.metrics);
            Gauge.builder("password.reset.email.outbox.worker.running", this, service -> service.workerRunning.get() ? 1 : 0).register(this.metrics);
            Gauge.builder("password.reset.email.outbox.worker.last.completed.epoch.seconds", this,
                    service -> service.lastCompletedPollAt.get() / 1000.0).register(this.metrics);
        }
    }

    @Transactional
    public void enqueue(UUID userId, String token) {
        Instant now = Instant.now();
        jdbc.update("""
                INSERT INTO password_reset_email_jobs(id,user_id,token_ciphertext,status,attempt_count,created_at,updated_at)
                VALUES(:id,:uid,:cipher,'PENDING',0,:now,:now)
                """, Map.of("id", UUID.randomUUID(), "uid", userId, "cipher", encrypt(token), "now", Timestamp.from(now)));
    }

    @Scheduled(fixedDelayString = "${app.password-reset-email.poll-delay-ms:1500}")
    public void tick() {
        if (!workerRunning.compareAndSet(false, true)) return;
        try {
            tickOnce();
        } catch (Exception ex) {
            log.error("Password-reset email worker iteration failed (exceptionType={})", ex.getClass().getSimpleName());
        } finally {
            lastCompletedPollAt.set(System.currentTimeMillis());
            workerRunning.set(false);
        }
    }

    private void tickOnce() {
        Job job = claim();
        if (job == null) return;

        SimpleMailMessage message;
        try {
            String email = jdbc.query("SELECT email FROM users WHERE id=:id AND role='MEMBER' AND status='ACTIVE'",
                    Map.of("id", job.userId()), (row, number) -> row.getString(1)).stream().findFirst().orElse(null);
            if (email == null || from.isBlank() || mail == null) {
                finish(job.id(), "FAILED", 0, "CONFIG_OR_MEMBER_MISSING");
                return;
            }

            String token = decrypt(job.ciphertext());
            Integer activeToken = jdbc.queryForObject("""
                    SELECT count(*) FROM password_reset_tokens
                    WHERE user_id=:uid AND token_hash=:hash AND consumed_at IS NULL
                      AND revoked_at IS NULL AND expires_at>:now
                    """, Map.of("uid", job.userId(), "hash", sha256(token), "now", Timestamp.from(Instant.now())), Integer.class);
            if (activeToken == null || activeToken == 0) {
                finish(job.id(), "FAILED", 0, "TOKEN_REVOKED_OR_EXPIRED");
                return;
            }

            message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(email);
            message.setSubject("MarketFlow Password Reset");
            message.setText("Use the following link to reset your password (valid for " + ttl
                    + " minutes; it can only be used once):\n\n" + baseUrl
                    + "/member/reset-password?token=" + token
                    + "\n\nIf you did not request this action, please ignore this email.");
        } catch (Exception ex) {
            // No provider call has started, so this failure is safe to retry.
            retryKnownNotSubmitted(job, ex);
            return;
        }

        try {
            mail.send(message);
        } catch (Exception ex) {
            handleProviderFailure(job, ex);
            return;
        }

        // Provider returned successfully. Never turn a persistence error after this point into a retry.
        try {
            finish(job.id(), "SENT", 0, null);
        } catch (RuntimeException persistenceFailure) {
            log.error("Password-reset provider accepted message but job status could not be persisted (jobId={}, exceptionType={})",
                    job.id(), persistenceFailure.getClass().getSimpleName());
            try {
                finish(job.id(), "UNKNOWN", 0, "PROVIDER_ACCEPTED_STATUS_PERSISTENCE_FAILED");
            } catch (RuntimeException unknownPersistenceFailure) {
                log.error("Password-reset job remains PROCESSING after provider acceptance (jobId={}, exceptionType={})",
                        job.id(), unknownPersistenceFailure.getClass().getSimpleName());
            }
        }
    }

    private void retryKnownNotSubmitted(Job job, Exception ex) {
        int next = job.attempt();
        String status = next >= MAX_ATTEMPTS ? "FAILED" : "PENDING";
        long delay = status.equals("PENDING") ? retryDelaySeconds(next) : 0;
        try {
            finish(job.id(), status, delay, ex.getClass().getSimpleName());
        } catch (RuntimeException persistenceFailure) {
            log.error("Password-reset pre-submission failure could not be persisted (jobId={}, exceptionType={})",
                    job.id(), persistenceFailure.getClass().getSimpleName());
        }
    }

    private void handleProviderFailure(Job job, Exception ex) {
        FailureDisposition disposition = classifyProviderFailure(ex);
        int next = job.attempt();
        String status;
        long delay = 0;
        String errorType = ex.getClass().getSimpleName();
        if (disposition == FailureDisposition.KNOWN_TRANSIENT && next < MAX_ATTEMPTS) {
            status = "PENDING";
            delay = retryDelaySeconds(next);
        } else if (disposition == FailureDisposition.KNOWN_PERMANENT
                || disposition == FailureDisposition.KNOWN_TRANSIENT) {
            status = "FAILED";
        } else {
            status = "UNKNOWN";
            errorType = "AMBIGUOUS_PROVIDER_OUTCOME";
        }
        try {
            finish(job.id(), status, delay, errorType);
        } catch (RuntimeException persistenceFailure) {
            log.error("Password-reset provider failure outcome could not be persisted (jobId={}, disposition={}, exceptionType={})",
                    job.id(), disposition, persistenceFailure.getClass().getSimpleName());
        }
        log.warn("Password-reset email job provider outcome (jobId={}, outcome={}, exceptionType={}, attempt={})",
                job.id(), status, ex.getClass().getSimpleName(), next);
    }

    private static long retryDelaySeconds(int attempt) {
        return Math.min(3600, 30L * (1L << Math.min(attempt, 6)));
    }

    private static FailureDisposition classifyProviderFailure(Throwable error) {
        if (hasCause(error, MailAuthenticationException.class)
                || hasCause(error, MailParseException.class)
                || hasCause(error, MailPreparationException.class)) {
            return FailureDisposition.KNOWN_PERMANENT;
        }
        Integer smtpCode = findSmtpReturnCode(error);
        if (smtpCode != null && smtpCode >= 400 && smtpCode < 500) return FailureDisposition.KNOWN_TRANSIENT;
        if (smtpCode != null && smtpCode >= 500 && smtpCode < 600) return FailureDisposition.KNOWN_PERMANENT;
        if (hasCause(error, ConnectException.class)
                || hasCause(error, UnknownHostException.class)
                || hasCause(error, NoRouteToHostException.class)) {
            return FailureDisposition.KNOWN_TRANSIENT;
        }
        // Timeouts, connection resets after submission begins, and unknown provider errors are ambiguous.
        return FailureDisposition.AMBIGUOUS;
    }

    private static boolean hasCause(Throwable error, Class<? extends Throwable> type) {
        Set<Throwable> seen = Collections.newSetFromMap(new IdentityHashMap<>());
        for (Throwable current = error; current != null && seen.add(current); current = current.getCause()) {
            if (type.isInstance(current)) return true;
        }
        return false;
    }

    /** Angus/Jakarta SMTP exceptions expose getReturnCode(); reflection avoids binding to one mail provider. */
    private static Integer findSmtpReturnCode(Throwable error) {
        Set<Throwable> seen = Collections.newSetFromMap(new IdentityHashMap<>());
        Deque<Throwable> pending = new ArrayDeque<>();
        if (error != null) pending.add(error);
        while (!pending.isEmpty()) {
            Throwable current = pending.removeFirst();
            if (!seen.add(current)) continue;
            try {
                Method method = current.getClass().getMethod("getReturnCode");
                Object value = method.invoke(current);
                if (value instanceof Number number) return number.intValue();
            } catch (ReflectiveOperationException ignored) {
                // Not an SMTP response exception.
            }
            if (current.getCause() != null && !seen.contains(current.getCause())) pending.addLast(current.getCause());
            try {
                Method next = current.getClass().getMethod("getNextException");
                Object value = next.invoke(current);
                if (value instanceof Throwable nested && !seen.contains(nested)) pending.addLast(nested);
            } catch (ReflectiveOperationException ignored) {
                // Not a Jakarta MessagingException.
            }
        }
        return null;
    }

    @PostConstruct
    public void recoverOnStartup() {
        recover();
    }

    /** A PROCESSING job may already have reached SMTP; recovery must not automatically resend it. */
    @Transactional
    public void recover() {
        Instant now = Instant.now();
        jdbc.update("""
                UPDATE password_reset_email_jobs
                SET status='UNKNOWN', token_ciphertext='', next_attempt_at=NULL,
                    last_error_type='PROCESSING_INTERRUPTED_OUTCOME_UNKNOWN',
                    completed_at=:now, updated_at=:now
                WHERE status='PROCESSING'
                """, Map.of("now", Timestamp.from(now)));
    }

    @Transactional
    public Job claim() {
        return jdbc.query("""
                WITH picked AS (
                    SELECT id FROM password_reset_email_jobs
                    WHERE status='PENDING' AND (next_attempt_at IS NULL OR next_attempt_at<=:now)
                    ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED
                )
                UPDATE password_reset_email_jobs j
                SET status='PROCESSING',attempt_count=j.attempt_count+1,updated_at=:now
                FROM picked WHERE j.id=picked.id
                RETURNING j.id,j.user_id,j.token_ciphertext,j.attempt_count
                """, Map.of("now", Timestamp.from(Instant.now())),
                (row, number) -> new Job(row.getObject(1, UUID.class), row.getObject(2, UUID.class), row.getString(3), row.getInt(4)))
                .stream().findFirst().orElse(null);
    }

    @Transactional
    public void finish(UUID id, String status, long delay, String error) {
        Instant now = Instant.now();
        MapSqlParameterSource parameters = new MapSqlParameterSource()
                .addValue("status", status)
                .addValue("next", delay == 0 ? null : OffsetDateTime.ofInstant(now.plusSeconds(delay), ZoneOffset.UTC), java.sql.Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("error", error == null ? "" : error)
                .addValue("now", Timestamp.from(now))
                .addValue("id", id);
        jdbc.update("""
                UPDATE password_reset_email_jobs
                SET status=:status,next_attempt_at=:next,last_error_type=:error,updated_at=:now,
                    completed_at=CASE WHEN :status IN ('SENT','FAILED','UNKNOWN')
                                      THEN CAST(:now AS TIMESTAMPTZ) ELSE NULL::TIMESTAMPTZ END,
                    token_ciphertext=CASE WHEN :status IN ('SENT','FAILED','UNKNOWN') THEN '' ELSE token_ciphertext END
                WHERE id=:id
                """, parameters);
        if (metrics != null) {
            String outcome = switch (status) {
                case "PENDING" -> "retry";
                case "SENT" -> "sent";
                case "FAILED" -> "failed";
                case "UNKNOWN" -> "unknown";
                default -> "other";
            };
            try {
                metrics.counter("password.reset.email.outbox.transitions", "outcome", outcome).increment();
            } catch (RuntimeException metricFailure) {
                log.warn("Password-reset outbox metric could not be recorded (exceptionType={})", metricFailure.getClass().getSimpleName());
            }
        }
    }

    private double countByStatus(String status) {
        try {
            Integer count = jdbc.getJdbcTemplate().queryForObject(
                    "SELECT count(*) FROM password_reset_email_jobs WHERE status=?", Integer.class, status);
            return count == null ? 0 : count;
        } catch (Exception ex) {
            return 0;
        }
    }

    private double oldestPendingAgeSeconds() {
        try {
            Timestamp oldest = jdbc.getJdbcTemplate().query(
                    "SELECT min(created_at) FROM password_reset_email_jobs WHERE status='PENDING'",
                    result -> result.next() ? result.getTimestamp(1) : null);
            return oldest == null ? 0 : Math.max(0, java.time.Duration.between(oldest.toInstant(), Instant.now()).toSeconds());
        } catch (Exception ex) {
            return 0;
        }
    }

    private static String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    private String encrypt(String plain) {
        try {
            byte[] iv = new byte[12];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, iv));
            byte[] encrypted = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(iv) + ":" + Base64.getEncoder().encodeToString(encrypted);
        } catch (Exception ex) {
            throw new IllegalStateException("Could not protect reset-token delivery payload.", ex);
        }
    }

    private String decrypt(String value) {
        try {
            String[] parts = value.split(":", 2);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, Base64.getDecoder().decode(parts[0])));
            return new String(cipher.doFinal(Base64.getDecoder().decode(parts[1])), StandardCharsets.UTF_8);
        } catch (Exception ex) {
            throw new IllegalStateException("Could not decrypt reset-token delivery payload.", ex);
        }
    }

    private enum FailureDisposition { KNOWN_TRANSIENT, KNOWN_PERMANENT, AMBIGUOUS }
    public record Job(UUID id, UUID userId, String ciphertext, int attempt) { }
}
