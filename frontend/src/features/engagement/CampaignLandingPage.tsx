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
    ? error.message : error instanceof Error ? error.message : 'Unable to load this campaign. Please try again later.';
const dateTime = (value: string) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Date not provided' : date.toLocaleString('en-US', {dateStyle: 'medium', timeStyle: 'short'}); };
const unavailableLabel = (reason: string | null) => ({COUPON_SOLD_OUT: 'Coupon sold out', COUPON_NOT_STARTED: 'Coupon not yet available', COUPON_EXPIRED: 'Coupon expired', MEMBER_NOT_ELIGIBLE: 'Not eligible for this campaign audience', CAMPAIGN_NOT_ACTIVE: 'Campaign is not currently accepting claims'} as Record<string, string>)[reason ?? ''] ?? 'Currently unavailable to claim';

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
            setNotice(`Coupon claimed successfully! Claim ID: ${result.data.claimId}`);
            await refresh();
        } catch (cause) {
            setClaimError(errorMessage(cause));
        } finally {
            setClaiming(null);
        }
    }

    if (loading) return <section className="experience-shell" aria-live="polite">Loading campaign content…</section>;
    if (error || !campaign) return <section className="experience-shell"><h2>Unable to Display Campaign</h2><p
        className="error-message" role="alert">{error ?? 'Campaign not found.'}</p>
        <button onClick={() => void refresh()}>Reload</button>
    </section>;

    const eligible = user?.role === 'MEMBER' ? campaign.memberState?.eligible === true : null;
    const campaignStateLabel = campaign.status === 'ACTIVE' ? 'Active' : campaign.status === 'PAUSED' ? 'Paused' : 'Ended';
    return <article className="experience-shell campaign-landing-shell">
        <div className="campaign-landing-header"><p className="eyebrow">CAMPAIGN · {campaign.status}</p><span className={`campaign-state-pill ${campaign.status.toLowerCase()}`}>{campaignStateLabel}</span>
            <h1>{campaign.name}</h1>{campaign.description && <p className="experience-description">{campaign.description}</p>}
            <div className="campaign-period"><span>Campaign Period</span><strong>{dateTime(campaign.startsAt)} – {dateTime(campaign.endsAt)}</strong></div>
        </div>
        <section className="landing-copy"><h2>{campaign.landingPage.headline}</h2><p>{campaign.landingPage.body}</p></section>
        <section className="coupon-section" aria-labelledby="campaign-coupons-heading">
            <div className="experience-heading"><div><p className="eyebrow">CAMPAIGN OFFERS</p><h2 id="campaign-coupons-heading">Campaign Coupons</h2></div><span>{coupons.length} coupons</span></div>
            {eligible === false && <p className="notice-message" role="status">This member was not included in the target audience when the campaign was published and cannot claim its coupons.</p>}
            {user?.role === 'ADMIN' && <p className="notice-message" role="status">You are signed in as an administrator. Sign in with a member account to check eligibility and claim coupons.</p>}
            {user == null && <p className="notice-message">After signing in as a member, you must still click the claim button manually. Signing in does not automatically claim coupons.</p>}
            {notice && <p className="success-message" role="status" aria-live="polite">{notice}</p>}
            {claimError && <p className="error-message" role="alert">{claimError}</p>}
            {coupons.length === 0 ? <div className="landing-empty"><p className="muted">There are no coupons available to display for this campaign.</p></div> : coupons.map(coupon => {
                const statusText = coupon.memberStatus === 'ALREADY_CLAIMED' ? 'Claimed'
                    : coupon.memberStatus === 'NOT_ELIGIBLE' ? 'Not Eligible'
                        : coupon.memberStatus === 'AVAILABLE' ? 'Available to Claim' : unavailableLabel(coupon.unavailableReason);
                const canClaim = coupon.memberStatus === 'AVAILABLE' && campaign.claimable && (user?.role === 'MEMBER' ? eligible === true : user == null);
                return <article className="landing-coupon-card" key={coupon.id}>
                    <div className="landing-coupon-main"><div className="landing-coupon-top"><span className="coupon-tag">COUPON</span><span className={`coupon-status ${coupon.memberStatus.toLowerCase()}`}>{statusText}</span></div>
                        <h3>{coupon.name}</h3>{coupon.description && <p>{coupon.description}</p>}
                        <p className="coupon-value">{coupon.discountType === 'PERCENTAGE' ? `${coupon.discountValue}% Discount` : `$${coupon.discountValue.toLocaleString('en-US')} off`}</p>
                        <dl className="landing-coupon-details"><dt>Remaining Quantity</dt><dd>{coupon.remainingQuantity.toLocaleString('en-US')} / {coupon.totalQuantity.toLocaleString('en-US')}</dd><dt>Validity Period</dt><dd>{dateTime(coupon.startsAt)} to {dateTime(coupon.endsAt)}</dd>{coupon.minimumOrderAmount !== null && <><dt>Minimum Spend</dt><dd>{coupon.minimumOrderAmount.toLocaleString('en-US')}</dd></>}</dl>
                        {coupon.unavailableReason && <p className="coupon-unavailable-reason">{unavailableLabel(coupon.unavailableReason)}</p>}
                    </div><div className="coupon-action">{canClaim && <button type="button" disabled={claiming !== null} onClick={() => void claim(coupon)} aria-busy={claiming === coupon.id}>{claiming === coupon.id ? 'Claiming…' : user?.role === 'MEMBER' ? 'Claim Now' : 'Sign in to Claim'}</button>}
                        {coupon.memberStatus === 'AVAILABLE' && user?.role === 'MEMBER' && eligible === false && <span className="muted">Cannot Claim</span>}
                        {coupon.memberStatus === 'AVAILABLE' && user?.role === 'ADMIN' && <span className="muted">Members Only</span>}
                    </div>
                </article>;
            })}
        </section>
        {campaign.status !== 'ACTIVE' && <p className="notice-message" role="status">Campaign {campaign.status === 'PAUSED' ? 'Paused' : 'Ended'}. You can still view the campaign, but new coupons cannot be claimed.</p>}
    </article>;

}
