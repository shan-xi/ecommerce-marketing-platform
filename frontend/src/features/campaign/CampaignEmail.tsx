import {useEffect, useState} from 'react';
import {
    getCampaignEmailDeliveryStatus, getCampaignEmailSettings, previewCampaignEmail,
    retryCampaignEmail, reconcileCampaignEmail, saveCampaignEmailSettings,
    type CampaignEmailDeliveryStatus, type CampaignEmailPreview, type CampaignEmailSettings
} from '../../shared/lib/marketingEmailApi';

const errorText = (e: unknown) => e instanceof Error ? e.message : 'Unable to complete the request.';
const deliveryReason = (reason: string | null, error: string | null, state: string) => {
    if (error) return error;
    const reasons: Record<string, string> = {
        MEMBER_NOT_FOUND: 'Member record could not be found.',
        MISSING_EMAIL: 'No email address is saved on this member account.',
        INVALID_EMAIL: 'The saved email address has an invalid format.',
        NO_MARKETING_OPT_IN: 'Member has not opted in to marketing email.',
        UNSUBSCRIBED_OR_WITHDRAWN: 'Member withdrew marketing email consent.',
        CONSENT_WITHDRAWN_BEFORE_SEND: 'Marketing email consent was withdrawn before sending.',
    };
    if (reason) return reasons[reason] || reason.replaceAll('_', ' ').toLowerCase();
    if (state === 'PENDING' || state === 'PROCESSING') return 'Waiting for the email worker.';
    if (state === 'ACCEPTED') return 'Accepted by the email provider.';
    return 'No additional details are available.';
};

export function CampaignEmail({campaignId, editable}: {campaignId: string; editable: boolean}) {
    const [settings,setSettings]=useState<CampaignEmailSettings|null>(null);
    const [status,setStatus]=useState<CampaignEmailDeliveryStatus|null>(null);
    const [preview,setPreview]=useState<CampaignEmailPreview|null>(null);
    const [busy,setBusy]=useState(false);
    const [loading,setLoading]=useState(true);
    const [error,setError]=useState('');
    const [notice,setNotice]=useState('');
    async function load(){setLoading(true);setError('');setSettings(null);setStatus(null);setPreview(null);try{const s=await getCampaignEmailSettings(campaignId);setSettings(s);if(!editable){setStatus(await getCampaignEmailDeliveryStatus(campaignId))}}catch(e){setError(errorText(e))}finally{setLoading(false)}}
    useEffect(()=>{void load()},[campaignId,editable]);
    function update<K extends keyof CampaignEmailSettings>(key:K,value:CampaignEmailSettings[K]){setSettings(s=>s?{...s,[key]:value}:s)}
    async function save(){if(!settings)return;setBusy(true);setError('');setNotice('');try{const saved=await saveCampaignEmailSettings(campaignId,{enabled:settings.enabled,subject:settings.subject,preheader:settings.preheader,headline:settings.headline,body:settings.body,ctaLabel:settings.ctaLabel});setSettings(saved);setNotice('Campaign email settings saved. No email has been sent.')}catch(e){setError(errorText(e))}finally{setBusy(false)}}
    async function showPreview(){setBusy(true);setError('');try{setPreview(await previewCampaignEmail(campaignId))}catch(e){setError(errorText(e))}finally{setBusy(false)}}
    async function retry(){if(!window.confirm('Retry only known-not-accepted, retryable email failures? ACCEPTED and UNKNOWN records will not be resent.'))return;setBusy(true);setError('');try{await retryCampaignEmail(campaignId);setNotice('Eligible failed email deliveries were queued for retry.');setStatus(await getCampaignEmailDeliveryStatus(campaignId))}catch(e){setError(errorText(e))}finally{setBusy(false)}}
    async function reconcile(action:'MARK_ACCEPTED'|'AUTHORIZE_RESEND'){const prompt=action==='MARK_ACCEPTED'?'Confirm that provider logs or another external record show these UNKNOWN messages were accepted. Mark them as accepted?':'WARNING: Resending UNKNOWN messages may send duplicate marketing emails if the provider accepted the original. Do you explicitly acknowledge this duplicate risk and authorize resend?';if(!window.confirm(prompt))return;setBusy(true);setError('');try{await reconcileCampaignEmail(campaignId,action);setNotice(action==='MARK_ACCEPTED'?'UNKNOWN outcomes were marked as accepted and audited.':'UNKNOWN outcomes were queued for Admin-authorized resend; the duplicate risk acknowledgement was audited.');setStatus(await getCampaignEmailDeliveryStatus(campaignId))}catch(e){setError(errorText(e))}finally{setBusy(false)}}
    if(loading)return <p className="state">Loading campaign email…</p>;
    return <section className="campaign-email-panel">
        <div className="editor-title"><h3>Campaign Email Push</h3><span className="muted">Optional channel · Default off</span></div>
        {error&&<p className="error-message" role="alert">{error}</p>}{notice&&<p className="success-message" role="status">{notice}</p>}
        {settings&&<>
            <label className="field field-check"><input type="checkbox" checked={settings.enabled} disabled={!editable||busy} onChange={e=>update('enabled',e.target.checked)}/> Enable marketing email for this campaign</label>
            {settings.enabled&&<div className="form-grid">
                <label className="field">Email Subject<input maxLength={160} value={settings.subject} disabled={!editable||busy} onChange={e=>update('subject',e.target.value)}/><small>{settings.subject.length}/160</small></label>
                <label className="field">Preheader (optional)<input maxLength={200} value={settings.preheader||''} disabled={!editable||busy} onChange={e=>update('preheader',e.target.value)}/><small>{(settings.preheader||'').length}/200</small></label>
                <label className="field">Email Headline<input maxLength={200} value={settings.headline} disabled={!editable||busy} onChange={e=>update('headline',e.target.value)}/><small>{settings.headline.length}/200</small></label>
                <label className="field">CTA Label (optional)<input maxLength={80} value={settings.ctaLabel||''} disabled={!editable||busy} onChange={e=>update('ctaLabel',e.target.value)}/><small>Default: View campaign</small></label>
                <label className="field" style={{gridColumn:'1 / -1'}}>Email Body<textarea maxLength={10000} rows={8} value={settings.body} disabled={!editable||busy} onChange={e=>update('body',e.target.value)}/><small>{settings.body.length}/10,000 · English only · Plain text content</small></label>
            </div>}
            {editable&&<div className="editor-actions"><button type="button" disabled={busy} onClick={()=>void save()}>Save Email Settings</button><button type="button" className="secondary" disabled={busy} onClick={()=>void showPreview()}>Preview Email</button></div>}
            {!editable&&settings.enabled&&<div className="editor-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>void showPreview()}>Preview Saved Email</button></div>}
            {preview&&<div className="ui-preview email-preview"><p className="eyebrow">ADMIN PREVIEW · NO EMAIL SENT</p><p><strong>Subject:</strong> {preview.subject}</p>{preview.preheader&&<p><strong>Preheader:</strong> {preview.preheader}</p>}<h2>{preview.headline}</h2><p style={{whiteSpace:'pre-wrap'}}>{preview.body}</p><p><a href={preview.campaignUrl} target="_blank" rel="noreferrer">{preview.ctaLabel}</a></p><small>{preview.senderName} · {preview.contactFooter}</small></div>}
        </>}
        {!editable&&<div className="delivery-panel"><div className="editor-title"><h4>Email Delivery</h4><button type="button" className="secondary" disabled={busy} onClick={()=>void load()}>Refresh</button></div>{status&&status.status!=='NOT_CONFIGURED'?<><div className="delivery-stats"><span><strong>{status.status}</strong><small>Job Status</small></span><span><strong>{status.audienceCount}</strong><small>Audience</small></span><span><strong>{status.eligibleCount}</strong><small>Eligible</small></span><span><strong>{status.acceptedByProviderCount}</strong><small>Accepted by provider</small></span><span><strong>{status.skippedCount}</strong><small>Skipped</small></span><span><strong>{status.pendingCount}</strong><small>Pending</small></span><span><strong>{status.failedCount}</strong><small>Failed</small></span><span><strong>{status.unknownCount}</strong><small>Unknown</small></span></div>{status.recipients?.length>0&&<div className="delivery-recipient-results"><h5>Recipient Results</h5><p className="muted">Each audience member is processed independently. An invalid email is skipped without blocking other valid recipients. Marketing email consent is still required.</p><div className="table-scroll"><table className="data-table"><thead><tr><th>Member</th><th>Email</th><th>Status</th><th>Reason / Result</th></tr></thead><tbody>{status.recipients.map(recipient=><tr key={recipient.memberId}><td>{recipient.memberName||'Unknown member'}</td><td>{recipient.maskedEmail||'No email'}</td><td><strong>{recipient.status}</strong></td><td>{deliveryReason(recipient.reason,recipient.error,recipient.status)}</td></tr>)}</tbody></table></div></div>}{status.lastProgressAt&&<p className="muted">Last progress: {new Date(status.lastProgressAt).toLocaleString()}</p>}{status.sanitizedErrorSummary&&<p className="error-message">{status.sanitizedErrorSummary}</p>}{status.retryable&&<button type="button" disabled={busy||!status.sendingEnabled} onClick={()=>void retry()}>Retry Eligible Failures</button>}{status.unknownCount>0&&<div className="editor-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>void reconcile('MARK_ACCEPTED')}>Reconcile as Accepted</button><button type="button" className="danger" disabled={busy||!status.sendingEnabled} onClick={()=>void reconcile('AUTHORIZE_RESEND')}>Authorize Resend (Duplicate Risk)</button></div>}<p className="muted">Accepted by provider does not mean delivered or read. UNKNOWN outcomes are not automatically resent. {status.sendingEnabled?'The email worker is enabled.':'Sending is disabled by CAMPAIGN_EMAIL_SENDING_ENABLED=false.'}</p></>:<p className="muted">No email delivery job was created for this campaign.</p>}</div>}
        {editable&&<p className="muted">Email content is independent of the in-app message. Preview does not send email. Personalization placeholders and test sends are not supported.</p>}
    </section>;
}
