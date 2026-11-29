package com.example.marketingplatform.member.presentation;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.sql.Timestamp;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
public class MemberManagementController {
    private static final Logger log = LoggerFactory.getLogger(MemberManagementController.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private final NamedParameterJdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final ObjectProvider<JavaMailSender> mailProvider;
    private final String mailFrom;
    private final String publicBaseUrl;
    private final int tokenTtl;
    private final Map<String, Long> throttle = new ConcurrentHashMap<>();

    public MemberManagementController(NamedParameterJdbcTemplate jdbc, PasswordEncoder passwords,
            ObjectProvider<JavaMailSender> mailProvider, @Value("${MAIL_FROM:}") String mailFrom,
            @Value("${APP_PUBLIC_BASE_URL:http://localhost:5173}") String publicBaseUrl,
            @Value("${PASSWORD_RESET_TOKEN_TTL_MINUTES:30}") int tokenTtl) {
        this.jdbc=jdbc; this.passwords=passwords; this.mailProvider=mailProvider; this.mailFrom=mailFrom;
        this.publicBaseUrl=publicBaseUrl.replaceAll("/+$", ""); this.tokenTtl=Math.max(5, Math.min(tokenTtl, 120));
        if (mailFrom.isBlank() || mailProvider.getIfAvailable()==null) log.warn("Password reset email is disabled: SMTP sender configuration is incomplete.");
    }

    @PostMapping("/api/v1/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String,Object> register(@RequestBody RegisterRequest req, HttpServletRequest http) {
        throttle("register:"+clientKey(http), 10, 3600);
        String email = req.email()==null ? "" : req.email().trim().toLowerCase(Locale.ROOT);
        String name = req.displayName()==null ? "" : req.displayName().trim();
        validateEmail(email); validatePassword(req.password());
        throttle("register-email:"+sha256(email), 5, 3600);
        if (name.isBlank() || name.length()>120) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Display name must be 1-120 characters.");
        Instant now=Instant.now(); UUID userId=UUID.randomUUID(), memberId=UUID.randomUUID();
        try {
            jdbc.update("INSERT INTO users(id,email,password_hash,role,status,created_at,updated_at) VALUES(:id,:email,:hash,'MEMBER','ACTIVE',:now,:now)",
                    Map.of("id",userId,"email",email,"hash",passwords.encode(req.password()),"now",Timestamp.from(now)));
            jdbc.update("INSERT INTO members(id,user_id,display_name,registered_at,membership_tier,order_count,total_spending,created_at,updated_at) VALUES(:id,:uid,:name,:now,'STANDARD',0,0,:now,:now)",
                    Map.of("id",memberId,"uid",userId,"name",name,"now",Timestamp.from(now)));
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,"EMAIL_ALREADY_REGISTERED");
        }
        return Map.of("data",Map.of("userId",userId,"memberId",memberId,"email",email,"displayName",name,"role","MEMBER","status","ACTIVE"));
    }

    @PostMapping("/api/v1/auth/password-reset/request")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Transactional
    public Map<String,Object> requestReset(@RequestBody ResetRequest req, HttpServletRequest http) {
        String email=req.email()==null?"":req.email().trim().toLowerCase(Locale.ROOT);
        throttle("reset:"+clientKey(http), 5, 3600);
        throttle("reset-email:"+sha256(email), 3, 3600);
        var rows=jdbc.query("SELECT id FROM users WHERE lower(btrim(email))=:email AND role='MEMBER' AND status='ACTIVE'",Map.of("email",email),(rs,n)->rs.getObject(1,UUID.class));
        if (!rows.isEmpty() && !mailFrom.isBlank() && mailProvider.getIfAvailable()!=null) {
            UUID userId=rows.get(0); String token=randomToken(); Instant now=Instant.now();
            jdbc.update("UPDATE password_reset_tokens SET revoked_at=:now WHERE user_id=:uid AND consumed_at IS NULL AND revoked_at IS NULL",Map.of("now",Timestamp.from(now),"uid",userId));
            jdbc.update("INSERT INTO password_reset_tokens(id,user_id,token_hash,created_at,expires_at) VALUES(:id,:uid,:hash,:now,:expires)",
                    Map.of("id",UUID.randomUUID(),"uid",userId,"hash",sha256(token),"now",Timestamp.from(now),"expires",Timestamp.from(now.plus(tokenTtl,ChronoUnit.MINUTES))));
            try {
                SimpleMailMessage message=new SimpleMailMessage(); message.setFrom(mailFrom); message.setTo(email);
                message.setSubject("MarketFlow Password Reset"); message.setText("Use the following link to reset your password (valid for "+tokenTtl+" minutes; it can only be used once):\n\n"+publicBaseUrl+"/member/reset-password?token="+token+"\n\nIf you did not request this action, please ignore this email."); mailProvider.getObject().send(message);
            } catch (Exception ex) {
                log.warn("Password reset email delivery failed (recipient omitted): {}", safeMailError(ex));
            }
        }
        return Map.of("data",Map.of("message","If this email belongs to an eligible member account, a password reset link will be sent."));
    }

    @PostMapping("/api/v1/auth/password-reset/confirm")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void confirmReset(@RequestBody ConfirmResetRequest req, HttpServletRequest http) {
        throttle("reset-confirm:"+clientKey(http), 10, 3600);
        if(req.token()==null || req.token().length()>256) throw resetInvalid();
        validatePassword(req.newPassword());
        throttle("reset-token:"+sha256(req.token()), 5, 3600);
        String hash=sha256(req.token()); Instant now=Instant.now();
        var rows=jdbc.query("SELECT id,user_id FROM password_reset_tokens WHERE token_hash=:hash AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>:now FOR UPDATE",Map.of("hash",hash,"now",Timestamp.from(now)),(rs,n)->Map.of("id",rs.getObject("id",UUID.class),"userId",rs.getObject("user_id",UUID.class)));
        if(rows.isEmpty()) throw resetInvalid();
        UUID tokenId=(UUID)rows.get(0).get("id"), userId=(UUID)rows.get(0).get("userId");
        int changed=jdbc.update("UPDATE users SET password_hash=:password,token_version=token_version+1,updated_at=:now WHERE id=:uid AND role='MEMBER' AND status='ACTIVE'",Map.of("password",passwords.encode(req.newPassword()),"now",Timestamp.from(now),"uid",userId));
        if(changed!=1) throw resetInvalid();
        jdbc.update("UPDATE password_reset_tokens SET consumed_at=:now WHERE id=:id",Map.of("now",Timestamp.from(now),"id",tokenId));
        jdbc.update("UPDATE password_reset_tokens SET revoked_at=:now WHERE user_id=:uid AND id<>:id AND consumed_at IS NULL AND revoked_at IS NULL",Map.of("now",Timestamp.from(now),"uid",userId,"id",tokenId));
        jdbc.update("UPDATE refresh_token_sessions SET revoked_at=:now WHERE user_id=:uid AND revoked_at IS NULL",Map.of("now",Timestamp.from(now),"uid",userId));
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

    private static String safeMailError(Exception ex) {
        // Keep SMTP diagnostics useful without exposing the member's email address.
        StringBuilder details = new StringBuilder(ex.getClass().getSimpleName());
        Throwable cause = ex.getCause();
        int depth = 0;
        while (cause != null && depth++ < 4) {
            details.append(" -> ").append(cause.getClass().getSimpleName());
            if (cause.getMessage() != null && !cause.getMessage().isBlank()) {
                details.append(": ").append(cause.getMessage());
            }
            cause = cause.getCause();
        }
        String sanitized = details.toString()
                .replaceAll("(?i)[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}", "[email redacted]")
                .replaceAll("[\\r\\n\\t]+", " ");
        return sanitized.substring(0, Math.min(sanitized.length(), 500));
    }

    private synchronized void throttle(String key,int max,long seconds) {
        long now=System.currentTimeMillis(), window=seconds*1000;
        throttle.entrySet().removeIf(e -> now-e.getValue()>window);
        Long first=throttle.get(key);
        if(first==null || now-first>window) { throttle.put(key,now); return; }
        long count=1+throttle.entrySet().stream().filter(e->e.getKey().startsWith(key+"#") && now-e.getValue()<=window).count();
        if(count>=max) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Too many requests.");
        throttle.put(key+"#"+UUID.randomUUID(),now);
    }
    private String clientKey(HttpServletRequest r){return r.getRemoteAddr()==null?"unknown":r.getRemoteAddr();}
    private void validateEmail(String e){if(e.length()>320 || !e.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid email address.");}
    private void validatePassword(String p){if(p==null || p.length()<10 || p.getBytes(StandardCharsets.UTF_8).length>72 || !p.matches("(?s).*[A-Za-z].*") || !p.matches("(?s).*\\d.*")) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Password must be at least 10 characters and include a letter and a number (maximum 72 UTF-8 bytes).");}
    private String randomToken(){byte[] b=new byte[32];RANDOM.nextBytes(b);return Base64.getUrlEncoder().withoutPadding().encodeToString(b);}
    private String sha256(String s){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
    private ResponseStatusException resetInvalid(){return new ResponseStatusException(HttpStatus.BAD_REQUEST,"PASSWORD_RESET_INVALID");}
    public record RegisterRequest(String displayName,String email,String password){}
    public record ResetRequest(String email){}
    public record ConfirmResetRequest(String token,String newPassword){}
    public record StatusRequest(String status){}
}
