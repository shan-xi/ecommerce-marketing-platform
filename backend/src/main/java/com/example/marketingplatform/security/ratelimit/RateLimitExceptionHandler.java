package com.example.marketingplatform.security.ratelimit;

import org.springframework.http.HttpHeaders;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RateLimitExceptionHandler {
    @ExceptionHandler(RateLimitExceededException.class)
    public ResponseEntity<ProblemDetail> handle(RateLimitExceededException ex) {
        ProblemDetail body=ProblemDetail.forStatus(ex.getStatusCode());
        body.setTitle("Too many requests");
        body.setProperty("code","RATE_LIMITED");
        body.setDetail("Too many requests. Please try again later.");
        HttpHeaders headers=new HttpHeaders();
        headers.set(HttpHeaders.RETRY_AFTER,Long.toString(ex.retryAfterSeconds()));
        return ResponseEntity.status(ex.getStatusCode()).headers(headers).body(body);
    }
}
