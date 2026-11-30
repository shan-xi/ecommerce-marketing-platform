import {useCallback, useEffect, useState} from 'react';
import {
    type CampaignMessage,
    type DeliveryStatus,
    getCampaignMessage,
    getDeliveryStatus,
    pauseCampaign,
    publishCampaign,
    retryDelivery,
    saveCampaignMessage
} from '../../shared/lib/campaignApi';
import {AuthApiError} from '../../shared/lib/authApi';

type Props = { campaignId: string; campaignStatus: string; onUpdated: () => void };
const errorText = (e: unknown) => e instanceof Error ? e.message : 'An unexpected error occurred.';

export function CampaignLifecycle({campaignId, campaignStatus, onUpdated}: Props) {
    const [message, setMessage] = useState<CampaignMessage | null>(null);
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [delivery, setDelivery] = useState<DeliveryStatus | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const refresh = useCallback(async () => {
        setError(null);
        setLoading(true);
        if (campaignStatus === 'DRAFT') {
            try {
                const m = await getCampaignMessage(campaignId);
                setMessage(m);
                setTitle(m.title);
                setBody(m.body);
            } catch (e) {
                if (e instanceof AuthApiError && e.status === 404) {
                    setMessage(null);
                    setTitle('');
                    setBody('');
                } else setError(errorText(e));
            }
        } else {
            setMessage(null);
            try {
                setDelivery(await getDeliveryStatus(campaignId));
            } catch (e) {
                setDelivery(null);
                setError(errorText(e));
            }
        }
        setLoading(false);
    }, [campaignId, campaignStatus]);
    useEffect(() => {
        void refresh();
    }, [refresh]);

    async function save() {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const m = await saveCampaignMessage(campaignId, title, body);
            setMessage(m);
            setNotice('Campaign message saved.');
        } catch (e) {
            setError(errorText(e));
        } finally {
            setBusy(false);
        }
    }

    async function publish() {
        if (!window.confirm('Publish this campaign? Publishing creates an immutable delivery snapshot from the saved audience and starts message delivery.')) return;
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const result = await publishCampaign(campaignId);
            setNotice(result.warningCode === 'NO_AUDIENCE_MEMBERS' ? 'Campaign published, but the audience contains zero members.' : `Campaign published. Audience: ${result.audienceCount}  members; messages are being delivered.`);
            await onUpdated();
        } catch (e) {
            setError(errorText(e));
        } finally {
            setBusy(false);
        }
    }

    async function pause() {
        if (!window.confirm('Pause this campaign? Message deliveries already submitted will continue.')) return;
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            await pauseCampaign(campaignId);
            setNotice('Campaign paused. Submitted message deliveries will continue.');
            await onUpdated();
        } catch (e) {
            setError(errorText(e));
        } finally {
            setBusy(false);
        }
    }

    async function retry() {
        if (!window.confirm('Retry failed deliveries?')) return;
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            await retryDelivery(campaignId);
            setNotice('Manual retry submitted.');
            await refresh();
        } catch (e) {
            setError(errorText(e));
        } finally {
            setBusy(false);
        }
    }

    return <section className="campaign-lifecycle">
        <div className="editor-title"><h3>Message & Publication</h3><span
            className="muted">{campaignStatus}</span></div>
        {error && <p className="error-message" role="alert">{error}</p>}{notice &&
        <p className="success-message" role="status">{notice}</p>}
        {campaignStatus === 'DRAFT' && <>
            <label>In-app Message Title<input maxLength={160} required value={title}
                                              onChange={e => setTitle(e.target.value)}
                                              placeholder="Up to 160 characters"/></label>
            <label>In-app Message Body<textarea maxLength={10000} rows={5} required value={body}
                                                onChange={e => setBody(e.target.value)}
                                                placeholder="Up to 10,000 characters"/></label>
            <div className="editor-actions">
                <button type="button" disabled={busy || !title.trim() || !body.trim()} onClick={() => void save()}>Save
                    Message
                </button>
                <button type="button" disabled={busy || !message} onClick={() => void publish()}>Publish Campaign</button>
            </div>
            <p className="muted">Before publishing, the campaign must have one message, at least one coupon with a positive quantity, and the current time must be within the campaign period.</p>
        </>}
        {campaignStatus === 'ACTIVE' && <div className="editor-actions">
            <button type="button" className="secondary" disabled={busy} onClick={() => void pause()}>Pause Campaign</button>
        </div>}
        {(campaignStatus === 'ACTIVE' || campaignStatus === 'PAUSED' || campaignStatus === 'ENDED') &&
            <div className="delivery-panel">
                <div className="editor-title"><h4>Message Delivery</h4>
                    <button type="button" className="secondary" disabled={busy}
                            onClick={() => void refresh()}>Refresh
                    </button>
                </div>
                {loading ? <p className="notice-message" role="status">Loading delivery status…</p> : delivery ? <>
                    <div className="delivery-stats">
                        <span><strong>{delivery.status}</strong><small>Status</small></span><span><strong>{delivery.processedCount}/{delivery.totalCount}</strong><small>Processed / Target</small></span><span><strong>{delivery.attemptCount}/3</strong><small>Automatic Retry Attempts</small></span>
                    </div>
                    {delivery.lastError && <p className="error-message">{delivery.lastError}</p>}
                    {delivery.retryable &&
                        <button type="button" disabled={busy || loading} onClick={() => void retry()}>Retry Failed Delivery</button>}
                    {!delivery.retryable && <p className="muted">Manual retry is not available for the current status.</p>}
                </> : <p className="muted">Delivery status is not available yet.</p>}
                <p className="muted">Delivery uses an immutable audience snapshot. Pausing does not cancel submitted delivery jobs.</p>
            </div>}
        {campaignStatus !== 'DRAFT' && campaignStatus !== 'ACTIVE' && campaignStatus !== 'PAUSED' &&
            <p className="muted">Message and publication controls are unavailable for this campaign status.</p>}
    </section>;
}
