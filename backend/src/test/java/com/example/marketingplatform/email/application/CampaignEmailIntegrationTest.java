package com.example.marketingplatform.email.application;

import com.example.marketingplatform.AbstractPostgresIntegrationTest;
import com.example.marketingplatform.campaign.application.CampaignRepository;
import com.example.marketingplatform.message.application.Phase7Service;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class CampaignEmailIntegrationTest extends AbstractPostgresIntegrationTest {
    @Autowired CampaignEmailService email;
    @Autowired Phase7Service phase7;
    @Autowired CampaignRepository campaigns;
    @Autowired NamedParameterJdbcTemplate jdbc;

    @Test
    void enabledEmailIsQueuedAtomicallyBesideExistingInboxJobAndUsesSameSnapshot() {
        UUID campaign=createCampaign(); createCoupon(campaign);
        email.saveSettings(campaign,new CampaignEmailService.EmailSettingsWrite(true,
                "Campaign update", "A short preheader", "A new offer", "Visit our campaign page.", "View offer"),UUID.fromString("10000000-0000-4000-8000-000000000001"));
        phase7.saveMessage(campaign,new Phase7Service.MessageWrite("Inbox title","Inbox body"));

        var published=phase7.publish(campaign);
        assertEquals(2,published.audienceCount());
        assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM campaign_delivery_jobs WHERE campaign_id=:id",Map.of("id",campaign),Integer.class));
        assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM campaign_email_jobs WHERE campaign_id=:id",Map.of("id",campaign),Integer.class));
        assertEquals(2,jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:id",Map.of("id",campaign),Integer.class));
        assertEquals(2,jdbc.queryForObject("SELECT count(*) FROM campaign_audience_members WHERE campaign_id=:id",Map.of("id",campaign),Integer.class));
        var status=email.deliveryStatus(campaign);
        assertEquals("PENDING",status.status());
        assertEquals(2,status.audienceCount());
        assertEquals(0,status.eligibleCount());
        assertEquals(2,status.pendingCount());
        assertEquals(0,jdbc.queryForObject("SELECT count(*) FROM member_marketing_email_preferences WHERE subscribed=true",Map.of(),Integer.class));
        assertThrows(CampaignEmailService.Conflict.class,()->email.saveSettings(campaign,
                new CampaignEmailService.EmailSettingsWrite(false,"","","","",""),UUID.fromString("10000000-0000-4000-8000-000000000001")));
    }

    @Test
    void preferenceIsOptInOnlyAndEveryChangeCreatesConsentEvidence() {
        UUID memberUser=UUID.fromString("10000000-0000-4000-8000-000000000002");
        Integer before=jdbc.queryForObject("SELECT count(*) FROM member_marketing_email_consent_events WHERE member_id=(SELECT id FROM members WHERE user_id=:user)",Map.of("user",memberUser),Integer.class);
        assertFalse(email.getPreference(memberUser).subscribed());
        assertTrue(email.updatePreference(memberUser,new CampaignEmailService.PreferenceWrite(true,"marketing-email-v1")).subscribed());
        assertFalse(email.updatePreference(memberUser,new CampaignEmailService.PreferenceWrite(false,null)).subscribed());
        assertEquals(before+2,jdbc.queryForObject("SELECT count(*) FROM member_marketing_email_consent_events WHERE member_id=(SELECT id FROM members WHERE user_id=:user)",Map.of("user",memberUser),Integer.class));
    }

    @Test
    void emailCopyRejectsTemplateExpressionsAndArbitraryDestinations() {
        UUID campaign=createCampaign();
        assertThrows(IllegalArgumentException.class,()->email.saveSettings(campaign,
                new CampaignEmailService.EmailSettingsWrite(true,"Hello {{firstName}}","","Headline","Body","View"),UUID.fromString("10000000-0000-4000-8000-000000000001")));
        assertThrows(IllegalArgumentException.class,()->email.saveSettings(campaign,
                new CampaignEmailService.EmailSettingsWrite(true,"Hello","","Headline","Visit https://example.com","View"),UUID.fromString("10000000-0000-4000-8000-000000000001")));
    }


    @Test
    void unsubscribeGetIsNonMutatingAndPostConsumesTheOpaqueToken() throws Exception {
        UUID memberUser=UUID.fromString("10000000-0000-4000-8000-000000000002");
        email.updatePreference(memberUser,new CampaignEmailService.PreferenceWrite(true,"marketing-email-v1"));
        UUID member=jdbc.queryForObject("SELECT id FROM members WHERE user_id=:user",Map.of("user",memberUser),UUID.class);
        String token="high-entropy-test-unsubscribe-token-"+UUID.randomUUID();
        String hash=java.util.HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        jdbc.update("INSERT INTO member_marketing_unsubscribe_tokens(token_hash,member_id,created_at) VALUES(:hash,:member,:now)",Map.of("hash",hash,"member",member,"now",Timestamp.from(Instant.now())));
        assertTrue(email.unsubscribePage(token).valid());
        assertTrue(email.getPreference(memberUser).subscribed(),"GET must not mutate marketing consent");
        assertTrue(email.unsubscribe(token,"TEST_ONE_CLICK"));
        assertFalse(email.getPreference(memberUser).subscribed());
        assertFalse(email.unsubscribePage(token).valid(),"Consumed token must not be replayable");
    }

    @Test
    void unknownOutcomesRequireDuplicateRiskAcknowledgementAndAreAudited() {
        UUID campaign=createCampaign(); createCoupon(campaign);
        email.saveSettings(campaign,new CampaignEmailService.EmailSettingsWrite(true,"Subject","","Headline","Body","View"),UUID.fromString("10000000-0000-4000-8000-000000000001"));
        phase7.saveMessage(campaign,new Phase7Service.MessageWrite("Inbox","Inbox body"));
        phase7.publish(campaign);
        jdbc.update("UPDATE campaign_email_deliveries SET status='UNKNOWN',attempt_count=1 WHERE campaign_id=:campaign",Map.of("campaign",campaign));
        UUID admin=UUID.fromString("10000000-0000-4000-8000-000000000001");
        assertThrows(IllegalArgumentException.class,()->email.reconcileUnknown(campaign,admin,new CampaignEmailService.ReconcileRequest("AUTHORIZE_RESEND",false)));
        email.reconcileUnknown(campaign,admin,new CampaignEmailService.ReconcileRequest("AUTHORIZE_RESEND",true));
        assertEquals(2,jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:campaign AND status='PENDING'",Map.of("campaign",campaign),Integer.class));
        assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM campaign_email_admin_actions WHERE campaign_id=:campaign AND action='AUTHORIZE_UNKNOWN_RESEND'",Map.of("campaign",campaign),Integer.class));
    }


    @Test
    void deliveryStatusExplainsEachSkippedRecipientWithoutExposingFullEmailAddresses() {
        UUID campaign=createCampaign(); createCoupon(campaign);
        email.saveSettings(campaign,new CampaignEmailService.EmailSettingsWrite(true,"Subject","","Headline","Body","View"),UUID.fromString("10000000-0000-4000-8000-000000000001"));
        phase7.saveMessage(campaign,new Phase7Service.MessageWrite("Inbox","Inbox body"));
        phase7.publish(campaign);

        jdbc.update("""
                UPDATE campaign_email_deliveries
                SET status='SKIPPED',skip_reason='INVALID_EMAIL'
                WHERE campaign_id=:campaign
                  AND member_id=(SELECT id FROM members WHERE user_id='10000000-0000-4000-8000-000000000002')
                """,Map.of("campaign",campaign));
        jdbc.update("""
                UPDATE campaign_email_deliveries
                SET status='SKIPPED',skip_reason='NO_MARKETING_OPT_IN'
                WHERE campaign_id=:campaign
                  AND member_id=(SELECT id FROM members WHERE user_id='10000000-0000-4000-8000-000000000003')
                """,Map.of("campaign",campaign));

        var status=email.deliveryStatus(campaign);
        assertEquals(2,status.recipients().size());
        assertTrue(status.recipients().stream().anyMatch(r->"INVALID_EMAIL".equals(r.reason())));
        assertTrue(status.recipients().stream().anyMatch(r->"NO_MARKETING_OPT_IN".equals(r.reason())));
        assertTrue(status.recipients().stream().allMatch(r->r.maskedEmail()!=null && r.maskedEmail().startsWith("m***@")));
    }

    @Test
    void consentCheckpointBlocksPriorWithdrawalAndDefinesLaterWithdrawalAsInflight() {
        UUID campaign=createCampaign(); createCoupon(campaign);
        email.saveSettings(campaign,new CampaignEmailService.EmailSettingsWrite(true,"Subject","","Headline","Body","View"),UUID.fromString("10000000-0000-4000-8000-000000000001"));
        phase7.saveMessage(campaign,new Phase7Service.MessageWrite("Inbox","Inbox body"));
        UUID userId=UUID.fromString("10000000-0000-4000-8000-000000000002");
        UUID memberId=UUID.fromString("20000000-0000-4000-8000-000000000001");
        email.updatePreference(userId,new CampaignEmailService.PreferenceWrite(true,"marketing-email-v1"));
        phase7.publish(campaign);
        UUID delivery=jdbc.queryForObject("SELECT id FROM campaign_email_deliveries WHERE campaign_id=:campaign AND member_id=:member",Map.of("campaign",campaign,"member",memberId),UUID.class);
        jdbc.update("UPDATE campaign_email_deliveries SET status='PROCESSING' WHERE id=:id",Map.of("id",delivery));
        email.updatePreference(userId,new CampaignEmailService.PreferenceWrite(false,null));
        var denied=email.finalConsentCheckpoint(delivery,memberId);
        assertFalse(denied.allowed());
        assertEquals("UNSUBSCRIBED_OR_WITHDRAWN",denied.reason());
        assertFalse(jdbc.queryForObject("SELECT eligible FROM campaign_email_deliveries WHERE id=:id",Map.of("id",delivery),Boolean.class));

        UUID secondCampaign=createCampaign(); createCoupon(secondCampaign);
        email.saveSettings(secondCampaign,new CampaignEmailService.EmailSettingsWrite(true,"Subject","","Headline","Body","View"),UUID.fromString("10000000-0000-4000-8000-000000000001"));
        phase7.saveMessage(secondCampaign,new Phase7Service.MessageWrite("Inbox","Inbox body"));
        email.updatePreference(userId,new CampaignEmailService.PreferenceWrite(true,"marketing-email-v1"));
        phase7.publish(secondCampaign);
        UUID secondDelivery=jdbc.queryForObject("SELECT id FROM campaign_email_deliveries WHERE campaign_id=:campaign AND member_id=:member",Map.of("campaign",secondCampaign,"member",memberId),UUID.class);
        jdbc.update("UPDATE campaign_email_deliveries SET status='PROCESSING' WHERE id=:id",Map.of("id",secondDelivery));
        assertTrue(email.finalConsentCheckpoint(secondDelivery,memberId).allowed());
        email.updatePreference(userId,new CampaignEmailService.PreferenceWrite(false,null));
        assertNotNull(jdbc.queryForObject("SELECT consent_checkpoint_at FROM campaign_email_deliveries WHERE id=:id",Map.of("id",secondDelivery),Timestamp.class));
    }


    @Test
    void withdrawnConsentIsPersistedAsSkippedWithSanitizedReason() {
        UUID campaign=createCampaign(); createCoupon(campaign);
        email.saveSettings(campaign,new CampaignEmailService.EmailSettingsWrite(true,"Subject","","Headline","Body","View"),UUID.fromString("10000000-0000-4000-8000-000000000001"));
        phase7.saveMessage(campaign,new Phase7Service.MessageWrite("Inbox","Inbox body"));
        UUID userId=UUID.fromString("10000000-0000-4000-8000-000000000002");
        UUID memberId=UUID.fromString("20000000-0000-4000-8000-000000000001");
        email.updatePreference(userId,new CampaignEmailService.PreferenceWrite(false,null));
        phase7.publish(campaign);
        UUID delivery=jdbc.queryForObject("SELECT id FROM campaign_email_deliveries WHERE campaign_id=:campaign AND member_id=:member",Map.of("campaign",campaign,"member",memberId),UUID.class);
        jdbc.update("UPDATE campaign_email_deliveries SET status='PROCESSING' WHERE id=:id",Map.of("id",delivery));

        email.process(new CampaignEmailService.DeliveryTask(delivery,campaign,memberId,1));

        var row=jdbc.queryForMap(
                "SELECT status,skip_reason,sanitized_error,eligible FROM campaign_email_deliveries WHERE id=:id",
                Map.of("id", delivery));
        assertEquals("SKIPPED",row.get("status"));
        assertEquals("UNSUBSCRIBED_OR_WITHDRAWN",row.get("skip_reason"));
        assertNull(row.get("sanitized_error"));
        assertEquals(false,row.get("eligible"));
    }

    @Test
    void concurrentWithdrawalAndFinalCheckpointSerializeOnPreferenceRow() throws Exception {
        UUID userId=UUID.fromString("10000000-0000-4000-8000-000000000002");
        UUID memberId=UUID.fromString("20000000-0000-4000-8000-000000000001");
        for(int iteration=0;iteration<5;iteration++) {
            UUID campaign=createCampaign(); createCoupon(campaign);
            email.saveSettings(campaign,new CampaignEmailService.EmailSettingsWrite(true,"Subject","","Headline","Body","View"),UUID.fromString("10000000-0000-4000-8000-000000000001"));
            phase7.saveMessage(campaign,new Phase7Service.MessageWrite("Inbox","Inbox body"));
            email.updatePreference(userId,new CampaignEmailService.PreferenceWrite(true,"marketing-email-v1"));
            phase7.publish(campaign);
            UUID delivery=jdbc.queryForObject("SELECT id FROM campaign_email_deliveries WHERE campaign_id=:campaign AND member_id=:member",Map.of("campaign",campaign,"member",memberId),UUID.class);
            jdbc.update("UPDATE campaign_email_deliveries SET status='PROCESSING' WHERE id=:id",Map.of("id",delivery));

            CountDownLatch ready=new CountDownLatch(2);
            CountDownLatch start=new CountDownLatch(1);
            try(var executor=Executors.newFixedThreadPool(2)) {
                var withdrawal=executor.submit(()->{
                    ready.countDown(); start.await();
                    email.updatePreference(userId,new CampaignEmailService.PreferenceWrite(false,null));
                    return true;
                });
                var checkpoint=executor.submit(()->{
                    ready.countDown(); start.await();
                    return email.finalConsentCheckpoint(delivery,memberId);
                });
                ready.await(); start.countDown();
                withdrawal.get();
                CampaignEmailService.ConsentCheckpoint result=checkpoint.get();
                boolean recorded=jdbc.queryForObject(
                        "SELECT consent_checkpoint_at IS NOT NULL FROM campaign_email_deliveries WHERE id=:id",
                        Map.of("id", delivery), Boolean.class);
                boolean eligible=jdbc.queryForObject(
                        "SELECT eligible FROM campaign_email_deliveries WHERE id=:id",
                        Map.of("id", delivery), Boolean.class);
                assertEquals(result.allowed(),recorded,"checkpoint result must match the committed audit timestamp");
                assertEquals(result.allowed(),eligible,"checkpoint result must match delivery eligibility");
                assertFalse(email.getPreference(userId).subscribed());
            }
        }
    }

    @Test
    void interruptedCampaignEmailSubmissionBecomesUnknownAndIsNotRequeued() {
        UUID campaign=createCampaign(); createCoupon(campaign);
        email.saveSettings(campaign,new CampaignEmailService.EmailSettingsWrite(true,"Subject","","Headline","Body","View"),UUID.fromString("10000000-0000-4000-8000-000000000001"));
        phase7.saveMessage(campaign,new Phase7Service.MessageWrite("Inbox","Inbox body"));
        phase7.publish(campaign);
        jdbc.update("UPDATE campaign_email_deliveries SET status='PROCESSING' WHERE campaign_id=:campaign",Map.of("campaign",campaign));

        email.recoverInterrupted();
        email.recoverInterrupted();

        assertEquals(2,jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:campaign AND status='UNKNOWN'",Map.of("campaign",campaign),Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:campaign AND status='PENDING'",Map.of("campaign",campaign),Integer.class));
    }


    @Test
    void acceptedCampaignEmailDeliveriesRemainTerminalAcrossWorkerRecovery() {
        UUID campaign=createCampaign(); createCoupon(campaign);
        email.saveSettings(campaign,new CampaignEmailService.EmailSettingsWrite(true,"Subject","","Headline","Body","View"),UUID.fromString("10000000-0000-4000-8000-000000000001"));
        phase7.saveMessage(campaign,new Phase7Service.MessageWrite("Inbox","Inbox body"));
        phase7.publish(campaign);
        jdbc.update("UPDATE campaign_email_deliveries SET status='ACCEPTED',provider_accepted_at=now() WHERE campaign_id=:campaign",Map.of("campaign",campaign));

        email.recoverInterrupted();
        email.recoverInterrupted();

        assertEquals(2,jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:campaign AND status='ACCEPTED'",Map.of("campaign",campaign),Integer.class));
        assertEquals(0,jdbc.queryForObject("SELECT count(*) FROM campaign_email_deliveries WHERE campaign_id=:campaign AND status='PENDING'",Map.of("campaign",campaign),Integer.class));
    }

    @Test
    void recipientEmailValidationTrimsSurroundingWhitespaceAndRejectsInvalidAddresses() {
        assertTrue(CampaignEmailService.validEmail(CampaignEmailService.normalizeEmail(" member.one@example.test ")));
        assertFalse(CampaignEmailService.validEmail("not-an-email"));
        assertFalse(CampaignEmailService.validEmail("member@invalid"));
        assertFalse(CampaignEmailService.validEmail("member@@example.test"));
    }

    private UUID createCampaign() {
        UUID id=UUID.randomUUID(); Instant now=Instant.now();
        String rules="{\"version\":1,\"match\":\"ALL\",\"conditions\":[{\"field\":\"membershipTier\",\"operator\":\"IN\",\"value\":[\"GOLD\",\"SILVER\"]}]}";
        campaigns.create(new CampaignRepository.CampaignRow(id,"PRD-4 Email test",null,"Landing headline","Landing body","DRAFT",
                now.minusSeconds(60),now.plusSeconds(3600),null,rules,null,UUID.fromString("10000000-0000-4000-8000-000000000001"),now,now));
        return id;
    }
    private void createCoupon(UUID campaign) {
        Instant now=Instant.now();
        jdbc.update("""
                INSERT INTO campaign_coupons(id,campaign_id,name,description,discount_type,discount_value,minimum_order_amount,total_quantity,claimed_quantity,starts_at,ends_at,created_at,updated_at)
                VALUES(:id,:campaign,'PRD-4 Test Coupon','Fixture','FIXED_AMOUNT',:value,:minimum,10,0,:starts,:ends,:now,:now)
                """,Map.of("id",UUID.randomUUID(),"campaign",campaign,"value",new BigDecimal("10.00"),"minimum",new BigDecimal("20.00"),"starts",Timestamp.from(now.minusSeconds(60)),"ends",Timestamp.from(now.plusSeconds(3600)),"now",Timestamp.from(now)));
    }
}
