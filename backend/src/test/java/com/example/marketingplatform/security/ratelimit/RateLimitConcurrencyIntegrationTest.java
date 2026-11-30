package com.example.marketingplatform.security.ratelimit;

import com.example.marketingplatform.AbstractPostgresIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.time.Instant;
import java.sql.Timestamp;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
class RateLimitConcurrencyIntegrationTest extends AbstractPostgresIntegrationTest {
    @Autowired RateLimitService rateLimits;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactionManager;


    @Test
    void fixedWindowRolloverResetsCountAndExpiredBucketsAreCleaned() {
        String scope = "window-rollover-test";
        String subject = "subject-" + UUID.randomUUID();
        String bucketKey = RateLimitService.hash(scope + ":" + subject);
        String expiredKey = RateLimitService.hash("expired-test:" + UUID.randomUUID());
        long now = Instant.now().getEpochSecond();
        long currentWindow = now - (now % 3600);
        jdbc.update("INSERT INTO security_rate_limit_buckets(bucket_key,window_start,count,expires_at) VALUES(?,?,?,?)",
                bucketKey, currentWindow - 3600, 99, Timestamp.from(Instant.now().plusSeconds(3600)));

        try {
            rateLimits.check(scope, subject, 1, 3600);
            assertThat(jdbc.queryForObject("SELECT count FROM security_rate_limit_buckets WHERE bucket_key=?", Integer.class, bucketKey)).isEqualTo(1);

            jdbc.update("INSERT INTO security_rate_limit_buckets(bucket_key,window_start,count,expires_at) VALUES(?,?,?,?)",
                    expiredKey, currentWindow - 7200, 1, Timestamp.from(Instant.now().minusSeconds(1)));
            rateLimits.cleanupExpiredBuckets();
            assertThat(jdbc.queryForObject("SELECT count(*) FROM security_rate_limit_buckets WHERE bucket_key=?", Integer.class, expiredKey)).isZero();
        } finally {
            jdbc.update("DELETE FROM security_rate_limit_buckets WHERE bucket_key IN (?,?)", bucketKey, expiredKey);
        }
    }


    @Test
    void persistedBucketSurvivesServiceRecreationAndStillThrottles() {
        String scope = "restart-persistence-test";
        String subject = "subject-" + UUID.randomUUID();
        String bucketKey = RateLimitService.hash(scope + ":" + subject);
        RateLimitService firstInstance = new RateLimitService(
                new org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate(jdbc.getDataSource()), "");
        RateLimitService restartedInstance = new RateLimitService(
                new org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate(jdbc.getDataSource()), "");
        try {
            firstInstance.check(scope, subject, 1, 3600);
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> restartedInstance.check(scope, subject, 1, 3600))
                    .isInstanceOf(RateLimitExceededException.class);
        } finally {
            jdbc.update("DELETE FROM security_rate_limit_buckets WHERE bucket_key = ?", bucketKey);
        }
    }

    @Test
    void rateLimitBucketCommitsEvenWhenCallingBusinessTransactionRollsBack() {
        String scope = "requires-new-transaction-test";
        String subject = "subject-" + UUID.randomUUID();
        String bucketKey = RateLimitService.hash(scope + ":" + subject);
        TransactionTemplate transaction = new TransactionTemplate(transactionManager);

        try {
            transaction.executeWithoutResult(status -> {
                rateLimits.check(scope, subject, 5, 3600);
                status.setRollbackOnly();
            });

            assertThat(jdbc.queryForObject(
                    "SELECT count FROM security_rate_limit_buckets WHERE bucket_key = ?",
                    Integer.class, bucketKey)).isEqualTo(1);
        } finally {
            jdbc.update("DELETE FROM security_rate_limit_buckets WHERE bucket_key = ?", bucketKey);
        }
    }

    @Test
    void clientIpDimensionThrottlesAtTheConfiguredLimit() {
        String scope = "login-ip";
        String subject = "198.51.100." + (100 + Math.abs(UUID.randomUUID().hashCode() % 100));
        String bucketKey = RateLimitService.hash(scope + ":" + subject);
        try {
            for (int attempt = 0; attempt < 30; attempt++) {
                rateLimits.check(scope, subject, 30, 900);
            }
            org.assertj.core.api.Assertions.assertThatThrownBy(() -> rateLimits.check(scope, subject, 30, 900))
                    .isInstanceOf(RateLimitExceededException.class);
        } finally {
            jdbc.update("DELETE FROM security_rate_limit_buckets WHERE bucket_key = ?", bucketKey);
        }
    }

    @Test
    void concurrentCallsAcrossIndependentServiceInstancesShareOneAtomicLimit() throws Exception {
        String scope = "concurrent-test";
        String subject = "subject-" + UUID.randomUUID();
        String bucketKey = RateLimitService.hash(scope + ":" + subject);
        int limit = 7;
        int requests = 32;
        AtomicInteger allowed = new AtomicInteger();
        AtomicInteger throttled = new AtomicInteger();
        CountDownLatch ready = new CountDownLatch(16);
        CountDownLatch start = new CountDownLatch(1);
        RateLimitService secondInstance = new RateLimitService(
                new org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate(jdbc.getDataSource()), "");

        try (var executor = Executors.newFixedThreadPool(16)) {
            List<java.util.concurrent.Future<?>> futures = new ArrayList<>();
            for (int i = 0; i < requests; i++) {
                final RateLimitService instance = i % 2 == 0 ? rateLimits : secondInstance;
                futures.add(executor.submit(() -> {
                    ready.countDown();
                    start.await();
                    try {
                        instance.check(scope, subject, limit, 3600);
                        allowed.incrementAndGet();
                    } catch (RateLimitExceededException expected) {
                        throttled.incrementAndGet();
                    }
                    return null;
                }));
            }
            ready.await();
            start.countDown();
            for (var future : futures) future.get();
        } finally {
            jdbc.update("DELETE FROM security_rate_limit_buckets WHERE bucket_key = ?", bucketKey);
        }

        assertThat(allowed.get()).isEqualTo(limit);
        assertThat(throttled.get()).isEqualTo(requests - limit);
    }
}
