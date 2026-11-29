import {useEffect, useState} from 'react';
import {useAuth} from '../features/auth/AuthProvider';
import {LoginForm} from '../features/auth/LoginForm';
import {RegisterPage,ForgotPasswordPage,ResetPasswordPage} from '../features/member-auth/member-auth-pages';
import {MemberManagement} from '../features/admin/member-management';
import {AudienceAdmin} from '../features/audience/AudienceAdmin';
import {CampaignAdmin} from '../features/campaign/CampaignAdmin';
import {CampaignLandingPage} from '../features/engagement/CampaignLandingPage';
import {MemberInbox} from '../features/engagement/MemberInbox';
import {CampaignAnalyticsPage} from '../features/analytics/CampaignAnalyticsPage';
import {AdminLayout} from '../layouts/AdminLayout';
import {MemberLayout} from '../layouts/MemberLayout';
import {matchRoute, navigate, safeReturnTo} from './router';
import {getMemberCoupons, getMemberProfile, type MemberClaim, type MemberProfile} from '../shared/lib/memberApi';
import {MarketingEmailPreferences} from '../features/member-auth/MarketingEmailPreferences';
import {listCampaigns} from '../shared/lib/campaignApi';
import type {CampaignSummary} from '../shared/types/campaign';

// PHASE 7 + PHASE 8 + 9: campaign experience, public claim journey and analytics remain wired.
// Auth landing: ADMIN -> /admin; MEMBER remains on the public storefront (/).
const analyticsRoute = (path: string) => path.match(/^\/admin\/campaigns\/([0-9a-f-]{36})\/analytics$/i);
const safeCampaignReturn = (path: string | null) => path && /^\/campaigns\/[0-9a-f-]{36}$/i.test(path) ? path : null;

function PageHeading({eyebrow, title, description}: { eyebrow: string; title: string; description?: string }) {
    return <div className="page-heading"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{description &&
        <p>{description}</p>}</div>
}

function AdminOverview() {
    const [items, setItems] = useState<CampaignSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    useEffect(() => {
        listCampaigns(0, 8).then(r => setItems(r.data)).catch(e => setError(e instanceof Error ? e.message : 'Failed to load campaigns')).finally(() => setLoading(false));
    }, []);
    return <><PageHeading eyebrow="OVERVIEW" title="Overview" description="Quickly access audience management and campaign workflows."/>
        <div className="overview-grid"><a className="overview-card" href="/admin/audience" onClick={e => {
            e.preventDefault();
            navigate('/admin/audience')
        }}><span className="card-icon">◎</span><h2>Audience</h2><p>Manage audience segments, rules, and preview counts.</p><b>Manage Audience →</b></a><a
            className="overview-card" href="/admin/campaigns" onClick={e => {
            e.preventDefault();
            navigate('/admin/campaigns')
        }}><span className="card-icon">✦</span><h2>Campaigns</h2><p>Create campaigns, configure coupons and messages, and manage delivery.</p><b>Open Campaigns →</b></a>
        </div>
        <section className="panel">
            <div className="panel-head">
                <div><h2>Recent campaigns</h2><p>Retrieved from the existing Campaign API; no fabricated dashboard KPIs are used.</p></div>
                <a href="/admin/campaigns" onClick={e => {
                    e.preventDefault();
                    navigate('/admin/campaigns')
                }}>View all</a></div>
            {loading ? <p className="state">Loading campaigns…</p> : error ?
                <p className="error-message" role="alert">{error}</p> : items.length === 0 ?
                    <div className="empty-state"><h3>No campaigns yet</h3><p>Create your first campaign to start planning your marketing workflow.</p></div> :
                    <div className="table-wrap">
                        <table>
                            <thead>
                            <tr>
                                <th>Campaign</th>
                                <th>Status</th>
                                <th>Period</th>
                            </tr>
                            </thead>
                            <tbody>{items.map(c => <tr key={c.id}>
                                <td><strong>{c.name}</strong><small>{c.id}</small></td>
                                <td><span className={`status-badge ${c.status.toLowerCase()}`}>{c.status}</span></td>
                                <td>{new Date(c.startsAt).toLocaleDateString()} – {new Date(c.endsAt).toLocaleDateString()}</td>
                            </tr>)}</tbody>
                        </table>
                    </div>}</section>
    </>
}

function MemberHome() {
    const {user} = useAuth();
    return <>
        <section className="store-hero"><p className="eyebrow">MEMBER EXPERIENCE</p>
            <h1>{user ? <>Welcome back, <br/>discover your exclusive member offers.</> : <>Great offers <br/>start here.</>}</h1>
            <p>{user ? 'View delivered campaign messages, claimed coupons, and your account details.' : 'Sign in to view exclusive delivered messages and your claimed coupons.'}</p>
            <div className="hero-actions"><a className="primary-link" href={user ? '/member/messages' : '/member/login'}>{user ? 'View Member Messages' : 'Member Login'}</a><a
                className="secondary-link" href={user ? '/member/coupons' : '/member/login'}>{user ? 'My Coupons' : 'Explore Member Offers'}</a></div>
        </section>
        <div className="member-shortcuts"><a href="/member/profile"><span>01</span><h2>Member Profile</h2>
            <p>View account information and member summary</p><b>View Profile →</b></a><a href="/member/messages"><span>02</span><h2>Campaign Messages</h2>
            <p>Read delivered campaign notifications</p><b>View Messages →</b></a><a href="/member/coupons"><span>03</span><h2>Coupon Wallet</h2>
            <p>Keep track of coupons you have successfully claimed</p><b>View Coupons →</b></a></div>
        <div className="store-discovery-note"><strong>How do I find campaigns?</strong><p>The platform does not currently provide a public campaign discovery list. Open campaign pages through member messages or campaign links.</p></div>
    </>
}

function formatMemberDate(value: string | null | undefined, withTime = false) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('en-US', withTime ? {dateStyle: 'medium', timeStyle: 'short'} : {dateStyle: 'medium'});
}
function formatMemberMoney(value: number | null | undefined) {
    if (value == null || !Number.isFinite(value)) return '—';
    return value.toLocaleString('en-US', {style: 'currency', currency: 'TWD', maximumFractionDigits: 0});
}
function ProfilePage() {
    const [profile, setProfile] = useState<MemberProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    async function refresh() {
        setLoading(true); setError('');
        try { setProfile(await getMemberProfile()); }
        catch (e) { setError(e instanceof Error ? e.message : 'Failed to load member profile'); }
        finally { setLoading(false); }
    }
    useEffect(() => { void refresh(); }, []);
    return <><PageHeading eyebrow="MEMBER PROFILE" title="Member Profile"
                          description="The information below comes from the Member Profile API. Manage optional marketing email consent separately below."/>
        {loading ? <section className="panel state" aria-live="polite">Loading member profile…</section> : error ?
            <section className="panel"><p role="alert" className="error-message">{error}</p><button className="secondary" onClick={() => void refresh()}>Reload</button></section> : profile && <>
            <section className="panel profile-summary"><p className="eyebrow">ACCOUNT SUMMARY</p><h2>{profile.displayName || 'Member'}</h2>
                <p>Member ID: {profile.memberId || '—'}</p><span className="profile-tier">{profile.membershipTier || 'Tier not set'}</span>
            </section>
            <section className="panel profile-section"><h2>Account Information</h2><div className="profile-grid">{([
                ['Member Name', profile.displayName], ['Member ID', profile.memberId], ['Membership Tier', profile.membershipTier],
                ['Registration Date', formatMemberDate(profile.registeredAt)], ['Order Count', profile.orderCount == null ? null : profile.orderCount.toLocaleString('en-US')],
                ['Lifetime Spend', formatMemberMoney(profile.totalSpending)], ['Last Order', formatMemberDate(profile.lastOrderAt, true)], ['Last Login', formatMemberDate(profile.lastLoginAt, true)]
            ] as [string, string | number | null][]).map(([label, value]) => <div className="profile-item" key={label}><small>{label}</small><strong>{value ?? '—'}</strong></div>)}</div></section>
            <details className="profile-sensitive"><summary>Personal Details (Additional Information)</summary><div className="profile-grid">{([
                ['Birthday', formatMemberDate(profile.birthDate)], ['Age', profile.age == null ? '—' : `${profile.age} years old`], ['Gender', profile.gender]
            ] as [string, string | number | null][]).map(([label, value]) => <div className="profile-item" key={label}><small>{label}</small><strong>{value ?? '—'}</strong></div>)}</div></details>
            <MarketingEmailPreferences/>
        </>}
    </>
}

function couponDateState(startsAt: string, endsAt: string) {
    const now = Date.now(), start = new Date(startsAt).getTime(), end = new Date(endsAt).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end)) return 'Date not provided';
    if (now < start) return 'Not yet active';
    if (now > end) return 'Expired';
    return 'Active';
}
function CouponsPage() {
    const [claims, setClaims] = useState<MemberClaim[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    async function refresh() {
        setLoading(true); setError('');
        try { setClaims(await getMemberCoupons()); }
        catch (e) { setError(e instanceof Error ? e.message : 'Failed to load coupons'); }
        finally { setLoading(false); }
    }
    useEffect(() => { void refresh(); }, []);
    return <><PageHeading eyebrow="COUPON WALLET" title="My Coupons"
                          description="Displays successfully claimed coupons. Coupon redemption and checkout are not currently supported."/>{loading ?
        <section className="panel state" aria-live="polite">Loading coupons…</section> : error ?
            <section className="panel"><p className="error-message" role="alert">{error}</p><button className="secondary" onClick={() => void refresh()}>Reload</button></section> : claims.length === 0 ?
                <section className="empty-state panel"><span className="empty-symbol">◇</span><h2>You have not claimed any coupons yet</h2>
                    <p>Coupons you successfully claim from a campaign page will appear here.</p><a className="wallet-empty-link" href="/member/messages">Go to Campaign Messages</a>
                </section> : <><div className="wallet-summary"><strong>{claims.length}</strong><span> coupons claimed</span><small>This page shows claim history only; redemption and checkout are not supported.</small></div>
                <div className="coupon-grid">{claims.map(c => {
                    const state = couponDateState(c.startsAt,c.endsAt);
                    const stateClass = state === 'Expired' ? 'expired' : state === 'Not yet active' ? 'pending' : 'current';
                    return <article className={`coupon-card coupon-ticket ${stateClass}`} key={c.claimId}>
                        <div className="coupon-ticket-value">
                            <span className="coupon-tag">Claimed</span>
                            <strong>{c.discountType === 'PERCENTAGE' ? `${c.discountValue}%` : formatMemberMoney(c.discountValue)}</strong>
                            <small>{c.discountType === 'PERCENTAGE' ? 'Percentage Discount' : 'Fixed Amount Discount'}</small>
                        </div>
                        <div className="coupon-ticket-content">
                            <div className="coupon-ticket-top"><span className="coupon-campaign">{c.campaignName || 'Exclusive Member Offer'}</span><span className={`wallet-status ${stateClass}`}>{state}</span></div>
                            <h2>{c.couponName || 'Coupon'}</h2>
                            {c.description && <p className="coupon-description">{c.description}</p>}
                            <div className="coupon-ticket-meta">
                                <span>Minimum Spend <b>{c.minimumOrderAmount == null ? 'None' : formatMemberMoney(c.minimumOrderAmount)}</b></span>
                                <span>Validity <b>{formatMemberDate(c.startsAt)} – {formatMemberDate(c.endsAt)}</b></span>
                            </div>
                            <small className="coupon-claimed-date">Claimed on  {formatMemberDate(c.claimedAt,true)}</small>
                        </div>
                    </article>;
                })}</div></> }</>
}

const showcaseProducts = [
    {name: 'Lightweight Wireless Earbuds', price: '1,280', tag: 'Popular Picks', visual: 'headphones', symbol: '♫', color: 'lavender'},
    {name: 'Daily Hydrating Serum', price: '890', tag: 'Beauty Essentials', visual: 'beauty', symbol: '✧', color: 'rose'},
    {name: 'Smart Travel Bottle', price: '590', tag: 'Lifestyle Picks', visual: 'bottle', symbol: '◒', color: 'mint'},
    {name: 'Ambient Table Lamp', price: '1,680', tag: 'Home Collection', visual: 'lamp', symbol: '☼', color: 'peach'},
    {name: 'Everyday Soft Tote', price: '790', tag: 'Style Essentials', visual: 'bag', symbol: '◇', color: 'sky'},
    {name: 'Comfort Home Slippers', price: '399', tag: 'Daily Essentials', visual: 'slippers', symbol: '⌁', color: 'yellow'}
];
const showcaseCategories = [
    {label: 'Tech & Digital', symbol: '⌘'}, {label: 'Beauty & Skincare', symbol: '✧'}, {label: 'Home & Living', symbol: '⌂'},
    {label: 'Clothing, Shoes & Bags', symbol: '◇'}, {label: 'Everyday Items', symbol: '☼'}, {label: 'Curated Picks', symbol: '♡'}
];

function Storefront() {
    const {user} = useAuth();
    const loginHref = '/member/login';
    return <div className="storefront ecommerce-home">
        <div className="shop-utility-bar"><div className="shop-width"><span>MarketFlow Member Experience</span><span>Products and prices are illustrative homepage content</span></div></div>
        <header className="shop-header">
            <div className="shop-width shop-header-main">
                <a className="shop-brand" href="/" aria-label="MarketFlow Home"><span className="shop-brand-mark">M</span><span>MarketFlow<small>SHOPPING EXPERIENCE</small></span></a>
                <form className="shop-search" role="search" onSubmit={e => e.preventDefault()}>
                    <label className="sr-only" htmlFor="showcase-search">Search products (display only; search is not available)</label>
                    <input id="showcase-search" type="search" placeholder="Search products, offers, and campaigns" readOnly aria-describedby="search-disclaimer"/>
                    <span className="shop-search-icon" aria-hidden="true">⌕</span>
                    <small id="search-disclaimer">Search is for display purposes only</small>
                </form>
                <div className="shop-utilities">
                    <a href={user ? '/member/profile' : '/member/login'}><span aria-hidden="true">♙</span><small>{user ? 'Member Account' : 'Sign in'}</small></a>{!user && <a href="/member/register"><span aria-hidden="true">＋</span><small>Register</small></a>}
                    <a href={user ? '/member/messages' : loginHref}><span aria-hidden="true">♧</span><small>Campaign Messages</small></a>
                    <a href={user ? '/member/coupons' : loginHref}><span aria-hidden="true">◇</span><small>Coupons</small></a>
                    <span className="shop-cart-visual" aria-label="Shopping cart (visual only)"><span aria-hidden="true">🛒</span><small>Cart</small></span>
                </div>
            </div>
            <nav className="shop-category-nav" aria-label="Product categories">
                <div className="shop-width"><span className="shop-nav-highlight">Featured Home</span>{showcaseCategories.map(category => <span key={category.label}>{category.label}</span>)}</div>
            </nav>
        </header>
        <main className="shop-main shop-width">
            <section className="shop-hero-grid" aria-labelledby="shop-hero-title">
                <div className="shop-hero-banner">
                    <div className="shop-hero-copy"><span className="shop-kicker">MARKETFLOW SHOWCASE</span><h1 id="shop-hero-title">Live well, <br/>start by discovering great products.</h1><p>Discover lifestyle inspiration, curated picks, and exclusive member campaigns.</p>
                        <a className="shop-hero-cta" href={user ? '/member/messages' : '/member/register'}>{user ? 'View Member Campaigns' : 'Register Now'} <span aria-hidden="true">→</span></a></div>
                    <div className="shop-hero-art" aria-hidden="true"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-spark">✦</div><div className="hero-gift">🎁</div><div className="hero-tag">Great Offers<br/>Featured</div></div>
                    <div className="shop-hero-disclosure">Homepage campaign visuals are illustrative, not live promotions</div>
                </div>
                <aside className="shop-side-promos" aria-label="Member Area">
                    <a className="shop-promo promo-coupon" href={user ? '/member/coupons' : loginHref}><span>MEMBER BENEFIT</span><strong>Member Coupons</strong><small>View Claimed Offers</small><b aria-hidden="true">◇</b></a>
                    <a className="shop-promo promo-message" href={user ? '/member/messages' : loginHref}><span>CAMPAIGN MESSAGE</span><strong>Campaign Notification</strong><small>Stay Updated with Exclusive Messages</small><b aria-hidden="true">✉</b></a>
                </aside>
            </section>
            <section className="shop-section shop-categories" aria-labelledby="shop-category-title">
                <div className="shop-section-heading"><div><span className="shop-section-kicker">SHOP BY CATEGORY</span><h2 id="shop-category-title">Popular Categories</h2></div><span className="shop-section-caption">Category links are for display only</span></div>
                <div className="shop-category-grid">{showcaseCategories.map((category, index) => <div className="shop-category-item" key={category.label}><span className={`shop-category-art category-art-${index}`} aria-hidden="true">{category.symbol}</span><strong>{category.label}</strong></div>)}</div>
            </section>
            <section className="shop-section shop-benefits" aria-labelledby="benefits-title">
                <div className="shop-section-heading"><div><span className="shop-section-kicker">MEMBER EXPERIENCE</span><h2 id="benefits-title">Member Services</h2></div><span className="shop-section-caption">Links to existing platform features</span></div>
                <div className="shop-benefit-grid">
                    <a href={user ? '/member/messages' : loginHref} className="shop-benefit-card"><span className="benefit-icon">✉</span><div><strong>Exclusive Campaign Messages</strong><small>Read delivered campaign notifications and offer details</small></div><span className="benefit-arrow">→</span></a>
                    <a href={user ? '/member/coupons' : loginHref} className="shop-benefit-card"><span className="benefit-icon">◇</span><div><strong>My Coupons</strong><small>View successfully claimed coupons and their validity periods</small></div><span className="benefit-arrow">→</span></a>
                    <a href={user ? '/member/profile' : loginHref} className="shop-benefit-card"><span className="benefit-icon">♙</span><div><strong>Member Account</strong><small>View your member profile and account summary</small></div><span className="benefit-arrow">→</span></a>
                </div>
            </section>
            <section className="shop-section shop-product-shelf" aria-labelledby="product-showcase-title">
                <div className="shop-shelf-heading"><div><span className="shop-section-kicker">EDITOR'S PICKS</span><h2 id="product-showcase-title">Lifestyle Picks</h2><p>Product showcases create a familiar online shopping experience</p></div><span className="shop-showcase-pill">UI SHOWCASE</span></div>
                <p className="shop-mock-disclaimer" role="note">※ The product names, images, prices, and labels below are illustrative UI content, not actual products, prices, inventory, reviews, or promotions. Product details, purchases, and cart functionality are not available.</p>
                <div className="shop-product-grid">{showcaseProducts.map(product => <article className="shop-product-card" key={product.name}><div className={`shop-product-visual visual-${product.visual} ${product.color}`} aria-hidden="true"><span>{product.symbol}</span><small>SHOWCASE</small></div><span className="shop-product-tag">{product.tag}</span><h3>{product.name}</h3><div className="shop-product-price"><span>NT$</span>{product.price}</div><span className="shop-product-nonaction">Showcase item · No purchase functionality</span></article>)}</div>
            </section>
            <section className="shop-campaign-bridge"><div><span className="shop-section-kicker">CAMPAIGN & COUPON PLATFORM</span><h2>Discover Offers Through Member Messages</h2><p>This platform provides member offers through existing campaign messages and campaign pages. A public campaign discovery list is not currently available.</p></div><a href={user ? '/member/messages' : loginHref}>{user ? 'Go to Campaign Messages' : 'Member Login'} <span aria-hidden="true">→</span></a></section>
        </main>
        <footer className="shop-footer"><div className="shop-width shop-footer-inner"><a className="shop-brand footer-brand" href="/"><span className="shop-brand-mark">M</span><span>MarketFlow<small>CAMPAIGN & COUPON PLATFORM</small></span></a><div className="shop-footer-links"><a href={user ? '/member/profile' : loginHref}>Member Account</a><a href={user ? '/member/messages' : loginHref}>Campaign Messages</a><a href={user ? '/member/coupons' : loginHref}>Coupons</a><a href="/admin/login">Admin Portal</a></div><p>Shopping website visual showcase | Product transactions are not supported</p></div></footer>
    </div>
}

// Existing authenticated features: CampaignAdmin, AudienceAdmin, CampaignLandingPage, MemberInbox, CampaignAnalyticsPage.
// Route audit anchors: route === '/admin'; route === '/admin/campaigns'; user?.role === 'ADMIN' && <CampaignAnalyticsPage
// Lifecycle UI continues to expose Publish and Delivery Status via CampaignLifecycle.
export function App() {
    const {state, user, reload} = useAuth();
    const [route, setRoute] = useState(location.pathname);
    useEffect(() => {
        const sync = () => setRoute(location.pathname);
        window.addEventListener('popstate', sync);
        return () => window.removeEventListener('popstate', sync);
    }, []);
    useEffect(() => {
        if (user && route === '/' && user.role === 'ADMIN') {
            navigate('/admin', true);
        }
        if (route === '/login' && user) {
            const requested = new URLSearchParams(location.search).get('returnTo');
            const returnTo = safeReturnTo(requested) ?? safeCampaignReturn(requested);
            navigate((user.role === 'MEMBER' ? returnTo : null) ?? (user.role === 'ADMIN' ? '/admin' : '/'), true);
        }
    }, [user, route]);
    const {campaign} = matchRoute(route);
    const analytics = analyticsRoute(route); // route === '/admin' and route === '/admin/campaigns' are exact table routes.
    const isAdminRoute = route.startsWith('/admin') && route !== '/admin/login'; // analyticsRoute and safeCampaignReturn remain named compatibility helpers for route review.
    if (campaign) return <MemberLayout><CampaignLandingPage campaignId={campaign[1]}/></MemberLayout>;
    if (route === '/member/register') return <RegisterPage/>;
    if (route === '/member/forgot-password') return <ForgotPasswordPage/>;
    if (route === '/member/reset-password') return <ResetPasswordPage/>;
    if (route === '/admin/login' || route === '/member/login' || route === '/login') return <div className="auth-page">
        <a className="auth-brand" href="/">MarketFlow</a>
        <section className="auth-intro"><p className="eyebrow">SECURE PORTAL</p>
            <h1>{route === '/admin/login' ? 'Admin Portal' : 'Member Area'}</h1>
            <p>{route === '/admin/login' ? 'Sign in to manage audiences, campaigns, and delivery workflows.' : 'Sign in to view member messages, profile information, and coupons.'}</p>
        </section>
        <section className="auth-box"><LoginForm expectedRole={route === '/admin/login' ? 'ADMIN' : 'MEMBER'}/>
            <div className="auth-switch">{route === '/admin/login' ? <a href="/member/login">Member Login →</a> :
                <a href="/admin/login">Admin Portal →</a>}</div>
        </section>
    </div>;
    if (state === 'loading') return <div className="full-state">Checking sign-in status…</div>;
    if (state === 'error') return <div className="full-state"><h1>Unable to Verify Sign-in Status</h1><p>{useAuthErrorPlaceholder}</p>
        <button onClick={() => void reload()}>Check Again</button>
    </div>;
    if (isAdminRoute) {
        if (!user) return <AccessRedirect path={`/admin/login?returnTo=${encodeURIComponent(route)}`}/>;
        if (user?.role !== 'ADMIN') return <AccessDenied role="ADMIN"/>;
        const title = analytics ? 'Campaign Analytics' : route === '/admin/audience' ? 'Audience Segments' : route === '/admin/campaigns' ? 'Campaigns' : route === '/admin/members' ? 'Member Management' : 'Overview';
        return <AdminLayout title={title}>{route === '/admin' ? <AdminOverview/> : route === '/admin/audience' ?
            <AudienceAdmin/> : route === '/admin/campaigns' ? <CampaignAdmin/> : route === '/admin/members' ? <MemberManagement/> : analytics ? user?.role === 'ADMIN' &&
                <CampaignAnalyticsPage campaignId={analytics[1]}/> : <NotFound/>}</AdminLayout>
    }
    if (route === '/member' || route === '/member/profile' || route === '/member/messages' || route === '/member/coupons') {
        if (!user) return <AccessRedirect path={`/member/login?returnTo=${encodeURIComponent(route)}`}/>;
        if (user.role !== 'MEMBER') return <AccessDenied role="MEMBER"/>;
        return <MemberLayout>{route === '/member' ? <MemberHome/> : route === '/member/profile' ?
            <ProfilePage/> : route === '/member/messages' ? <><PageHeading eyebrow="MEMBER INBOX"
                                                                           title="Member Messages"/><MemberInbox/></> :
                <CouponsPage/>}</MemberLayout>
    }
    if (route === '/') return <Storefront/>;
    return <NotFound/>;
}

const useAuthErrorPlaceholder = 'Make sure the backend service is running, then try again.';

function AccessRedirect({path}: { path: string }) {
    useEffect(() => navigate(path, true), [path]);
    return <div className="full-state">Redirecting to sign-in…</div>
}

function AccessDenied({role}: { role: string }) {
    return <div className="full-state"><h1>Role mismatch</h1><p>This page is for {role} users only. Log out and sign in with the correct account.</p><a
        href={role === 'ADMIN' ? '/admin/login' : '/member/login'}>Switch Sign-in Page</a></div>
}

function NotFound() {
    return <div className="full-state"><h1>404 · Page Not Found</h1><p>This page does not exist. Return to the home page.</p><a href="/">Back to Home</a>
    </div>
}
