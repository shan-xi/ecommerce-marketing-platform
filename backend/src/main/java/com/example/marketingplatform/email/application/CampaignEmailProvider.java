package com.example.marketingplatform.email.application;

/** Provider boundary for marketing email. Password-reset delivery remains on its existing path. */
public interface CampaignEmailProvider {
    boolean isConfigured();
    boolean isProductionReady();
    String senderName();
    String contactFooter();
    String submit(EmailMessage message);

    record EmailMessage(String recipient, String subject, String preheader, String headline, String body,
                        String ctaLabel, String campaignUrl, String unsubscribeUrl) {}

    class AmbiguousSubmissionException extends RuntimeException {
        public AmbiguousSubmissionException(Throwable cause) {
            super("Provider submission outcome is ambiguous.", cause);
        }
    }
}
