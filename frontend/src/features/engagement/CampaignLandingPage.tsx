import {useEffect, useRef, useState} from 'react';
import {AuthApiError} from '../../shared/lib/authApi';
import {useAuth} from '../auth/AuthProvider';
import {
    claimCampaignCoupon,
    getPublicCampaign,
    getPublicCoupons,
    type LandingCampaign,
    type PublicCoupon,
    recordCampaignEvent
} from '../../shared/lib/engagementApi';

const errorMessage = (error: unknown) => error instanceof AuthApiError
    ? error.message : error instanceof Error ? error.message : '目前無法載入活動，請稍後重試。';
const dateTime = (value: string) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? '日期未提供' : date.toLocaleString('zh-TW', {dateStyle: 'medium', timeStyle: 'short'}); };
const unavailableLabel = (reason: string | null) => ({COUPON_SOLD_OUT: '優惠券已額滿', COUPON_NOT_STARTED: '優惠券尚未開始', COUPON_EXPIRED: '優惠券已過期', MEMBER_NOT_ELIGIBLE: '不符合活動受眾資格', CAMPAIGN_NOT_ACTIVE: '活動目前未開放領取'} as Record<string, string>)[reason ?? ''] ?? '目前不可領取';

export function CampaignLandingPage({campaignId}: { campaignId: string }) {
    const {user} = useAuth();
    const [campaign, setCampaign] = useState<LandingCampaign | null>(null);
    const [coupons, setCoupons] = useState<PublicCoupon[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [claiming, setClaiming] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [claimError, setClaimError] = useState<string | null>(null);
    const claimKeys = useRef(new Map<string, string>());
    const viewRecorded = useRef<string | null>(null);
    const requestSequence = useRef(0);

    async function refresh() {
        const requestId = ++requestSequence.current;
        setLoading(true);
        setError(null);
        try {
            const [page, couponPage] = await Promise.all([getPublicCampaign(campaignId), getPublicCoupons(campaignId)]);
            if (requestId !== requestSequence.current) return;
            setCampaign(page);
            setCoupons(couponPage.data);
            couponPage.data.filter(coupon => coupon.memberStatus === 'ALREADY_CLAIMED').forEach(coupon => {
                claimKeys.current.delete(coupon.id);
                try {
                    sessionStorage.removeItem(`phase8:claim:${campaignId}:${coupon.id}`);
                } catch { /* Ignore unavailable storage. */
                }
            });
            if (user?.role === 'MEMBER' && viewRecorded.current !== campaignId) {
                viewRecorded.current = campaignId;
                void recordCampaignEvent(campaignId, 'LANDING_PAGE_VIEW').catch(() => undefined);
            }
        } catch (cause) {
            if (requestId === requestSequence.current) setError(errorMessage(cause));
        } finally {
            if (requestId === requestSequence.current) setLoading(false);
        }
    }

    useEffect(() => {
        void refresh();
        return () => {
            requestSequence.current += 1;
        };
    }, [campaignId, user?.role]);

    function beginLogin() {
        const returnTo = `/campaigns/${campaignId}`;
        window.location.assign(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    }

    async function claim(coupon: PublicCoupon) {
        if (user?.role !== 'MEMBER') {
            beginLogin();
            return;
        }
        setClaiming(coupon.id);
        setNotice(null);
        setClaimError(null);
        const storageKey = `phase8:claim:${campaignId}:${coupon.id}`;
        let storedKey: string | null = null;
        try {
            storedKey = sessionStorage.getItem(storageKey);
        } catch { /* Storage may be disabled. */
        }
        const key = claimKeys.current.get(coupon.id) ?? storedKey ?? crypto.randomUUID();
        claimKeys.current.set(coupon.id, key);
        try {
            sessionStorage.setItem(storageKey, key);
        } catch { /* Keep the in-memory idempotency key. */
        }
        try {
            const result = await claimCampaignCoupon(campaignId, coupon.id, key);
            claimKeys.current.delete(coupon.id);
            try {
                sessionStorage.removeItem(storageKey);
            } catch { /* Ignore unavailable storage. */
            }
            setNotice(`領取成功！領取編號：${result.data.claimId}`);
            await refresh();
        } catch (cause) {
            setClaimError(errorMessage(cause));
        } finally {
            setClaiming(null);
        }
    }

    if (loading) return <section className="experience-shell" aria-live="polite">正在載入活動內容…</section>;
    if (error || !campaign) return <section className="experience-shell"><h2>無法顯示活動</h2><p
        className="error-message" role="alert">{error ?? '找不到此活動。'}</p>
        <button onClick={() => void refresh()}>重新載入</button>
    </section>;

    const eligible = user?.role === 'MEMBER' ? campaign.memberState?.eligible === true : null;
    const campaignStateLabel = campaign.status === 'ACTIVE' ? '進行中' : campaign.status === 'PAUSED' ? '已暫停' : '已結束';
    return <article className="experience-shell campaign-landing-shell">
        <div className="campaign-landing-header"><p className="eyebrow">CAMPAIGN · {campaign.status}</p><span className={`campaign-state-pill ${campaign.status.toLowerCase()}`}>{campaignStateLabel}</span>
            <h1>{campaign.name}</h1>{campaign.description && <p className="experience-description">{campaign.description}</p>}
            <div className="campaign-period"><span>活動期間</span><strong>{dateTime(campaign.startsAt)} – {dateTime(campaign.endsAt)}</strong></div>
        </div>
        <section className="landing-copy"><h2>{campaign.landingPage.headline}</h2><p>{campaign.landingPage.body}</p></section>
        <section className="coupon-section" aria-labelledby="campaign-coupons-heading">
            <div className="experience-heading"><div><p className="eyebrow">CAMPAIGN OFFERS</p><h2 id="campaign-coupons-heading">活動優惠券</h2></div><span>{coupons.length} 張</span></div>
            {eligible === false && <p className="notice-message" role="status">此會員不在本活動發布時的目標受眾名單中，因此無法領取優惠券。</p>}
            {user?.role === 'ADMIN' && <p className="notice-message" role="status">目前使用管理員帳號；請使用會員帳號登入以查看會員資格及領取優惠券。</p>}
            {user == null && <p className="notice-message">登入會員後，仍需由你手動按下領取按鈕。登入不會自動領券。</p>}
            {notice && <p className="success-message" role="status" aria-live="polite">{notice}</p>}
            {claimError && <p className="error-message" role="alert">{claimError}</p>}
            {coupons.length === 0 ? <div className="landing-empty"><p className="muted">此活動目前沒有可展示的優惠券。</p></div> : coupons.map(coupon => {
                const statusText = coupon.memberStatus === 'ALREADY_CLAIMED' ? '已領取'
                    : coupon.memberStatus === 'NOT_ELIGIBLE' ? '不符合資格'
                        : coupon.memberStatus === 'AVAILABLE' ? '可領取' : unavailableLabel(coupon.unavailableReason);
                const canClaim = coupon.memberStatus === 'AVAILABLE' && campaign.claimable && (user?.role === 'MEMBER' ? eligible === true : user == null);
                return <article className="landing-coupon-card" key={coupon.id}>
                    <div className="landing-coupon-main"><div className="landing-coupon-top"><span className="coupon-tag">COUPON</span><span className={`coupon-status ${coupon.memberStatus.toLowerCase()}`}>{statusText}</span></div>
                        <h3>{coupon.name}</h3>{coupon.description && <p>{coupon.description}</p>}
                        <p className="coupon-value">{coupon.discountType === 'PERCENTAGE' ? `${coupon.discountValue}% 折扣` : `$${coupon.discountValue.toLocaleString('zh-TW')} 折抵`}</p>
                        <dl className="landing-coupon-details"><dt>剩餘數量</dt><dd>{coupon.remainingQuantity.toLocaleString('zh-TW')} / {coupon.totalQuantity.toLocaleString('zh-TW')}</dd><dt>有效期間</dt><dd>{dateTime(coupon.startsAt)} 至 {dateTime(coupon.endsAt)}</dd>{coupon.minimumOrderAmount !== null && <><dt>最低消費</dt><dd>{coupon.minimumOrderAmount.toLocaleString('zh-TW')}</dd></>}</dl>
                        {coupon.unavailableReason && <p className="coupon-unavailable-reason">{unavailableLabel(coupon.unavailableReason)}</p>}
                    </div><div className="coupon-action">{canClaim && <button type="button" disabled={claiming !== null} onClick={() => void claim(coupon)} aria-busy={claiming === coupon.id}>{claiming === coupon.id ? '領取中…' : user?.role === 'MEMBER' ? '立即領取' : '登入會員領取'}</button>}
                        {coupon.memberStatus === 'AVAILABLE' && user?.role === 'MEMBER' && eligible === false && <span className="muted">無法領取</span>}
                        {coupon.memberStatus === 'AVAILABLE' && user?.role === 'ADMIN' && <span className="muted">會員限定</span>}
                    </div>
                </article>;
            })}
        </section>
        {campaign.status !== 'ACTIVE' && <p className="notice-message" role="status">活動{campaign.status === 'PAUSED' ? '已暫停' : '已結束'}，仍可瀏覽活動內容，但不能領取新的優惠券。</p>}
    </article>;

}
