package com.example.marketingplatform.security.ratelimit;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.ObjectProvider;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class RateLimitService {
    private static final Set<String> METRIC_SCOPES = Set.of(
            "login-ip", "login-account", "register-ip", "register-email",
            "reset-request-ip", "reset-request-email", "reset-confirm-ip", "reset-confirm-token");
    private final NamedParameterJdbcTemplate jdbc;
    private final List<String> trustedProxies;
    private final MeterRegistry metrics;

    @Autowired
    public RateLimitService(NamedParameterJdbcTemplate jdbc,
                            @Value("${app.security.trusted-proxies:}") String trusted,
                            ObjectProvider<MeterRegistry> metricsProvider) {
        this(jdbc, trusted, metricsProvider.getIfAvailable());
    }

    public RateLimitService(NamedParameterJdbcTemplate jdbc, String trusted) {
        this(jdbc, trusted, (MeterRegistry) null);
    }

    RateLimitService(NamedParameterJdbcTemplate jdbc, String trusted, MeterRegistry metrics) {
        this.jdbc = jdbc;
        this.metrics = metrics;
        this.trustedProxies = List.of(trusted.split(",")).stream().map(String::trim).filter(s -> !s.isBlank()).toList();
    }

    public String clientIp(HttpServletRequest request) {
        String remote=request.getRemoteAddr();
        if(remote!=null && trustedProxies.stream().anyMatch(p->matches(remote,p))) {
            String forwarded=request.getHeader("X-Forwarded-For");
            if(forwarded!=null && !forwarded.isBlank()) {
                String[] chain=forwarded.split(",");
                String candidate=remote;
                for(int i=chain.length-1;i>=0;i--) {
                    String hop=chain[i].trim();
                    if(!isIp(hop)) break;
                    if(trustedProxies.stream().anyMatch(p->matches(hop,p))) { candidate=hop; continue; }
                    candidate=hop; break;
                }
                if(isIp(candidate)) return candidate;
            }
        }
        return remote==null||remote.isBlank()?"unknown":remote;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void check(String scope, String subject, int limit, int windowSeconds) {
        if(limit<1||windowSeconds<1) throw new IllegalArgumentException("Rate limit configuration must be positive.");
        Instant now=Instant.now(); long epoch=now.getEpochSecond(); long windowStart=epoch-(epoch%windowSeconds);
        String key=hash(scope+":"+subject);
        try {
            Integer count=jdbc.queryForObject("""
                INSERT INTO security_rate_limit_buckets(bucket_key,window_start,count,expires_at)
                VALUES(:key,:window,1,:expires)
                ON CONFLICT(bucket_key) DO UPDATE SET
                  window_start=EXCLUDED.window_start,
                  count=CASE WHEN security_rate_limit_buckets.window_start=EXCLUDED.window_start THEN security_rate_limit_buckets.count+1 ELSE 1 END,
                  expires_at=EXCLUDED.expires_at
                RETURNING count
                """,Map.of("key",key,"window",windowStart,"expires",java.sql.Timestamp.from(Instant.ofEpochSecond(windowStart+windowSeconds+60))),Integer.class);
            if(count!=null && count>limit) {
                recordDecision(scope, "throttled");
                long retry=Math.max(1,windowStart+windowSeconds-epoch);
                throw new RateLimitExceededException(retry);
            }
            recordDecision(scope, "allowed");
        } catch(RateLimitExceededException ex) { throw ex; }
        catch(DataAccessException ex) {
            // Fail closed: authentication and account-recovery controls must not silently disable during storage outages.
            recordDecision(scope, "backend_unavailable");
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Security rate-limit service unavailable.");
        }
    }
    private void recordDecision(String scope, String outcome) {
        if (metrics == null) return;
        String boundedScope = METRIC_SCOPES.contains(scope) ? scope : "other";
        try {
            metrics.counter("security.rate_limit.decisions", "scope", boundedScope, "outcome", outcome).increment();
        } catch (RuntimeException ignored) {
            // Observability must never change the rate-limit decision or endpoint response.
        }
    }

    @Scheduled(fixedDelayString="${app.security.rate-limit.cleanup-ms:600000}")
    public void cleanupExpiredBuckets() { jdbc.update("DELETE FROM security_rate_limit_buckets WHERE expires_at < :now",Map.of("now",java.sql.Timestamp.from(Instant.now()))); }
    public static String hash(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch(Exception ex){throw new IllegalStateException(ex);}
    }
    private static boolean isIp(String value) { try { InetAddress.getByName(value); return value.matches("[0-9a-fA-F:.]+") && !value.contains("%"); } catch(Exception ex){return false;} }
    private static boolean matches(String address,String pattern) {
        if(pattern.equalsIgnoreCase(address)) return true;
        if(!pattern.contains("/")) return false;
        try {
            String[] parts=pattern.split("/",2); InetAddress target=InetAddress.getByName(address), network=InetAddress.getByName(parts[0]);
            int bits=Integer.parseInt(parts[1]); byte[] a=target.getAddress(),b=network.getAddress(); if(a.length!=b.length||bits<0||bits>a.length*8)return false;
            int whole=bits/8, rem=bits%8; for(int i=0;i<whole;i++)if(a[i]!=b[i])return false;
            if(rem>0){int mask=0xff<<(8-rem); if((a[whole]&mask)!=(b[whole]&mask))return false;} return true;
        } catch(Exception ex){return false;}
    }
}
