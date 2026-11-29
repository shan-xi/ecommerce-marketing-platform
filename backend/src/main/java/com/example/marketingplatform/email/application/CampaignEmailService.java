package com.example.marketingplatform.email.application;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Gauge;
import org.springframework.stereotype.Service;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

@Service
public class CampaignEmailService {
    private static final Logger log=LoggerFactory.getLogger(CampaignEmailService.class);
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int MAX_ATTEMPTS = 5; // total provider submissions, including the initial attempt
    private static final Pattern PLACEHOLDER = Pattern.compile("\\{[^{}]*}|\\$\\{.*?}");
    private static final Pattern DOMAIN_LINK = Pattern.compile("(?i)\\b[a-z0-9-]+\\.[a-z]{2,}(?:/\\S*)?\\b");
    private final NamedParameterJdbcTemplate jdbc;
    private final CampaignEmailProvider emailProvider;
    private final MeterRegistry metrics;
    private final Clock clock;
    private final String publicBaseUrl;
    private final int batchSize;
    private final long sendDelayMs;
    private final boolean sendingEnabled;
    private final long[] backoffSeconds;
    private final int backoffJitterPercent;
    private final AtomicBoolean workerRunning = new AtomicBoolean(false);
    private final TransactionTemplate transactionTemplate;

    public CampaignEmailService(NamedParameterJdbcTemplate jdbc, CampaignEmailProvider emailProvider,
            ObjectProvider<MeterRegistry> metricsProvider, Clock clock, PlatformTransactionManager transactionManager,
            @Value("${app.campaign-email.public-base-url:${CAMPAIGN_PUBLIC_BASE_URL:}}") String publicBaseUrl,
            @Value("${app.campaign-email.batch-size:20}") int batchSize,
            @Value("${app.campaign-email.send-delay-ms:1000}") long sendDelayMs,
            @Value("${app.campaign-email.sending-enabled:false}") boolean requestedSendingEnabled,
            @Value("${app.campaign-email.production-ready:false}") boolean productionReady,
            @Value("${spring.profiles.active:}") String activeProfiles,
            @Value("${app.campaign-email.backoff-seconds:60,300,900,3600,21600}") String backoffConfig,
            @Value("${app.campaign-email.backoff-jitter-percent:20}") int backoffJitterPercent) {
        this.jdbc=jdbc; this.emailProvider=emailProvider; this.metrics=metricsProvider.getIfAvailable(); this.clock=clock; this.publicBaseUrl=publicBaseUrl; this.transactionTemplate=new TransactionTemplate(transactionManager);
        this.batchSize=Math.max(1,Math.min(100,batchSize)); this.sendDelayMs=Math.max(0,sendDelayMs);
        boolean localProfile=Arrays.stream(Objects.toString(activeProfiles,"").split(",")).anyMatch(p->"local".equalsIgnoreCase(p.trim()));
        this.sendingEnabled=requestedSendingEnabled && (localProfile || productionReady && emailProvider.isProductionReady());
        long[] parsed=Arrays.stream(Objects.toString(backoffConfig,"60,300,900,3600,21600").split(",")).map(String::trim).mapToLong(v->{try{return Long.parseLong(v);}catch(NumberFormatException ex){return -1;}}).toArray();
        this.backoffSeconds=parsed.length==5 && Arrays.stream(parsed).allMatch(v->v>=1)?parsed:new long[]{60,300,900,3600,21600};
        this.backoffJitterPercent=Math.max(0,Math.min(50,backoffJitterPercent));
        if(this.metrics!=null) {
            Gauge.builder("campaign.email.queue.depth",this,CampaignEmailService::queueDepth).register(this.metrics);
            Gauge.builder("campaign.email.queue.oldest.pending.seconds",this,CampaignEmailService::oldestPendingAgeSeconds).register(this.metrics);
            Gauge.builder("campaign.email.worker.running",this,s->s.workerRunning.get()?1:0).register(this.metrics);
        }
    }

    @Transactional
    public EmailSettings saveSettings(UUID campaignId, EmailSettingsWrite input, UUID actorUserId) {
        validate(input);
        lockCampaign(campaignId);
        String status = campaignStatus(campaignId);
        if (!"DRAFT".equals(status)) throw new Conflict("Email settings can only be changed while the campaign is DRAFT.", "CAMPAIGN_NOT_DRAFT");
        Instant now=clock.instant();
        UUID id=jdbc.query("SELECT id FROM campaign_email_settings WHERE campaign_id=:id",Map.of("id",campaignId),(r,n)->r.getObject(1,UUID.class)).stream().findFirst().orElse(null);
        if(id==null) jdbc.update("INSERT INTO campaign_email_settings(id,campaign_id,enabled,subject,preheader,headline,body,cta_label,created_by_user_id,updated_by_user_id,created_at,updated_at) VALUES(:id,:campaign,:enabled,:subject,:preheader,:headline,:body,:cta,:actor,:actor,:now,:now)",
                params(campaignId,input,UUID.randomUUID(),actorUserId,now));
        else jdbc.update("UPDATE campaign_email_settings SET enabled=:enabled,subject=:subject,preheader=:preheader,headline=:headline,body=:body,cta_label=:cta,updated_by_user_id=:actor,version=version+1,updated_at=:now WHERE campaign_id=:campaign",
                params(campaignId,input,id,actorUserId,now));
        return getSettings(campaignId);
    }

    @Transactional(readOnly=true)
    public EmailSettings getSettings(UUID campaignId) {
        ensureCampaign(campaignId);
        List<EmailSettings> rows=jdbc.query("SELECT campaign_id,enabled,subject,preheader,headline,body,cta_label,version,updated_at FROM campaign_email_settings WHERE campaign_id=:id",Map.of("id",campaignId),
                (r,n)->new EmailSettings(r.getObject("campaign_id",UUID.class),r.getBoolean("enabled"),r.getString("subject"),r.getString("preheader"),r.getString("headline"),r.getString("body"),r.getString("cta_label"),r.getInt("version"),r.getTimestamp("updated_at").toInstant()));
        return rows.isEmpty()?new EmailSettings(campaignId,false,"","","","","",0,null):rows.getFirst();
    }

    @Transactional(readOnly=true)
    public EmailPreview preview(UUID campaignId) {
        EmailSettings s=getSettings(campaignId);
        return new EmailPreview(s.subject(),s.preheader(),s.headline(),s.body(),defaultCta(s.ctaLabel()),campaignUrl(campaignId),emailProvider.senderName(),emailProvider.contactFooter());
    }

    /** Called by Phase7Service inside its publication transaction. */
    @Transactional
    public void queueForPublication(UUID campaignId, int audienceCount, Instant now) {
        EmailSettings settings=getSettings(campaignId);
        if(!settings.enabled()) return;
        validateContent(new EmailSettingsWrite(true,settings.subject(),settings.preheader(),settings.headline(),settings.body(),settings.ctaLabel()));
        UUID job=UUID.randomUUID();
        jdbc.update("INSERT INTO campaign_email_jobs(id,campaign_id,status,audience_count,created_at,updated_at,last_progress_at) VALUES(:id,:campaign,:status,:count,:now,:now,:now)",
                Map.of("id",job,"campaign",campaignId,"status",audienceCount==0?"COMPLETED":"PENDING","count",audienceCount,"now",Timestamp.from(now)));
        jdbc.update("INSERT INTO campaign_email_deliveries(id,campaign_id,member_id,status,attempt_count,created_at,updated_at) SELECT gen_random_uuid(),:campaign,a.member_id,'PENDING',0,:now,:now FROM campaign_audience_members a WHERE a.campaign_id=:campaign ON CONFLICT(campaign_id,member_id) DO NOTHING",
                Map.of("campaign",campaignId,"now",Timestamp.from(now)));
        refreshJob(campaignId);
    }

    @Transactional(readOnly=true)
    public EmailDeliveryStatus deliveryStatus(UUID campaignId) {
        ensureCampaign(campaignId);
        List<UUID> jobs=jdbc.query("SELECT id FROM campaign_email_jobs WHERE campaign_id=:id",Map.of("id",campaignId),(r,n)->r.getObject(1,UUID.class));
        if(jobs.isEmpty()) return new EmailDeliveryStatus("NOT_CONFIGURED",0,0,0,0,0,0,0,0,null,null,false,sendingEnabled,List.of());
        Map<String,Integer> counts=new HashMap<>();
        jdbc.query("SELECT status,count(*) n FROM campaign_email_deliveries WHERE campaign_id=:id GROUP BY status",Map.of("id",campaignId),(rs)->{while(rs.next()) counts.put(rs.getString(1),rs.getInt(2)); return null;});
        Integer eligible=jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:id AND eligible=true",Map.of("id",campaignId),Integer.class);
        Integer retryable=jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:id AND status='FAILED' AND retryable=true",Map.of("id",campaignId),Integer.class);
        Integer audience=jdbc.queryForObject("SELECT audience_count FROM campaign_email_jobs WHERE campaign_id=:id",Map.of("id",campaignId),Integer.class);
        Timestamp progress=jdbc.queryForObject("SELECT last_progress_at FROM campaign_email_jobs WHERE campaign_id=:id",Map.of("id",campaignId),Timestamp.class);
        String error=jdbc.query("SELECT sanitized_error FROM campaign_email_deliveries WHERE campaign_id=:id AND sanitized_error IS NOT NULL ORDER BY updated_at DESC LIMIT 1",Map.of("id",campaignId),(r,n)->r.getString(1)).stream().findFirst().orElse(null);
        List<DeliveryRecipientResult> recipients=jdbc.query("""
                SELECT d.member_id,m.display_name,u.email,d.status,d.skip_reason,d.sanitized_error,d.updated_at
                FROM campaign_email_deliveries d
                LEFT JOIN members m ON m.id=d.member_id
                LEFT JOIN users u ON u.id=m.user_id
                WHERE d.campaign_id=:id
                ORDER BY m.display_name NULLS LAST,u.email NULLS LAST
                """,Map.of("id",campaignId),(r,n)->new DeliveryRecipientResult(
                    r.getObject("member_id",UUID.class),r.getString("display_name"),maskEmail(r.getString("email")),
                    r.getString("status"),r.getString("skip_reason"),r.getString("sanitized_error"),
                    r.getTimestamp("updated_at")==null?null:r.getTimestamp("updated_at").toInstant()));
        int failed=counts.getOrDefault("FAILED",0), unknown=counts.getOrDefault("UNKNOWN",0);
        return new EmailDeliveryStatus(jobStatus(campaignId),audience==null?0:audience,eligible==null?0:eligible,
                counts.getOrDefault("ACCEPTED",0)+counts.getOrDefault("SKIPPED",0)+failed+unknown,
                counts.getOrDefault("SKIPPED",0),counts.getOrDefault("ACCEPTED",0),counts.getOrDefault("PENDING",0)+counts.getOrDefault("PROCESSING",0),failed,unknown,
                progress==null?null:progress.toInstant(),error,retryable!=null&&retryable>0,sendingEnabled,recipients);
    }

    @Transactional
    public void retryKnownFailures(UUID campaignId, UUID actorUserId) {
        ensureCampaign(campaignId);
        if(!sendingEnabled) throw new Conflict("Campaign email sending is disabled by deployment configuration.","EMAIL_SENDING_DISABLED");
        int changed=jdbc.update("UPDATE campaign_email_deliveries SET status='PENDING',retryable=false,next_attempt_at=:now,sanitized_error=NULL,updated_at=:now WHERE campaign_id=:campaign AND status='FAILED' AND retryable=true AND attempt_count<5",Map.of("campaign",campaignId,"now",Timestamp.from(clock.instant())));
        if(changed==0) throw new Conflict("There are no known-not-accepted retryable email failures.","EMAIL_RETRY_NOT_AVAILABLE");
        auditAction(campaignId,actorUserId,"RETRY_KNOWN_FAILURES","Queued "+changed+" known-not-accepted recipient failures for retry.");
        incrementCounter("campaign.email.manual_retry", changed, "result", "queued");
        jdbc.update("UPDATE campaign_email_jobs SET status='PENDING',updated_at=:now,last_progress_at=:now WHERE campaign_id=:campaign",Map.of("campaign",campaignId,"now",Timestamp.from(clock.instant())));
        refreshJob(campaignId);
    }

    @Transactional
    public void reconcileUnknown(UUID campaignId, UUID actorUserId, ReconcileRequest request) {
        ensureCampaign(campaignId);
        if(request==null || request.action()==null || !Set.of("MARK_ACCEPTED","AUTHORIZE_RESEND").contains(request.action())) throw new IllegalArgumentException("Choose MARK_ACCEPTED or AUTHORIZE_RESEND.");
        Integer count=jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:campaign AND status='UNKNOWN'",Map.of("campaign",campaignId),Integer.class);
        if(count==null || count==0) throw new Conflict("There are no UNKNOWN email outcomes to reconcile.","EMAIL_RECONCILIATION_NOT_AVAILABLE");
        Instant now=clock.instant();
        if("MARK_ACCEPTED".equals(request.action())) {
            jdbc.update("UPDATE campaign_email_deliveries SET status='ACCEPTED',provider_accepted_at=COALESCE(provider_accepted_at,:now),sanitized_error='Manually reconciled by Admin as provider accepted.',updated_at=:now WHERE campaign_id=:campaign AND status='UNKNOWN'",Map.of("now",Timestamp.from(now),"campaign",campaignId));
            auditAction(campaignId,actorUserId,"MARK_UNKNOWN_ACCEPTED","Manually marked "+count+" UNKNOWN outcomes as accepted after external reconciliation.");
        } else {
            if(!request.duplicateRiskAcknowledged()) throw new IllegalArgumentException("Duplicate-risk acknowledgement is required before resending UNKNOWN outcomes.");
            Integer exhausted=jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:campaign AND status='UNKNOWN' AND attempt_count>=5",Map.of("campaign",campaignId),Integer.class);
            if(exhausted!=null && exhausted>0) throw new Conflict("Some UNKNOWN outcomes have reached the five-attempt limit and cannot be resent.","EMAIL_RECONCILIATION_ATTEMPTS_EXHAUSTED");
            jdbc.update("UPDATE campaign_email_deliveries SET status='PENDING',next_attempt_at=:now,retryable=false,sanitized_error='Admin authorized resend after acknowledging duplicate risk.',updated_at=:now WHERE campaign_id=:campaign AND status='UNKNOWN'",Map.of("now",Timestamp.from(now),"campaign",campaignId));
            auditAction(campaignId,actorUserId,"AUTHORIZE_UNKNOWN_RESEND","Admin acknowledged duplicate risk and authorized resend of "+count+" UNKNOWN outcomes.");
        }
        jdbc.update("UPDATE campaign_email_jobs SET status='PENDING',updated_at=:now,last_progress_at=:now WHERE campaign_id=:campaign",Map.of("now",Timestamp.from(now),"campaign",campaignId));
        refreshJob(campaignId);
    }

    private void auditAction(UUID campaignId,UUID actor,String action,String details) {
        jdbc.update("INSERT INTO campaign_email_admin_actions(id,campaign_id,actor_user_id,action,details,created_at) VALUES(:id,:campaign,:actor,:action,:details,:now)",
                Map.of("id",UUID.randomUUID(),"campaign",campaignId,"actor",actor,"action",action,"details",details,"now",Timestamp.from(clock.instant())));
    }

    @Transactional
    public Preference getPreference(UUID userId) {
        UUID member=memberId(userId); ensurePreference(member);
        return preference(member);
    }

    @Transactional
    public Preference updatePreference(UUID userId, PreferenceWrite input) {
        UUID member=memberId(userId); ensurePreference(member); lockPreference(member); Instant now=clock.instant();
        if(input==null || input.subscribed()==null) throw new IllegalArgumentException("Marketing email preference is required.");
        if(input.subscribed()) {
            if(input.policyVersion()==null || input.policyVersion().isBlank() || input.policyVersion().length()>80) throw new IllegalArgumentException("A valid marketing notice version is required.");
            jdbc.update("UPDATE member_marketing_email_preferences SET subscribed=true,policy_version=:policy,captured_at=:now,capture_source='MEMBER_PREFERENCES',withdrawn_at=NULL,withdrawal_source=NULL,updated_at=:now WHERE member_id=:member",Map.of("policy",input.policyVersion(),"now",Timestamp.from(now),"member",member));
            consentEvent(member,"OPT_IN",input.policyVersion(),"MEMBER_PREFERENCES",now);
        } else {
            jdbc.update("UPDATE member_marketing_email_preferences SET subscribed=false,withdrawn_at=:now,withdrawal_source='MEMBER_PREFERENCES',updated_at=:now WHERE member_id=:member",Map.of("now",Timestamp.from(now),"member",member));
            jdbc.update("UPDATE member_marketing_unsubscribe_tokens SET consumed_at=:now WHERE member_id=:member AND consumed_at IS NULL",Map.of("now",Timestamp.from(now),"member",member));
            consentEvent(member,"WITHDRAW",null,"MEMBER_PREFERENCES",now);
        }
        return preference(member);
    }

    @Transactional(readOnly=true)
    public UnsubscribeView unsubscribePage(String token) {
        UUID member=findMemberByToken(token);
        if(member==null) return new UnsubscribeView(false,false,"This unsubscribe link is invalid or expired.");
        return new UnsubscribeView(true,preference(member).subscribed(),"Confirm that you want to unsubscribe from marketing email.");
    }

    @Transactional
    public boolean unsubscribe(String token,String source) {
        UUID member=findMemberByToken(token); if(member==null) return false;
        lockPreference(member);
        if(!isActiveToken(token)) return false;
        Instant now=clock.instant();
        int changed=jdbc.update("UPDATE member_marketing_email_preferences SET subscribed=false,withdrawn_at=COALESCE(withdrawn_at,:now),withdrawal_source=:source,updated_at=:now WHERE member_id=:member AND subscribed=true",Map.of("now",Timestamp.from(now),"source",source,"member",member));
        jdbc.update("UPDATE member_marketing_unsubscribe_tokens SET consumed_at=:now WHERE member_id=:member AND consumed_at IS NULL",Map.of("now",Timestamp.from(now),"member",member));
        if(changed>0) consentEvent(member,"UNSUBSCRIBE",null,source,now);
        return true;
    }


    /** Consent checkpoint serializes with preference withdrawal. A withdrawal committed before this
     * checkpoint suppresses delivery; a withdrawal after it is an explicitly in-flight send. */
    public ConsentCheckpoint finalConsentCheckpoint(UUID deliveryId, UUID memberId) {
        return transactionTemplate.execute(status -> {
            ensurePreference(memberId);
            lockPreference(memberId);
            Preference current=preference(memberId);
            Instant now=clock.instant();
            if(!current.subscribed() || current.withdrawnAt()!=null) {
                jdbc.update("UPDATE campaign_email_deliveries SET eligible=false,updated_at=:now WHERE id=:id",Map.of("now",Timestamp.from(now),"id",deliveryId));
                return new ConsentCheckpoint(false,current.withdrawnAt()!=null?"UNSUBSCRIBED_OR_WITHDRAWN":"NO_MARKETING_OPT_IN");
            }
            jdbc.update("UPDATE campaign_email_deliveries SET eligible=true,consent_checkpoint_at=:now,updated_at=:now WHERE id=:id AND status='PROCESSING'",Map.of("now",Timestamp.from(now),"id",deliveryId));
            return new ConsentCheckpoint(true,null);
        });
    }

    public record ConsentCheckpoint(boolean allowed,String reason) {}

    /** Single backend instance worker: claim bounded recipient rows and submit outside the claim transaction. */
    public void tickWorker() {
        if(!sendingEnabled || !workerRunning.compareAndSet(false,true)) return;
        try {
            List<DeliveryTask> tasks=claimBatch();
            for(DeliveryTask task:tasks) {
                try { process(task); }
                catch(Exception ex) { markInterruptedTaskUnknown(task); }
                if(sendDelayMs>0) try { Thread.sleep(sendDelayMs); } catch(InterruptedException e) { Thread.currentThread().interrupt(); break; }
            }
            if(!tasks.isEmpty()) refreshAllJobs();
        } catch(Exception ex) {
            incrementCounter("campaign.email.worker.iteration.failure",1);
            log.error("Campaign email worker iteration failed (exceptionType={})",ex.getClass().getSimpleName());
        } finally { workerRunning.set(false); }
    }

    @Transactional
    public void recoverInterrupted() {
        Instant now=clock.instant();
        // A PROCESSING row may have reached SMTP before the process stopped: never resend it automatically.
        int recovered=jdbc.update("UPDATE campaign_email_deliveries SET status='UNKNOWN',sanitized_error='Worker stopped during provider submission; reconciliation required.',updated_at=:now WHERE status='PROCESSING'",Map.of("now",Timestamp.from(now)));
        if(recovered>0) incrementCounter("campaign.email.unknown",recovered);
        refreshAllJobs();
    }

    private List<DeliveryTask> claimBatch() {
        return jdbc.query("WITH picked AS (SELECT id FROM campaign_email_deliveries WHERE status='PENDING' AND (next_attempt_at IS NULL OR next_attempt_at<=:now) ORDER BY created_at LIMIT :limit FOR UPDATE SKIP LOCKED) UPDATE campaign_email_deliveries d SET status='PROCESSING',updated_at=:now FROM picked WHERE d.id=picked.id RETURNING d.id,d.campaign_id,d.member_id,d.attempt_count",
                Map.of("now",Timestamp.from(clock.instant()),"limit",batchSize),
                (r,n)->new DeliveryTask(r.getObject("id",UUID.class),r.getObject("campaign_id",UUID.class),r.getObject("member_id",UUID.class),r.getInt("attempt_count")));
    }

    private void process(DeliveryTask task) {
        Recipient recipient=jdbc.query("SELECT u.email,p.subscribed,p.withdrawn_at FROM members m LEFT JOIN users u ON u.id=m.user_id LEFT JOIN member_marketing_email_preferences p ON p.member_id=m.id WHERE m.id=:id",Map.of("id",task.memberId()),(r,n)->new Recipient(r.getString(1),r.getObject(2)!=null&&r.getBoolean(2),r.getTimestamp(3)!=null)).stream().findFirst().orElse(null);
        if(recipient==null) { terminal(task,"SKIPPED","MEMBER_NOT_FOUND",null); return; }
        String recipientEmail=normalizeEmail(recipient.email());
        if(recipientEmail==null || recipientEmail.isBlank()) { terminal(task,"SKIPPED","MISSING_EMAIL",null); return; }
        if(!validEmail(recipientEmail)) { terminal(task,"SKIPPED","INVALID_EMAIL",null); return; }
        if(!recipient.subscribed()) { terminal(task,"SKIPPED",recipient.withdrawn()?"UNSUBSCRIBED_OR_WITHDRAWN":"NO_MARKETING_OPT_IN",null); return; }
        jdbc.update("UPDATE campaign_email_deliveries SET eligible=true,updated_at=:now WHERE id=:id",Map.of("now",Timestamp.from(clock.instant()),"id",task.id()));
        CampaignCopy copy=campaignCopy(task.campaignId());
        if(copy==null) { terminal(task,"FAILED",null,"Campaign email content is unavailable."); return; }
        if(!emailProvider.isConfigured() || publicBaseUrl==null || publicBaseUrl.isBlank()) { configurationFailure(task); return; }
        boolean providerAccepted=false;
        try {
            ConsentCheckpoint checkpoint=finalConsentCheckpoint(task.id(),task.memberId());
            if(!checkpoint.allowed()) { terminal(task,"SKIPPED",checkpoint.reason(),null); return; }
            Recipient latest=jdbc.query("SELECT u.email,p.subscribed,p.withdrawn_at FROM members m LEFT JOIN users u ON u.id=m.user_id LEFT JOIN member_marketing_email_preferences p ON p.member_id=m.id WHERE m.id=:id",Map.of("id",task.memberId()),(r,n)->new Recipient(r.getString(1),r.getObject(2)!=null&&r.getBoolean(2),r.getTimestamp(3)!=null)).stream().findFirst().orElse(null);
            String latestEmail=latest==null?null:normalizeEmail(latest.email());
            if(latestEmail==null || latestEmail.isBlank()) { jdbc.update("UPDATE campaign_email_deliveries SET eligible=false WHERE id=:id",Map.of("id",task.id())); terminal(task,"SKIPPED","MISSING_EMAIL",null); return; }
            if(!validEmail(latestEmail)) { jdbc.update("UPDATE campaign_email_deliveries SET eligible=false WHERE id=:id",Map.of("id",task.id())); terminal(task,"SKIPPED","INVALID_EMAIL",null); return; }
            String token=randomToken();
            jdbc.update("INSERT INTO member_marketing_unsubscribe_tokens(token_hash,member_id,created_at) VALUES(:hash,:member,:now)",Map.of("hash",sha256(token),"member",task.memberId(),"now",Timestamp.from(clock.instant())));
            String unsub=publicBaseUrl.replaceAll("/$","")+"/marketing-email/unsubscribe?token="+token;
            String providerMessageId=emailProvider.submit(new CampaignEmailProvider.EmailMessage(latestEmail,copy.subject(),copy.preheader(),copy.headline(),copy.body(),copy.cta(),campaignUrl(task.campaignId()),unsub));
            providerAccepted=true;
            jdbc.update("UPDATE campaign_email_deliveries SET status='ACCEPTED',attempt_count=attempt_count+1,provider_accepted_at=:now,provider_message_id=:messageId,updated_at=:now,sanitized_error=NULL WHERE id=:id AND status='PROCESSING'",new MapSqlParameterSource().addValue("now",Timestamp.from(clock.instant())).addValue("messageId",providerMessageId).addValue("id",task.id()));
            incrementCounter("campaign.email.accepted", 1);
        } catch(CampaignEmailProvider.AmbiguousSubmissionException ex) {
            failure(task,"UNKNOWN","Provider outcome is ambiguous; reconciliation is required.",true,false);
        } catch(MailAuthenticationException ex) {
            failure(task,"FAILED","Email provider authentication failed.",false,false);
        } catch(MailSendException ex) {
            String safe=safeErrorType(ex);
            ProviderFailureKind kind=classifyProviderFailure(ex);
            if(kind==ProviderFailureKind.TRANSIENT_REJECTED) failure(task,"FAILED",safe,false,true);
            else if(kind==ProviderFailureKind.PERMANENT_REJECTED) failure(task,"FAILED",safe,false,false);
            else failure(task,"UNKNOWN",safe,true,false);
        } catch(Exception ex) {
            if(providerAccepted) failure(task,"UNKNOWN","Provider accepted the message but persistence failed; reconciliation is required.",true,false);
            else failure(task,"FAILED",safeErrorType(ex),false,false);
        }
        refreshJob(task.campaignId());
    }

    private void configurationFailure(DeliveryTask task) {
        jdbc.update("UPDATE campaign_email_deliveries SET status='FAILED',retryable=true,sanitized_error='Email provider or trusted campaign URL is not configured.',updated_at=:now WHERE id=:id",Map.of("now",Timestamp.from(clock.instant()),"id",task.id()));
        incrementCounter("campaign.email.failed",1);
        refreshJob(task.campaignId());
    }

    private void markInterruptedTaskUnknown(DeliveryTask task) {
        int changed=jdbc.update("UPDATE campaign_email_deliveries SET status='UNKNOWN',attempt_count=LEAST(attempt_count+1,5),sanitized_error='Worker processing failed; provider outcome requires reconciliation.',updated_at=:now WHERE id=:id AND status='PROCESSING'",Map.of("now",Timestamp.from(clock.instant()),"id",task.id()));
        if(changed>0) { incrementCounter("campaign.email.unknown",1); refreshJob(task.campaignId()); }
        log.error("Campaign email task requires reconciliation (taskId={}, exceptionType=processing)",task.id());
    }

    private void failure(DeliveryTask t,String status,String message,boolean ambiguous,boolean canRetry) {
        int next=t.attempt()+1; Instant now=clock.instant(); int changed;
        if(canRetry && !ambiguous && next<MAX_ATTEMPTS) {
            long baseSeconds=backoffSeconds[Math.min(next-1,backoffSeconds.length-1)];
            double jitter=this.backoffJitterPercent/100.0;
            long seconds=Math.max(1,Math.round(baseSeconds*(1.0+(jitter==0?0:java.util.concurrent.ThreadLocalRandom.current().nextDouble(-jitter,jitter)))));
            changed=jdbc.update("UPDATE campaign_email_deliveries SET status='PENDING',attempt_count=:attempt,retryable=true,next_attempt_at=:next,sanitized_error=:error,updated_at=:now WHERE id=:id AND status='PROCESSING'",Map.of("attempt",next,"next",Timestamp.from(now.plusSeconds(seconds)),"error",message,"now",Timestamp.from(now),"id",t.id()));
            if(changed>0) incrementCounter("campaign.email.automatic_retry",1);
        } else changed=jdbc.update("UPDATE campaign_email_deliveries SET status=:status,attempt_count=:attempt,retryable=:retryable,sanitized_error=:error,updated_at=:now WHERE id=:id AND status='PROCESSING'",Map.of("status",status,"attempt",next,"retryable",canRetry && !ambiguous && next<MAX_ATTEMPTS,"error",message,"now",Timestamp.from(now),"id",t.id()));
        if(changed>0 && "UNKNOWN".equals(status)) incrementCounter("campaign.email.unknown",1);
        if(changed>0 && "FAILED".equals(status)) incrementCounter("campaign.email.failed",1);
        refreshJob(t.campaignId());
    }

    private void terminal(DeliveryTask t,String status,String reason,String error) {
        jdbc.update("UPDATE campaign_email_deliveries SET status=:status,skip_reason=:reason,sanitized_error=:error,updated_at=:now WHERE id=:id AND status='PROCESSING'",new MapSqlParameterSource().addValue("status",status).addValue("reason",reason).addValue("error",error).addValue("now",Timestamp.from(clock.instant())).addValue("id",t.id()));
        if("SKIPPED".equals(status)) incrementCounter("campaign.email.skipped", 1, "reason", Objects.toString(reason,"unspecified"));
        if("FAILED".equals(status)) incrementCounter("campaign.email.failed", 1);
        refreshJob(t.campaignId());
    }

    private void refreshAllJobs() { jdbc.query("SELECT campaign_id FROM campaign_email_jobs",Map.of(),(r,n)->r.getObject(1,UUID.class)).forEach(this::refreshJob); }
    private void refreshJob(UUID campaign) {
        Integer pending=jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:id AND status IN ('PENDING','PROCESSING')",Map.of("id",campaign),Integer.class);
        Integer errors=jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:id AND status IN ('FAILED','UNKNOWN')",Map.of("id",campaign),Integer.class);
        Integer processing=jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:id AND status='PROCESSING'",Map.of("id",campaign),Integer.class);
        Integer touched=jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:id AND status NOT IN ('PENDING','PROCESSING')",Map.of("id",campaign),Integer.class);
        int outstanding=(pending==null?0:pending)+(processing==null?0:processing);
        String status=outstanding>0?(processing!=null&&processing>0 || touched!=null&&touched>0?"PROCESSING":"PENDING"):errors!=null&&errors>0?"COMPLETED_WITH_ERRORS":"COMPLETED";
        Instant now=clock.instant(); jdbc.update("UPDATE campaign_email_jobs SET status=:status,updated_at=:now,last_progress_at=:now WHERE campaign_id=:id",Map.of("status",status,"now",Timestamp.from(now),"id",campaign));
    }
    private double queueDepth() {
        try { Integer count=jdbc.getJdbcTemplate().queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE status='PENDING'",Integer.class); return count==null?0:count; }
        catch(Exception ex){return 0;}
    }
    private double oldestPendingAgeSeconds() {
        try { Timestamp created=jdbc.getJdbcTemplate().query("SELECT min(created_at) FROM campaign_email_deliveries WHERE status='PENDING'",rs->rs.next()?rs.getTimestamp(1):null); return created==null?0:Math.max(0,Duration.between(created.toInstant(),clock.instant()).toSeconds()); }
        catch(Exception ex){return 0;}
    }
    private void incrementCounter(String name,double amount,String... tags) { if(metrics!=null) metrics.counter(name,tags).increment(amount); }

    private String jobStatus(UUID campaign) { return jdbc.query("SELECT status FROM campaign_email_jobs WHERE campaign_id=:id",Map.of("id",campaign),(r,n)->r.getString(1)).stream().findFirst().orElse("NOT_CONFIGURED"); }
    private CampaignCopy campaignCopy(UUID campaign) { return jdbc.query("SELECT s.subject,s.preheader,s.headline,s.body,COALESCE(NULLIF(s.cta_label,''),'View campaign') FROM campaign_email_settings s WHERE s.campaign_id=:id AND s.enabled=true",Map.of("id",campaign),(r,n)->new CampaignCopy(campaign,r.getString(1),r.getString(2),r.getString(3),r.getString(4),r.getString(5))).stream().findFirst().orElse(null); }
    private String campaignUrl(UUID id) { if(publicBaseUrl==null||publicBaseUrl.isBlank()) return ""; return publicBaseUrl.replaceAll("/$","")+"/campaigns/"+id; }
    private UUID findMemberByToken(String token) { if(token==null||token.length()>256)return null; String hash=sha256(token); return jdbc.query("SELECT member_id FROM member_marketing_unsubscribe_tokens WHERE token_hash=:hash AND revoked_at IS NULL AND consumed_at IS NULL",Map.of("hash",hash),(r,n)->r.getObject(1,UUID.class)).stream().findFirst().orElse(null); }
    private boolean isActiveToken(String token) { if(token==null||token.length()>256)return false; Integer count=jdbc.queryForObject("SELECT count(*) FROM member_marketing_unsubscribe_tokens WHERE token_hash=:hash AND revoked_at IS NULL AND consumed_at IS NULL",Map.of("hash",sha256(token)),Integer.class); return count!=null&&count>0; }
    private void ensurePreference(UUID member) {
        Instant now=clock.instant();
        jdbc.update("INSERT INTO member_marketing_email_preferences(member_id,subscribed,created_at,updated_at) VALUES(:id,false,:now,:now) ON CONFLICT(member_id) DO NOTHING",Map.of("id",member,"now",Timestamp.from(now)));
    }
    private void lockPreference(UUID member) {
        jdbc.query("SELECT member_id FROM member_marketing_email_preferences WHERE member_id=:id FOR UPDATE",Map.of("id",member),(r,n)->r.getObject(1,UUID.class)).stream().findFirst().orElseThrow(NotFound::new);
    }
    private Preference preference(UUID member) { return jdbc.query("SELECT subscribed,policy_version,captured_at,withdrawn_at FROM member_marketing_email_preferences WHERE member_id=:id",Map.of("id",member),(r,n)->new Preference(r.getBoolean(1),r.getString(2),r.getTimestamp(3)==null?null:r.getTimestamp(3).toInstant(),r.getTimestamp(4)==null?null:r.getTimestamp(4).toInstant())).getFirst(); }
    private void consentEvent(UUID member,String action,String policy,String source,Instant now) { jdbc.update("INSERT INTO member_marketing_email_consent_events(id,member_id,channel,purpose,action,policy_version,source,occurred_at) VALUES(:id,:member,'EMAIL','MARKETING',:action,:policy,:source,:now)",new MapSqlParameterSource().addValue("id",UUID.randomUUID()).addValue("member",member).addValue("action",action).addValue("policy",policy).addValue("source",source).addValue("now",Timestamp.from(now))); }
    private UUID memberId(UUID user) { return jdbc.query("SELECT id FROM members WHERE user_id=:id",Map.of("id",user),(r,n)->r.getObject(1,UUID.class)).stream().findFirst().orElseThrow(NotFound::new); }
    private void ensureCampaign(UUID id) { if(campaignStatus(id)==null) throw new NotFound(); }
    private String campaignStatus(UUID id) { return jdbc.query("SELECT status FROM campaigns WHERE id=:id",Map.of("id",id),(r,n)->r.getString(1)).stream().findFirst().orElse(null); }
    private void lockCampaign(UUID id) { jdbc.query("SELECT id FROM campaigns WHERE id=:id FOR UPDATE",Map.of("id",id),(r,n)->r.getObject(1,UUID.class)).stream().findFirst().orElseThrow(NotFound::new); }
    private MapSqlParameterSource params(UUID campaign,EmailSettingsWrite i,UUID id,UUID actor,Instant now) { return new MapSqlParameterSource().addValue("id",id).addValue("campaign",campaign).addValue("actor",actor).addValue("enabled",i.enabled()).addValue("subject",clean(i.subject())).addValue("preheader",clean(i.preheader())).addValue("headline",clean(i.headline())).addValue("body",clean(i.body())).addValue("cta",clean(i.ctaLabel())).addValue("now",Timestamp.from(now)); }
    private void validate(EmailSettingsWrite i) {
        if(i==null)throw new IllegalArgumentException("Email settings are required.");
        if(!i.enabled())return;
        if(!validPublicBaseUrl()) throw new IllegalArgumentException("Configure CAMPAIGN_PUBLIC_BASE_URL with a trusted HTTPS URL (localhost is allowed for development).");
        validateContent(i);
    }
    private void validateContent(EmailSettingsWrite i) {
        required(i.subject(),160,"Subject"); required(i.headline(),200,"Headline"); required(i.body(),10000,"Body");
        if(len(i.preheader())>200)throw new IllegalArgumentException("Preheader must be 200 characters or fewer.");
        if(len(i.ctaLabel())>80)throw new IllegalArgumentException("CTA label must be 80 characters or fewer.");
        for(String value:List.of(i.subject(),Objects.toString(i.preheader(),""),i.headline(),i.body(),Objects.toString(i.ctaLabel(),""))) {
            if(PLACEHOLDER.matcher(value).find())throw new IllegalArgumentException("Personalization placeholders are not supported.");
            if(value.matches("(?is).*(https?://|ftp://|mailto:|javascript:|data:|file:|tel:|\\bwww\\.).*") || DOMAIN_LINK.matcher(value).find())throw new IllegalArgumentException("Arbitrary URLs are not allowed in campaign email copy; use the campaign CTA.");
        }
        for(String value:List.of(i.subject(),Objects.toString(i.preheader(),""),i.headline(),Objects.toString(i.ctaLabel(),""))) if(value.matches("(?s).*\\p{Cntrl}.*")) throw new IllegalArgumentException("Email header and label fields cannot contain control characters.");
        String bodyWithoutWhitespaceControls=i.body().replace("\r","").replace("\n","").replace("\t","");
        if(bodyWithoutWhitespaceControls.matches("(?s).*\\p{Cntrl}.*")) throw new IllegalArgumentException("Email body contains unsupported control characters.");
    }
    private boolean validPublicBaseUrl() {
        if(publicBaseUrl==null||publicBaseUrl.isBlank()) return false;
        try {
            java.net.URI uri=java.net.URI.create(publicBaseUrl);
            if(uri.getHost()==null || uri.getUserInfo()!=null || uri.getQuery()!=null || uri.getFragment()!=null) return false;
            if("https".equalsIgnoreCase(uri.getScheme())) return true;
            return "http".equalsIgnoreCase(uri.getScheme()) && Set.of("localhost","127.0.0.1").contains(uri.getHost().toLowerCase(Locale.ROOT));
        } catch(IllegalArgumentException ex) { return false; }
    }
    private static ProviderFailureKind classifyProviderFailure(Throwable ex) {
        for(Throwable t=ex;t!=null;t=t.getCause()) {
            String name=t.getClass().getSimpleName();
            if(name.equals("MailConnectException")||name.equals("ConnectException")||name.equals("UnknownHostException")||name.equals("NoRouteToHostException")) return ProviderFailureKind.TRANSIENT_REJECTED;
            if(name.contains("SMTP") || name.contains("Smtp")) {
                try {
                    Object code=t.getClass().getMethod("getReturnCode").invoke(t);
                    if(code instanceof Number number) {
                        int response=number.intValue();
                        if(response>=400 && response<500) return ProviderFailureKind.TRANSIENT_REJECTED;
                        if(response>=500) return ProviderFailureKind.PERMANENT_REJECTED;
                    }
                } catch(ReflectiveOperationException ignored) { /* no standard SMTP response code available */ }
            }
        }
        return ProviderFailureKind.AMBIGUOUS;
    }
    static String normalizeEmail(String value) { return value==null?null:value.trim(); }
    static boolean validEmail(String value) {
        if(value==null || value.length()>254 || !value.equals(value.trim())) return false;
        return value.matches("(?i)^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$");
    }
    private static String maskEmail(String value) {
        if(value==null || value.isBlank()) return null;
        int at=value.indexOf('@');
        if(at<=0 || at==value.length()-1) return "***";
        String local=value.substring(0,at);
        return (local.length()==1?local:local.substring(0,1)+"***")+value.substring(at);
    }
    private static void required(String s,int max,String name) { if(s==null||s.isBlank()||s.length()>max)throw new IllegalArgumentException(name+" is required and must be at most "+max+" characters."); }
    private static int len(String s){return s==null?0:s.length();} private static String clean(String s){return s==null?null:s.trim();} private static String defaultCta(String s){return s==null||s.isBlank()?"View campaign":s;}
    private static String safeErrorType(Throwable ex){Throwable root=ex;int depth=0;while(root.getCause()!=null&&depth++<4)root=root.getCause();return "Provider operation failed ("+root.getClass().getSimpleName()+").";}
    private static String randomToken(){byte[] b=new byte[32];RANDOM.nextBytes(b);return Base64.getUrlEncoder().withoutPadding().encodeToString(b);} private static String sha256(String s){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}

    private enum ProviderFailureKind { TRANSIENT_REJECTED, PERMANENT_REJECTED, AMBIGUOUS }
    public record EmailSettingsWrite(boolean enabled,String subject,String preheader,String headline,String body,String ctaLabel){}
    public record EmailSettings(UUID campaignId,boolean enabled,String subject,String preheader,String headline,String body,String ctaLabel,int version,Instant updatedAt){}
    public record EmailPreview(String subject,String preheader,String headline,String body,String ctaLabel,String campaignUrl,String senderName,String contactFooter){}
    public record EmailDeliveryStatus(String status,int audienceCount,int eligibleCount,int processedCount,int skippedCount,int acceptedByProviderCount,int pendingCount,int failedCount,int unknownCount,Instant lastProgressAt,String sanitizedErrorSummary,boolean retryable,boolean sendingEnabled,List<DeliveryRecipientResult> recipients){}
    public record DeliveryRecipientResult(UUID memberId,String memberName,String maskedEmail,String status,String reason,String error,Instant updatedAt){}
    public record ReconcileRequest(String action,boolean duplicateRiskAcknowledged){}
    public record PreferenceWrite(Boolean subscribed,String policyVersion){} public record Preference(boolean subscribed,String policyVersion,Instant capturedAt,Instant withdrawnAt){}
    public record UnsubscribeView(boolean valid,boolean subscribed,String message){}
    public static class Conflict extends RuntimeException { public final String code; public Conflict(String m,String c){super(m);code=c;} }
    public static class NotFound extends RuntimeException{}
    private record DeliveryTask(UUID id,UUID campaignId,UUID memberId,int attempt){} private record Recipient(String email,boolean subscribed,boolean withdrawn){} private record CampaignCopy(UUID campaignId,String subject,String preheader,String headline,String body,String cta){}
}
