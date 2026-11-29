import {useEffect, useRef, useState} from 'react';
import {getMemberInbox, type MemberMessage, recordCampaignEvent} from '../../shared/lib/engagementApi';

function messageDate(value: string) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '送達時間未提供' : date.toLocaleString('zh-TW', {dateStyle: 'medium', timeStyle: 'short'});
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
        <div className="inbox-card-content"><p className="card-label"><span>{message.campaignName || '活動訊息'}</span><time dateTime={message.deliveredAt}>{messageDate(message.deliveredAt)}</time></p>
            <h3>{message.title || '活動通知'}</h3><p className="inbox-body">{message.body}</p></div>
        <button type="button" onClick={() => void openCampaign()} disabled={opening} aria-busy={opening}>{opening ? '開啟中…' : '查看活動'}</button>
    </article>;
}
export function MemberInbox() {
    const [messages, setMessages] = useState<MemberMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    async function refresh() {
        setLoading(true); setError(null);
        try { setMessages((await getMemberInbox()).data); }
        catch (cause) { setError(cause instanceof Error ? cause.message : '無法載入訊息。'); }
        finally { setLoading(false); }
    }
    useEffect(() => { void refresh(); }, []);
    return <section className="experience-shell inbox-shell" aria-labelledby="member-inbox-title">
        <div className="experience-heading"><div><p className="eyebrow">DELIVERED MESSAGES</p><h2 id="member-inbox-title">會員訊息匣</h2><p className="inbox-subtitle">活動通知依送達時間顯示；開啟活動前會記錄點擊事件。</p></div><span>{loading ? '載入中' : `${messages.length} 則`}</span></div>
        {loading && <p className="state" role="status" aria-live="polite">正在載入訊息…</p>}
        {error && <div className="inbox-error"><p className="error-message" role="alert">{error}</p><button className="secondary" type="button" onClick={() => void refresh()}>重新載入訊息</button></div>}
        {!loading && !error && messages.length === 0 && <div className="inbox-empty"><span className="empty-symbol">✉</span><h3>目前沒有已送達的活動訊息</h3><p>收到活動通知後，訊息會出現在這裡。</p><a href="/member">回會員首頁</a></div>}
        {!loading && !error && messages.length > 0 && <div className="inbox-list">{messages.map(message => <InboxCard key={message.id} message={message}/>)}</div>}
    </section>;
}
