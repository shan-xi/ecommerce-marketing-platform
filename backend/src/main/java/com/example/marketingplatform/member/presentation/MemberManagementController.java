package com.example.marketingplatform.member.presentation;

import com.example.marketingplatform.member.application.MemberAuthService;
import com.example.marketingplatform.security.ratelimit.RateLimitService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;

@RestController
public class MemberManagementController {
    private final NamedParameterJdbcTemplate jdbc;
    private final RateLimitService rateLimits;
    private final MemberAuthService memberAuth;

    public MemberManagementController(NamedParameterJdbcTemplate jdbc, RateLimitService rateLimits,
            MemberAuthService memberAuth) {
        this.jdbc = jdbc;
        this.rateLimits = rateLimits;
        this.memberAuth = memberAuth;
    }

    @PostMapping("/api/v1/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> register(@RequestBody RegisterRequest req, HttpServletRequest http) {
        rateLimits.check("register-ip", rateLimits.clientIp(http), 10, 3600);
        String email = req.email()==null ? "" : req.email().trim().toLowerCase(Locale.ROOT);
        String name = req.displayName()==null ? "" : req.displayName().trim();
        validateEmail(email);
        validatePassword(req.password());
        rateLimits.check("register-email", sha256(email), 5, 3600);
        if (name.isBlank() || name.length()>120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Display name must be 1-120 characters.");
        }
        return memberAuth.register(email, name, req.password());
    }

    @PostMapping("/api/v1/auth/password-reset/request")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Map<String,Object> requestReset(@RequestBody ResetRequest req, HttpServletRequest http) {
        String email=req.email()==null?"":req.email().trim().toLowerCase(Locale.ROOT);
        rateLimits.check("reset-request-ip", rateLimits.clientIp(http), 5, 3600);
        rateLimits.check("reset-request-email", sha256(email), 3, 3600);
        return memberAuth.requestReset(email);
    }

    @PostMapping("/api/v1/auth/password-reset/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void confirmReset(@RequestBody ConfirmResetRequest req, HttpServletRequest http) {
        rateLimits.check("reset-confirm-ip", rateLimits.clientIp(http), 10, 3600);
        if(req.token()==null || req.token().length()>256) throw resetInvalid();
        validatePassword(req.newPassword());
        rateLimits.check("reset-confirm-token", sha256(req.token()), 5, 3600);
        memberAuth.confirmReset(req.token(), req.newPassword());
    }

    @GetMapping("/api/v1/admin/members")
    public Map<String,Object> list(@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size,
            @RequestParam(required=false) String query,@RequestParam(required=false) String status) {
        int p=Math.max(0,page), n=Math.min(100,Math.max(1,size)); String q="%"+(query==null?"":query.trim().toLowerCase(Locale.ROOT))+"%";
        String st=("ACTIVE".equals(status)||"DISABLED".equals(status))?status:null;
        var args=new HashMap<String,Object>(); args.put("q",q);args.put("status",st);args.put("limit",n);args.put("offset",p*n);
        StringBuilder whereBuilder = new StringBuilder(" WHERE u.role='MEMBER' AND (lower(u.email) LIKE :q OR lower(m.display_name) LIKE :q) ");
        if (st != null) {
            whereBuilder.append(" AND u.status=:status ");
            args.put("status", st);
        }
        String where = whereBuilder.toString();
        var data=jdbc.query("SELECT m.id member_id,u.id user_id,u.email,m.display_name,u.status,m.registered_at,m.last_login_at,m.membership_tier FROM users u JOIN members m ON m.user_id=u.id "+where+" ORDER BY m.registered_at DESC LIMIT :limit OFFSET :offset",args,(rs,i)->Map.ofEntries(Map.entry("memberId",rs.getObject("member_id",UUID.class)),Map.entry("userId",rs.getObject("user_id",UUID.class)),Map.entry("email",rs.getString("email")),Map.entry("displayName",rs.getString("display_name")),Map.entry("status",rs.getString("status")),Map.entry("registeredAt",rs.getTimestamp("registered_at").toInstant()),Map.entry("lastLoginAt",rs.getTimestamp("last_login_at")==null?"":rs.getTimestamp("last_login_at").toInstant().toString()),Map.entry("membershipTier",rs.getString("membership_tier"))));
        Integer total=jdbc.queryForObject("SELECT count(*) FROM users u JOIN members m ON m.user_id=u.id "+where,args,Integer.class);
        return Map.of("data",Map.of("items",data,"page",p,"size",n,"totalElements",total==null?0:total,"totalPages",(int)Math.ceil((total==null?0:total)/(double)n)));
    }

    @GetMapping("/api/v1/admin/members/{memberId}")
    public Map<String,Object> detail(@PathVariable UUID memberId) {
        var rows=jdbc.query("SELECT m.id member_id,u.id user_id,u.email,m.display_name,u.status,m.registered_at,m.last_login_at,m.membership_tier,m.birth_date,m.gender,m.order_count,m.total_spending,m.last_order_at FROM users u JOIN members m ON m.user_id=u.id WHERE m.id=:id AND u.role='MEMBER'",Map.of("id",memberId),(rs,i)->{
            Map<String,Object> x=new LinkedHashMap<>(); x.put("memberId",rs.getObject("member_id",UUID.class));x.put("userId",rs.getObject("user_id",UUID.class));x.put("email",rs.getString("email"));x.put("displayName",rs.getString("display_name"));x.put("status",rs.getString("status"));x.put("registeredAt",rs.getTimestamp("registered_at").toInstant());x.put("lastLoginAt",rs.getTimestamp("last_login_at")==null?null:rs.getTimestamp("last_login_at").toInstant());x.put("membershipTier",rs.getString("membership_tier"));x.put("birthDate",rs.getDate("birth_date")==null?null:rs.getDate("birth_date").toLocalDate());x.put("gender",rs.getString("gender"));x.put("orderCount",rs.getInt("order_count"));x.put("totalSpending",rs.getBigDecimal("total_spending"));x.put("lastOrderAt",rs.getTimestamp("last_order_at")==null?null:rs.getTimestamp("last_order_at").toInstant());return x;});
        if(rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"MEMBER_NOT_FOUND"); return Map.of("data",rows.get(0));
    }

    @PatchMapping("/api/v1/admin/members/{memberId}/status")
    @Transactional
    public Map<String,Object> status(@PathVariable UUID memberId,@RequestBody StatusRequest req) {
        if(req==null || !Set.of("ACTIVE","DISABLED").contains(req.status())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"MEMBER_STATUS_INVALID");
        Instant now=Instant.now(); int changed=jdbc.update("UPDATE users u SET status=:status,token_version=u.token_version+1,updated_at=:now FROM members m WHERE m.user_id=u.id AND m.id=:id AND u.role='MEMBER'",Map.of("status",req.status(),"now",Timestamp.from(now),"id",memberId));
        if(changed!=1) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"MEMBER_NOT_FOUND");
        if("DISABLED".equals(req.status())) jdbc.update("UPDATE refresh_token_sessions SET revoked_at=:now WHERE user_id=(SELECT user_id FROM members WHERE id=:id) AND revoked_at IS NULL",Map.of("now",Timestamp.from(now),"id",memberId));
        return Map.of("data",Map.of("memberId",memberId,"status",req.status()));
    }

    private static String sha256(String s){try{return HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
    private ResponseStatusException resetInvalid(){return new ResponseStatusException(HttpStatus.BAD_REQUEST,"PASSWORD_RESET_INVALID");}
    private void validateEmail(String e){if(e.length()>320 || !e.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid email address.");}
    private void validatePassword(String p){if(p==null || p.length()<10 || p.getBytes(StandardCharsets.UTF_8).length>72 || !p.matches("(?s).*[A-Za-z].*") || !p.matches("(?s).*\\d.*")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Password must be at least 10 characters and include a letter and a number (maximum 72 UTF-8 bytes).");}
    public record RegisterRequest(String displayName,String email,String password){}
    public record ResetRequest(String email){}
    public record ConfirmResetRequest(String token,String newPassword){}
    public record StatusRequest(String status){}
}
