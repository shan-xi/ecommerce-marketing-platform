package com.example.marketingplatform.security.ratelimit;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import static org.junit.jupiter.api.Assertions.*;

class RateLimitServiceTest {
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
