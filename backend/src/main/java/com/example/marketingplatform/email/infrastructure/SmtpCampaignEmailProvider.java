package com.example.marketingplatform.email.infrastructure;

import com.example.marketingplatform.email.application.CampaignEmailProvider;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Objects;

@Component
public class SmtpCampaignEmailProvider implements CampaignEmailProvider {
    private final ObjectProvider<JavaMailSender> mailProvider;
    private final String mailHost;
    private final String mailFrom;
    private final String senderName;
    private final String replyTo;
    private final String contactFooter;

    public SmtpCampaignEmailProvider(ObjectProvider<JavaMailSender> mailProvider,
            @Value("${spring.mail.host:}") String mailHost,
            @Value("${app.campaign-email.from:${CAMPAIGN_EMAIL_FROM:${MAIL_FROM:}}}") String mailFrom,
            @Value("${app.campaign-email.sender-name:${CAMPAIGN_EMAIL_SENDER_NAME:MarketFlow}}") String senderName,
            @Value("${app.campaign-email.reply-to:${CAMPAIGN_EMAIL_REPLY_TO:}}") String replyTo,
            @Value("${app.campaign-email.contact-footer:${CAMPAIGN_EMAIL_CONTACT_FOOTER:}}") String contactFooter) {
        this.mailProvider=mailProvider;
        this.mailHost=mailHost;
        this.mailFrom=mailFrom;
        this.senderName=senderName;
        this.replyTo=replyTo;
        this.contactFooter=contactFooter;
    }

    @Override
    public boolean isConfigured() {
        return mailProvider.getIfAvailable()!=null && mailHost!=null && !mailHost.isBlank()
                && validEmail(mailFrom) && senderName!=null && !senderName.isBlank()
                && !senderName.matches("(?s).*\\p{Cntrl}.*");
    }

    @Override
    public boolean isProductionReady() {
        return isConfigured() && validEmail(replyTo)
                && contactFooter!=null && !contactFooter.isBlank()
                && !mailHost.toLowerCase(Locale.ROOT).contains("gmail.com");
    }

    @Override public String senderName(){return senderName;}
    @Override public String contactFooter(){return contactFooter;}

    @Override
    public String submit(EmailMessage content) {
        JavaMailSender sender=mailProvider.getIfAvailable();
        if(sender==null || mailHost==null || mailHost.isBlank() || mailFrom==null || mailFrom.isBlank())
            throw new IllegalStateException("Campaign email provider is not configured.");
        boolean submissionStarted=false;
        try {
            MimeMessage message=sender.createMimeMessage();
            MimeMessageHelper helper=new MimeMessageHelper(message,true,StandardCharsets.UTF_8.name());
            helper.setFrom(mailFrom,senderName);
            if(replyTo!=null&&!replyTo.isBlank()) helper.setReplyTo(replyTo);
            helper.setTo(content.recipient());
            helper.setSubject(content.subject());
            String plain=plainText(content);
            String html=htmlText(content);
            helper.setText(plain,html);
            message.setHeader("List-Unsubscribe","<"+content.unsubscribeUrl()+">");
            message.setHeader("List-Unsubscribe-Post","List-Unsubscribe=One-Click");
            submissionStarted=true;
            sender.send(message);
            return message.getMessageID();
        } catch(MailAuthenticationException | MailSendException ex) {
            throw ex;
        } catch(Exception ex) {
            if(submissionStarted) throw new AmbiguousSubmissionException(ex);
            throw new IllegalStateException("Unable to prepare campaign email message.",ex);
        }
    }

    private String plainText(EmailMessage c) {
        return (c.preheader()==null?"":c.preheader()+"\n\n")+c.headline()+"\n\n"+c.body()+"\n\n"
                +c.ctaLabel()+": "+c.campaignUrl()+"\n\n"+senderName+"\n"+contactFooter+"\nUnsubscribe: "+c.unsubscribeUrl();
    }

    private String htmlText(EmailMessage c) {
        return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head>"
                +"<body style=\"font-family:Arial,sans-serif;line-height:1.6;color:#20242a\"><div style=\"display:none;max-height:0;overflow:hidden;opacity:0;color:transparent\">"
                +escape(c.preheader())+"</div><div style=\"max-width:600px;margin:auto;padding:24px\"><h1>"+escape(c.headline())+"</h1><p>"
                +escape(c.body()).replace("\r\n","\n").replace("\r","\n").replace("\n","<br>")+"</p><p><a href=\""+escape(c.campaignUrl())
                +"\" style=\"display:inline-block;padding:12px 20px;background:#2457c5;color:#fff;text-decoration:none\">"+escape(c.ctaLabel())
                +"</a></p><hr><p>"+escape(senderName)+"<br>"+escape(contactFooter)+"</p><p><a href=\""+escape(c.unsubscribeUrl())
                +"\">Unsubscribe</a></p></div></body></html>";
    }

    private static boolean validEmail(String value) {
        return value!=null && value.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    }

    private static String escape(String value) {
        return Objects.toString(value,"").replace("&","&amp;").replace("<","&lt;").replace(">","&gt;")
                .replace("\"","&quot;").replace("'","&#39;");
    }
}
