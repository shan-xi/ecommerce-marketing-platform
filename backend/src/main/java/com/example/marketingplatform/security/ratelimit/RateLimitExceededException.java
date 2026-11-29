package com.example.marketingplatform.security.ratelimit;

import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.web.server.ResponseStatusException;

public class RateLimitExceededException extends ResponseStatusException {
    private final long retryAfterSeconds;
    public RateLimitExceededException(long retryAfterSeconds) {
        super(HttpStatus.TOO_MANY_REQUESTS,"RATE_LIMITED"); this.retryAfterSeconds=retryAfterSeconds;
    }
    public long retryAfterSeconds(){return retryAfterSeconds;}
    @Override public HttpHeaders getHeaders(){HttpHeaders headers=new HttpHeaders();headers.set(HttpHeaders.RETRY_AFTER,Long.toString(retryAfterSeconds));return headers;}
}
