package com.example.marketingplatform.email.infrastructure;

import com.example.marketingplatform.email.application.CampaignEmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class CampaignEmailWorker {
    private static final Logger log=LoggerFactory.getLogger(CampaignEmailWorker.class);
    private final CampaignEmailService service;
    private volatile boolean recovered;
    public CampaignEmailWorker(CampaignEmailService service){this.service=service;}
    @EventListener(ApplicationReadyEvent.class)
    public void recover(){
        try { service.recoverInterrupted(); recovered=true; log.info("Campaign email worker recovery completed."); }
        catch(RuntimeException ex){ log.error("Campaign email recovery failed; verify database before continuing.",ex); throw new IllegalStateException("Campaign email recovery failed.",ex); }
    }
    @Scheduled(fixedDelayString="${app.campaign-email.poll-delay-ms:1000}")
    public void tick(){ if(!recovered)return; try{service.tickWorker();}catch(Exception ex){log.error("Campaign email worker iteration failed.",ex);} }
}
