package com.example.marketingplatform.identity.presentation;

import com.example.marketingplatform.analytics.application.CampaignAnalyticsIntegrityException;
import com.example.marketingplatform.analytics.application.CampaignAnalyticsService;
import com.example.marketingplatform.audience.application.AudienceSegmentService;
import com.example.marketingplatform.audience.domain.InvalidAudienceRuleException;
import com.example.marketingplatform.campaign.application.CampaignService;
import com.example.marketingplatform.coupon.application.CouponService;
import com.example.marketingplatform.engagement.application.CampaignExperienceService;
import com.example.marketingplatform.identity.application.AuthenticationException;
import com.example.marketingplatform.email.application.CampaignEmailService;
import com.example.marketingplatform.identity.application.RefreshRejectedException;
import com.example.marketingplatform.member.application.MemberProfileService;
import com.example.marketingplatform.message.application.Phase7Service;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;

@RestControllerAdvice
public class ApiExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(ResponseStatusException.class)
    public ProblemDetail responseStatus(ResponseStatusException ex) {
        HttpStatus status = HttpStatus.valueOf(ex.getStatusCode().value());
        String reason = ex.getReason() == null ? "The request could not be completed." : ex.getReason();
        String code = reason.startsWith("EMAIL_ALREADY_REGISTERED") ? "EMAIL_ALREADY_REGISTERED"
                : reason.startsWith("PASSWORD_RESET_INVALID") ? "PASSWORD_RESET_INVALID"
                : reason.startsWith("MEMBER_NOT_FOUND") ? "MEMBER_NOT_FOUND"
                : reason.startsWith("MEMBER_STATUS_INVALID") ? "MEMBER_STATUS_INVALID"
                : status == HttpStatus.TOO_MANY_REQUESTS ? "RATE_LIMITED"
                : status == HttpStatus.SERVICE_UNAVAILABLE ? "SERVICE_UNAVAILABLE" : "VALIDATION_ERROR";
        return problem(status, "Request rejected", code, reason);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ProblemDetail authentication(AuthenticationException ex) {
        return problem(HttpStatus.UNAUTHORIZED, "Authentication failed", "UNAUTHENTICATED",
                "Email or password is invalid, or the account is inactive.");
    }

    @ExceptionHandler(RefreshRejectedException.class)
    public ProblemDetail refresh(RefreshRejectedException ex) {
        return problem(HttpStatus.UNAUTHORIZED, "Refresh session is invalid", "UNAUTHENTICATED",
                "Please sign in again.");
    }

    @ExceptionHandler(InvalidAudienceRuleException.class)
    public ProblemDetail invalidAudienceRule(InvalidAudienceRuleException ex) {
        return problem(HttpStatus.BAD_REQUEST, "Invalid audience rule", "INVALID_AUDIENCE_RULE", ex.getMessage());
    }

    @ExceptionHandler({AudienceSegmentService.AudienceResourceNotFoundException.class, MemberProfileService.MemberProfileNotFoundException.class,
            CampaignService.CampaignNotFoundException.class, CouponService.NotFound.class, CampaignExperienceService.ResourceNotFound.class, CampaignAnalyticsService.CampaignAnalyticsNotFoundException.class})
    public ProblemDetail resourceNotFound(RuntimeException ex) {
        return problem(HttpStatus.NOT_FOUND, "Resource not found", "RESOURCE_NOT_FOUND", "The requested resource does not exist or is not visible.");
    }


    @ExceptionHandler(CampaignAnalyticsIntegrityException.class)
    public ProblemDetail analyticsIntegrity(CampaignAnalyticsIntegrityException ex) {
        return problem(HttpStatus.INTERNAL_SERVER_ERROR, "Analytics integrity failure", "ANALYTICS_INTEGRITY_ERROR",
                "Coupon inventory counters do not agree with successful claim records. Contact an administrator.");
    }

    @ExceptionHandler(Phase7Service.Conflict.class)
    public ProblemDetail phase7Conflict(Phase7Service.Conflict ex) {
        return problem(HttpStatus.CONFLICT, "Campaign lifecycle conflict", ex.code, ex.getMessage());
    }

    @ExceptionHandler(Phase7Service.NotFound.class)
    public ProblemDetail phase7NotFound(Phase7Service.NotFound ex) {
        return problem(HttpStatus.NOT_FOUND, "Resource not found", "RESOURCE_NOT_FOUND", "The requested resource does not exist or is not visible.");
    }


    @ExceptionHandler(CampaignEmailService.Conflict.class)
    public ProblemDetail campaignEmailConflict(CampaignEmailService.Conflict ex) {
        return problem(HttpStatus.CONFLICT, "Campaign email conflict", ex.code, ex.getMessage());
    }

    @ExceptionHandler(CampaignEmailService.NotFound.class)
    public ProblemDetail campaignEmailNotFound(CampaignEmailService.NotFound ex) {
        return problem(HttpStatus.NOT_FOUND, "Resource not found", "RESOURCE_NOT_FOUND", "The requested resource does not exist or is not visible.");
    }

    @ExceptionHandler(CouponService.Conflict.class)
    public ProblemDetail couponConflict(CouponService.Conflict ex) {
        return problem(HttpStatus.CONFLICT, "Coupon claim conflict", ex.code, ex.getMessage());
    }

    @ExceptionHandler(CampaignService.CampaignConflictException.class)
    public ProblemDetail campaignConflict(CampaignService.CampaignConflictException ex) {
        return problem(HttpStatus.CONFLICT, "Campaign conflict", "CAMPAIGN_CONFLICT", ex.getMessage());
    }

    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class})
    public ProblemDetail malformedRequest(Exception ex) {
        return problem(HttpStatus.BAD_REQUEST, "Validation failed", "VALIDATION_ERROR", "The request body is invalid.");
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail validation(IllegalArgumentException ex) {
        return problem(HttpStatus.BAD_REQUEST, "Validation failed", "VALIDATION_ERROR", ex.getMessage());
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail unexpected(Exception ex) {
        String traceId = java.util.UUID.randomUUID().toString();
        log.error("Unhandled API exception (traceId={})", traceId, ex);
        ProblemDetail p = problem(HttpStatus.INTERNAL_SERVER_ERROR, "Internal server error", "INTERNAL_ERROR",
                "The request could not be completed.");
        p.setProperty("traceId", traceId);
        return p;
    }

    private ProblemDetail problem(HttpStatus status, String title, String code, String detail) {
        ProblemDetail p = ProblemDetail.forStatusAndDetail(status, detail);
        p.setType(URI.create("about:blank"));
        p.setTitle(title);
        p.setProperty("code", code);
        p.setProperty("traceId", java.util.UUID.randomUUID().toString());
        return p;
    }
}
