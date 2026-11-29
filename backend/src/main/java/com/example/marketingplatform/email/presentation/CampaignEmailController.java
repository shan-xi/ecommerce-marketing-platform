package com.example.marketingplatform.email.presentation;

import com.example.marketingplatform.email.application.CampaignEmailService;
import com.example.marketingplatform.identity.domain.UserPrincipal;
import org.springframework.http.MediaType;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
public class CampaignEmailController {
    private final CampaignEmailService service;
    public CampaignEmailController(CampaignEmailService service){this.service=service;}

    @GetMapping("/api/v1/admin/campaigns/{campaignId}/email")
    public Map<String,Object> settings(@PathVariable UUID campaignId){return Map.of("data",service.getSettings(campaignId));}
    @PutMapping("/api/v1/admin/campaigns/{campaignId}/email")
    public Map<String,Object> save(@PathVariable UUID campaignId,@AuthenticationPrincipal UserPrincipal principal,@RequestBody CampaignEmailService.EmailSettingsWrite input){return Map.of("data",service.saveSettings(campaignId,input,principal.userId()));}
    @PostMapping("/api/v1/admin/campaigns/{campaignId}/email/preview")
    public Map<String,Object> preview(@PathVariable UUID campaignId){return Map.of("data",service.preview(campaignId));}
    @GetMapping("/api/v1/admin/campaigns/{campaignId}/email-delivery")
    public Map<String,Object> status(@PathVariable UUID campaignId){return Map.of("data",service.deliveryStatus(campaignId));}
    @PostMapping("/api/v1/admin/campaigns/{campaignId}/email-delivery/retry")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Map<String,Object> retry(@PathVariable UUID campaignId,@AuthenticationPrincipal UserPrincipal principal){service.retryKnownFailures(campaignId,principal.userId());return Map.of("data",Map.of("campaignId",campaignId,"status","PENDING"));}

    @PostMapping("/api/v1/admin/campaigns/{campaignId}/email-delivery/reconcile")
    public Map<String,Object> reconcile(@PathVariable UUID campaignId,@AuthenticationPrincipal UserPrincipal principal,@RequestBody CampaignEmailService.ReconcileRequest input){
        service.reconcileUnknown(campaignId,principal.userId(),input);
        return Map.of("data",service.deliveryStatus(campaignId));
    }

    @GetMapping("/api/v1/member/marketing-email/preferences")
    public Map<String,Object> preference(@AuthenticationPrincipal UserPrincipal principal){return Map.of("data",service.getPreference(principal.userId()));}
    @PutMapping("/api/v1/member/marketing-email/preferences")
    public Map<String,Object> updatePreference(@AuthenticationPrincipal UserPrincipal principal,@RequestBody CampaignEmailService.PreferenceWrite input){return Map.of("data",service.updatePreference(principal.userId(),input));}

    @GetMapping(value="/marketing-email/unsubscribe",produces=MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> unsubscribePage(@RequestParam String token){
        var view=service.unsubscribePage(token);
        String html="<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Marketing email preferences</title><body style=\"font-family:Arial,sans-serif;max-width:560px;margin:48px auto;padding:24px\"><h1>Marketing email preferences</h1><p>"+escape(view.message())+"</p>"+(view.valid()?"<form method=\"post\" action=\"/marketing-email/unsubscribe\"><input type=\"hidden\" name=\"token\" value=\""+escape(token)+"\"><button type=\"submit\">Confirm unsubscribe</button></form>":"")+"</body></html>";
        return ResponseEntity.ok().header("Cache-Control","no-store").header("Referrer-Policy","no-referrer").contentType(MediaType.TEXT_HTML).body(html);
    }
    @PostMapping(value="/marketing-email/unsubscribe",consumes=MediaType.APPLICATION_FORM_URLENCODED_VALUE,produces=MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> unsubscribe(@RequestParam String token){
        boolean valid=service.unsubscribe(token,"ONE_CLICK_UNSUBSCRIBE");
        return ResponseEntity.ok().header("Cache-Control","no-store").header("Referrer-Policy","no-referrer").contentType(MediaType.TEXT_HTML).body("<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><title>Unsubscribe</title><body><h1>"+(valid?"You are unsubscribed from marketing email.":"This unsubscribe link is invalid or expired.")+"</h1></body></html>");
    }
    private static String escape(String s){return s==null?"":s.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;").replace("\"","&quot;");}
}
