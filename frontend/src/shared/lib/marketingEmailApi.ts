import {apiRequest} from './authApi';

export type CampaignEmailSettings = {
    campaignId: string;
    enabled: boolean;
    subject: string;
    preheader: string;
    headline: string;
    body: string;
    ctaLabel: string;
    version: number;
    updatedAt: string | null;
};
export type CampaignEmailWrite = Omit<CampaignEmailSettings, 'campaignId' | 'updatedAt' | 'version'>;
export type CampaignEmailPreview = {
    subject: string; preheader: string; headline: string; body: string;
    ctaLabel: string; campaignUrl: string; senderName: string; contactFooter: string;
};
export type CampaignEmailDeliveryStatus = {
    status: string; audienceCount: number; eligibleCount: number; processedCount: number; skippedCount: number;
    acceptedByProviderCount: number; pendingCount: number; failedCount: number; unknownCount: number;
    lastProgressAt: string | null; sanitizedErrorSummary: string | null; retryable: boolean; sendingEnabled: boolean;
    recipients: Array<{
        memberId: string; memberName: string | null; maskedEmail: string | null; status: string;
        reason: string | null; error: string | null; updatedAt: string | null;
    }>;
};
export type MarketingEmailPreference = {
    subscribed: boolean; policyVersion: string | null; capturedAt: string | null; withdrawnAt: string | null;
};

export async function getCampaignEmailSettings(id: string) {
    return (await apiRequest<{data: CampaignEmailSettings}>(`/api/v1/admin/campaigns/${id}/email`)).data;
}
export async function saveCampaignEmailSettings(id: string, input: CampaignEmailWrite) {
    return (await apiRequest<{data: CampaignEmailSettings}>(`/api/v1/admin/campaigns/${id}/email`, {
        method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(input),
    })).data;
}
export async function previewCampaignEmail(id: string) {
    return (await apiRequest<{data: CampaignEmailPreview}>(`/api/v1/admin/campaigns/${id}/email/preview`, {method: 'POST'})).data;
}
export async function getCampaignEmailDeliveryStatus(id: string) {
    return (await apiRequest<{data: CampaignEmailDeliveryStatus}>(`/api/v1/admin/campaigns/${id}/email-delivery`)).data;
}
export async function retryCampaignEmail(id: string) {
    return apiRequest(`/api/v1/admin/campaigns/${id}/email-delivery/retry`, {method: 'POST'});
}
export async function reconcileCampaignEmail(id: string, action: 'MARK_ACCEPTED' | 'AUTHORIZE_RESEND') {
    return apiRequest(`/api/v1/admin/campaigns/${id}/email-delivery/reconcile`, {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({action, duplicateRiskAcknowledged: action === 'AUTHORIZE_RESEND'}),
    });
}
export async function getMarketingEmailPreference() {
    return (await apiRequest<{data: MarketingEmailPreference}>('/api/v1/member/marketing-email/preferences')).data;
}
export async function updateMarketingEmailPreference(subscribed: boolean, policyVersion = 'marketing-email-v1') {
    return (await apiRequest<{data: MarketingEmailPreference}>('/api/v1/member/marketing-email/preferences', {
        method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({subscribed, policyVersion}),
    })).data;
}
