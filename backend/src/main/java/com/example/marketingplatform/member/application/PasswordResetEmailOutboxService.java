package com.example.marketingplatform.member.application;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.Map;
import java.util.Base64;
import java.util.UUID;
import java.util.Arrays;
import java.util.Objects;

@Service
public class PasswordResetEmailOutboxService {
    private static final Logger log=LoggerFactory.getLogger(PasswordResetEmailOutboxService.class);
    private static final SecureRandom RANDOM=new SecureRandom();
    private final NamedParameterJdbcTemplate jdbc; private final JavaMailSender mail;
    private final String from,baseUrl; private final int ttl; private final SecretKeySpec key;
    public PasswordResetEmailOutboxService(NamedParameterJdbcTemplate jdbc, ObjectProvider<JavaMailSender> mailProvider,
            @Value("${MAIL_FROM:}") String from,@Value("${APP_PUBLIC_BASE_URL:http://localhost:5173}") String baseUrl,
            @Value("${PASSWORD_RESET_TOKEN_TTL_MINUTES:30}") int ttl,
            @Value("${PASSWORD_RESET_EMAIL_ENCRYPTION_KEY:local-dev-key-change-before-production}") String encryptionKey, @Value("${spring.profiles.active:}") String activeProfiles) {
        this.jdbc=jdbc;this.mail=mailProvider.getIfAvailable();this.from=from;this.baseUrl=baseUrl.replaceAll("/+$","");this.ttl=Math.max(5,Math.min(ttl,120));
        try { this.key=new SecretKeySpec(MessageDigest.getInstance("SHA-256").digest(encryptionKey.getBytes(StandardCharsets.UTF_8)),"AES"); }
        catch(Exception e){throw new IllegalStateException(e);}
        boolean production=Arrays.stream(Objects.toString(activeProfiles,"").split(",")).anyMatch(p->"prod".equalsIgnoreCase(p.trim())||"production".equalsIgnoreCase(p.trim()));
        if("local-dev-key-change-before-production".equals(encryptionKey)) { if(production) throw new IllegalStateException("PASSWORD_RESET_EMAIL_ENCRYPTION_KEY must be configured in production."); log.warn("Password-reset outbox uses the development encryption key; configure PASSWORD_RESET_EMAIL_ENCRYPTION_KEY in production."); }
        if(production && encryptionKey.length()<32) throw new IllegalStateException("PASSWORD_RESET_EMAIL_ENCRYPTION_KEY must be at least 32 characters in production.");
        if(!production && encryptionKey.length()<32) log.warn("Password-reset outbox encryption key is weak; use a high-entropy 32+ character secret outside local development.");
    }
    @Transactional public void enqueue(UUID userId,String token) {
        Instant now=Instant.now(); jdbc.update("INSERT INTO password_reset_email_jobs(id,user_id,token_ciphertext,status,attempt_count,created_at,updated_at) VALUES(:id,:uid,:cipher,'PENDING',0,:now,:now)",Map.of("id",UUID.randomUUID(),"uid",userId,"cipher",encrypt(token),"now",Timestamp.from(now)));
    }
    @Scheduled(fixedDelayString="${app.password-reset-email.poll-delay-ms:1500}") public void tick(){
        Job job=claim(); if(job==null)return;
        try {
            String email=jdbc.query("SELECT email FROM users WHERE id=:id AND role='MEMBER' AND status='ACTIVE'",Map.of("id",job.userId),(r,n)->r.getString(1)).stream().findFirst().orElse(null);
            if(email==null||from.isBlank()||mail==null) {finish(job.id,"FAILED",0,"CONFIG_OR_MEMBER_MISSING");return;}
            String token=decrypt(job.ciphertext);
            Integer activeToken=jdbc.queryForObject("SELECT count(*) FROM password_reset_tokens WHERE user_id=:uid AND token_hash=:hash AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>:now",Map.of("uid",job.userId,"hash",sha256(token),"now",Timestamp.from(Instant.now())),Integer.class);
            if(activeToken==null||activeToken==0) { finish(job.id,"FAILED",0,"TOKEN_REVOKED_OR_EXPIRED"); return; }
            SimpleMailMessage message=new SimpleMailMessage();message.setFrom(from);message.setTo(email);message.setSubject("MarketFlow Password Reset");
            message.setText("Use the following link to reset your password (valid for "+ttl+" minutes; it can only be used once):\n\n"+baseUrl+"/member/reset-password?token="+token+"\n\nIf you did not request this action, please ignore this email.");
            mail.send(message); finish(job.id,"SENT",0,null);
        } catch(Exception ex){ int next=job.attempt; String status=next>=5?"FAILED":"PENDING"; long delay=Math.min(3600,30L*(1L<<Math.min(next,6))); finish(job.id,status,delay,ex.getClass().getSimpleName()); log.warn("Password-reset email job failed (jobId={}, exceptionType={}, attempt={})",job.id,ex.getClass().getSimpleName(),next); }
    }
    @PostConstruct public void recoverOnStartup(){recover();}
    @Transactional public void recover(){jdbc.update("UPDATE password_reset_email_jobs SET status='PENDING',next_attempt_at=NULL,updated_at=:now WHERE status='PROCESSING'",Map.of("now",Timestamp.from(Instant.now())));}
    @Transactional public Job claim(){return jdbc.query("WITH picked AS (SELECT id FROM password_reset_email_jobs WHERE status='PENDING' AND (next_attempt_at IS NULL OR next_attempt_at<=:now) ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED) UPDATE password_reset_email_jobs j SET status='PROCESSING',attempt_count=j.attempt_count+1,updated_at=:now FROM picked WHERE j.id=picked.id RETURNING j.id,j.user_id,j.token_ciphertext,j.attempt_count",Map.of("now",Timestamp.from(Instant.now())),(r,n)->new Job(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getString(3),r.getInt(4))).stream().findFirst().orElse(null);}
    @Transactional public void finish(UUID id,String status,long delay,String error){
        Instant now=Instant.now(); org.springframework.jdbc.core.namedparam.MapSqlParameterSource p=new org.springframework.jdbc.core.namedparam.MapSqlParameterSource()
           .addValue("status",status).addValue("next",delay==0?null:OffsetDateTime.ofInstant(now.plusSeconds(delay),ZoneOffset.UTC),java.sql.Types.TIMESTAMP_WITH_TIMEZONE).addValue("error",error==null?"":error)
          .addValue("now",Timestamp.from(now)).addValue("id",id);
        jdbc.update("UPDATE password_reset_email_jobs SET status=:status,next_attempt_at=:next,last_error_type=:error,updated_at=:now,completed_at=CASE WHEN :status IN ('SENT','FAILED') THEN CAST(:now AS TIMESTAMPTZ) ELSE NULL::TIMESTAMPTZ END,token_ciphertext=CASE WHEN :status IN ('SENT','FAILED') THEN '' ELSE token_ciphertext END WHERE id=:id",p);
    }
    private static String sha256(String value){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
    private String encrypt(String plain){try{byte[] iv=new byte[12];RANDOM.nextBytes(iv);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key,new GCMParameterSpec(128,iv));byte[] enc=c.doFinal(plain.getBytes(StandardCharsets.UTF_8));return Base64.getEncoder().encodeToString(iv)+":"+Base64.getEncoder().encodeToString(enc);}catch(Exception e){throw new IllegalStateException("Could not protect reset-token delivery payload.",e);}}
    private String decrypt(String value){try{String[] p=value.split(":",2);Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,Base64.getDecoder().decode(p[0])));return new String(c.doFinal(Base64.getDecoder().decode(p[1])),StandardCharsets.UTF_8);}catch(Exception e){throw new IllegalStateException("Could not decrypt reset-token delivery payload.",e);}}
    public record Job(UUID id,UUID userId,String ciphertext,int attempt){}
}
