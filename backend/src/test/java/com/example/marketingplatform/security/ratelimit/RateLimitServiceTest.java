package com.example.marketingplatform.security.ratelimit;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.web.server.ResponseStatusException;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import java.util.Map;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.junit.jupiter.api.Assertions.*;

class RateLimitServiceTest {
    @Test void databaseFailureFailsClosedWithServiceUnavailable() {
        NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
        when(jdbc.queryForObject(anyString(), any(Map.class), eq(Integer.class)))
                .thenThrow(new DataAccessResourceFailureException("database unavailable"));
        RateLimitService service = new RateLimitService(jdbc, "");

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.check("login-account", "hashed-account-key", 10, 900));

        assertEquals(503, exception.getStatusCode().value());
    }


    @Test void rateLimitMetricsUseOnlyBoundedScopeAndOutcomeLabels() {
        NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
        when(jdbc.queryForObject(anyString(), any(Map.class), eq(Integer.class))).thenReturn(1);
        SimpleMeterRegistry metrics = new SimpleMeterRegistry();
        RateLimitService service = new RateLimitService(jdbc, "", metrics);

        service.check("untrusted-scope", "member@example.test", 5, 900);

        assertEquals(1.0, metrics.get("security.rate_limit.decisions")
                .tag("scope", "other").tag("outcome", "allowed").counter().count());
        assertTrue(metrics.getMeters().stream().noneMatch(meter -> meter.getId().getTags().stream()
                .anyMatch(tag -> tag.getValue().contains("member@example.test"))));
    }

    @Test void retryAfterHeaderIsReturnedForThrottledRequests() {
        RateLimitExceededException exception=new RateLimitExceededException(42);
        assertEquals("42",exception.getHeaders().getFirst("Retry-After"));
        assertEquals(42,exception.retryAfterSeconds());
    }
    @Test void forwardedClientIpIsOnlyTrustedWhenRemoteProxyMatchesConfiguredNetwork() {
        RateLimitService service=new RateLimitService(null,"10.0.0.0/8");
        MockHttpServletRequest request=new MockHttpServletRequest();
        request.setRemoteAddr("10.2.3.4");
        request.addHeader("X-Forwarded-For","198.51.100.8, 10.1.2.3");
        assertEquals("198.51.100.8",service.clientIp(request));
        request.setRemoteAddr("203.0.113.9");
        assertEquals("203.0.113.9",service.clientIp(request));
    }
    @Test void forwardedChainUsesRightmostNonTrustedHop() {
        RateLimitService service=new RateLimitService(null,"10.0.0.0/8");
        MockHttpServletRequest request=new MockHttpServletRequest();
        request.setRemoteAddr("10.2.3.4");
        request.addHeader("X-Forwarded-For","203.0.113.77, 198.51.100.55");
        assertEquals("198.51.100.55",service.clientIp(request));
    }
}
