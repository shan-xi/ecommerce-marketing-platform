import {useEffect, useRef, useState} from 'react';
import {getMemberInbox, type MemberMessage, recordCampaignEvent} from '../../shared/lib/engagementApi';

function messageDate(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Delivery time not provided' : date.toLocaleString('en-US', {dateStyle: 'medium', timeStyle: 'short'});
}
function InboxCard({message}: { message: MemberMessage }) {
    const element = useRef<HTMLElement | null>(null);
    const impressionSent = useRef(false);
    const [opening, setOpening] = useState(false);
    useEffect(() => {
        const node = element.current;
        if (!node || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5) && !impressionSent.current) {
                impressionSent.current = true;
                void recordCampaignEvent(message.campaignId, 'IMPRESSION', message.id).catch(() => undefined);
                observer.disconnect();
            }
        }, {threshold: 0.5});
        observer.observe(node);
        return () => observer.disconnect();
    }, [message.campaignId, message.id]);
    async function openCampaign() {
        if (opening) return;
        setOpening(true);
        try {
            // Preserve the established behavior: complete the CLICK event before navigation.
            await recordCampaignEvent(message.campaignId, 'CLICK', message.id);
        } catch (error) {
            // Tracking failure must not block the campaign destination.
            console.error('Unable to record campaign click:', error);
        } finally {
            window.location.assign(`/campaigns/${message.campaignId}`);
        }
    }
    return <article className="inbox-card" ref={node => {element.current = node;}}>
        <div className="inbox-card-content"><p className="card-label"><span>{message.campaignName || 'Campaign Message'}</span><time dateTime={message.deliveredAt}>{messageDate(message.deliveredAt)}</time></p>
            <h3>{message.title || 'Campaign Notification'}</h3><p className="inbox-body">{message.body}</p></div>
        <button type="button" onClick={() => void openCampaign()} disabled={opening} aria-busy={opening}>{opening ? 'Opening…' : 'View Campaign'}</button>
    </article>;
}
export function MemberInbox() {
    const [messages, setMessages] = useState<MemberMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    async function refresh() {
        setLoading(true); setError(null);
        try { setMessages((await getMemberInbox()).data); }
        catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load messages.'); }
        finally { setLoading(false); }
    }
    useEffect(() => { void refresh(); }, []);
    return <section className="experience-shell inbox-shell" aria-labelledby="member-inbox-title">
        <div className="experience-heading"><div><p className="eyebrow">DELIVERED MESSAGES</p><h2 id="member-inbox-title">Member Inbox</h2><p className="inbox-subtitle">Campaign notifications are displayed by delivery time. A click event is recorded before opening a campaign.</p></div><span>{loading ? 'Loading' : `${messages.length}  messages`}</span></div>
        {loading && <p className="state" role="status" aria-live="polite">Loading messages…</p>}
        {error && <div className="inbox-error"><p className="error-message" role="alert">{error}</p><button className="secondary" type="button" onClick={() => void refresh()}>Reload Messages</button></div>}
        {!loading && !error && messages.length === 0 && <div className="inbox-empty"><span className="empty-symbol">✉</span><h3>No delivered campaign messages yet</h3><p>Delivered campaign notifications will appear here.</p><a href="/member">Back to Member Home</a></div>}
        {!loading && !error && messages.length > 0 && <div className="inbox-list">{messages.map(message => <InboxCard key={message.id} message={message}/>)}</div>}
    </section>;
}
