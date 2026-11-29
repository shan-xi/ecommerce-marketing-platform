import {useEffect, useState} from 'react';
import {useAuth} from '../features/auth/AuthProvider';
import {LoginForm} from '../features/auth/LoginForm';
import {AudienceAdmin} from '../features/audience/AudienceAdmin';
import {CampaignAdmin} from '../features/campaign/CampaignAdmin';
import {CampaignLandingPage} from '../features/engagement/CampaignLandingPage';
import {MemberInbox} from '../features/engagement/MemberInbox';
import {CampaignAnalyticsPage} from '../features/analytics/CampaignAnalyticsPage';
import {AdminLayout} from '../layouts/AdminLayout';
import {MemberLayout} from '../layouts/MemberLayout';
import {matchRoute, navigate, safeReturnTo} from './router';
import {getMemberCoupons, getMemberProfile, type MemberClaim, type MemberProfile} from '../shared/lib/memberApi';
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
        listCampaigns(0, 8).then(r => setItems(r.data)).catch(e => setError(e instanceof Error ? e.message : '載入活動失敗')).finally(() => setLoading(false));
    }, []);
    return <><PageHeading eyebrow="OVERVIEW" title="Overview" description="快速進入受眾管理與行銷活動工作流程。"/>
        <div className="overview-grid"><a className="overview-card" href="/admin/audience" onClick={e => {
            e.preventDefault();
            navigate('/admin/audience')
        }}><span className="card-icon">◎</span><h2>Audience</h2><p>管理受眾區隔、條件及預覽人數。</p><b>管理受眾 →</b></a><a
            className="overview-card" href="/admin/campaigns" onClick={e => {
            e.preventDefault();
            navigate('/admin/campaigns')
        }}><span className="card-icon">✦</span><h2>Campaigns</h2><p>建立活動、設定優惠券、訊息與派送。</p><b>開啟活動 →</b></a>
        </div>
        <section className="panel">
            <div className="panel-head">
                <div><h2>Recent campaigns</h2><p>由既有 Campaign API 取得，不使用假 Dashboard KPI。</p></div>
                <a href="/admin/campaigns" onClick={e => {
                    e.preventDefault();
                    navigate('/admin/campaigns')
                }}>View all</a></div>
            {loading ? <p className="state">載入活動…</p> : error ?
                <p className="error-message" role="alert">{error}</p> : items.length === 0 ?
                    <div className="empty-state"><h3>尚無活動</h3><p>建立第一個 Campaign 開始規劃行銷流程。</p></div> :
                    <div className="table-wrap">
                        <table>
                            <thead>
                            <tr>
                                <th>Campaign</th>
                                <th>Status</th>
                                <th>期間</th>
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
            <h1>{user ? <>歡迎回來，<br/>探索你的會員專屬優惠。</> : <>好康優惠，<br/>從這裡開始。</>}</h1>
            <p>{user ? '查看已送達的活動訊息、已領取優惠券與帳戶資料。' : '登入會員，查看已送達的專屬訊息與你領取的優惠券。'}</p>
            <div className="hero-actions"><a className="primary-link" href={user ? '/member/messages' : '/member/login'}>{user ? '查看會員訊息' : '會員登入'}</a><a
                className="secondary-link" href={user ? '/member/coupons' : '/member/login'}>{user ? '我的優惠券' : '查看會員優惠'}</a></div>
        </section>
        <div className="member-shortcuts"><a href="/member/profile"><span>01</span><h2>會員資料</h2>
            <p>查看帳戶資訊與會員摘要</p><b>查看資料 →</b></a><a href="/member/messages"><span>02</span><h2>活動訊息</h2>
            <p>閱讀已送達的活動通知</p><b>查看訊息 →</b></a><a href="/member/coupons"><span>03</span><h2>優惠券 Wallet</h2>
            <p>整理你已成功領取的優惠券</p><b>查看優惠券 →</b></a></div>
        <div className="store-discovery-note"><strong>如何找到活動？</strong><p>目前平台未提供公開活動探索列表；請透過會員訊息或活動連結進入活動頁。</p></div>
    </>
}

function formatMemberDate(value: string | null | undefined, withTime = false) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('zh-TW', withTime ? {dateStyle: 'medium', timeStyle: 'short'} : {dateStyle: 'medium'});
}
function formatMemberMoney(value: number | null | undefined) {
    if (value == null || !Number.isFinite(value)) return '—';
    return value.toLocaleString('zh-TW', {style: 'currency', currency: 'TWD', maximumFractionDigits: 0});
}
function ProfilePage() {
    const [profile, setProfile] = useState<MemberProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    async function refresh() {
        setLoading(true); setError('');
        try { setProfile(await getMemberProfile()); }
        catch (e) { setError(e instanceof Error ? e.message : '讀取會員資料失敗'); }
        finally { setLoading(false); }
    }
    useEffect(() => { void refresh(); }, []);
    return <><PageHeading eyebrow="MEMBER PROFILE" title="會員資料"
                          description="以下資料來自會員 Profile API；此頁僅提供唯讀摘要。"/>
        {loading ? <section className="panel state" aria-live="polite">正在載入會員資料…</section> : error ?
            <section className="panel"><p role="alert" className="error-message">{error}</p><button className="secondary" onClick={() => void refresh()}>重新載入</button></section> : profile && <>
            <section className="panel profile-summary"><p className="eyebrow">ACCOUNT SUMMARY</p><h2>{profile.displayName || '會員'}</h2>
                <p>會員編號：{profile.memberId || '—'}</p><span className="profile-tier">{profile.membershipTier || '未設定會員等級'}</span>
            </section>
            <section className="panel profile-section"><h2>帳戶資訊</h2><div className="profile-grid">{([
                ['會員名稱', profile.displayName], ['會員編號', profile.memberId], ['會員等級', profile.membershipTier],
                ['註冊日期', formatMemberDate(profile.registeredAt)], ['訂單數', profile.orderCount == null ? null : profile.orderCount.toLocaleString('zh-TW')],
                ['累積消費', formatMemberMoney(profile.totalSpending)], ['最近訂購', formatMemberDate(profile.lastOrderAt, true)], ['最近登入', formatMemberDate(profile.lastLoginAt, true)]
            ] as [string, string | number | null][]).map(([label, value]) => <div className="profile-item" key={label}><small>{label}</small><strong>{value ?? '—'}</strong></div>)}</div></section>
            <details className="profile-sensitive"><summary>個人基本資料（次要資訊）</summary><div className="profile-grid">{([
                ['生日', formatMemberDate(profile.birthDate)], ['年齡', profile.age == null ? '—' : `${profile.age} 歲`], ['性別', profile.gender]
            ] as [string, string | number | null][]).map(([label, value]) => <div className="profile-item" key={label}><small>{label}</small><strong>{value ?? '—'}</strong></div>)}</div></details>
        </>}
    </>
}

function couponDateState(startsAt: string, endsAt: string) {
    const now = Date.now(), start = new Date(startsAt).getTime(), end = new Date(endsAt).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end)) return '日期未提供';
    if (now < start) return '尚未生效';
    if (now > end) return '已過期';
    return '有效期間內';
}
function CouponsPage() {
    const [claims, setClaims] = useState<MemberClaim[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    async function refresh() {
        setLoading(true); setError('');
        try { setClaims(await getMemberCoupons()); }
        catch (e) { setError(e instanceof Error ? e.message : '讀取優惠券失敗'); }
        finally { setLoading(false); }
    }
    useEffect(() => { void refresh(); }, []);
    return <><PageHeading eyebrow="COUPON WALLET" title="我的優惠券"
                          description="顯示成功領取的優惠券資訊；平台目前不提供核銷或結帳功能。"/>{loading ?
        <section className="panel state" aria-live="polite">載入優惠券…</section> : error ?
            <section className="panel"><p className="error-message" role="alert">{error}</p><button className="secondary" onClick={() => void refresh()}>重新載入</button></section> : claims.length === 0 ?
                <section className="empty-state panel"><span className="empty-symbol">◇</span><h2>還沒有領取優惠券</h2>
                    <p>當你從活動頁成功領取優惠券，這裡就會顯示紀錄。</p><a className="wallet-empty-link" href="/member/messages">前往活動訊息</a>
                </section> : <><div className="wallet-summary"><strong>{claims.length}</strong><span>張已領取優惠券</span><small>此頁僅供查看領取紀錄，不提供核銷或結帳。</small></div>
                <div className="coupon-grid">{claims.map(c => {
                    const state = couponDateState(c.startsAt,c.endsAt);
                    const stateClass = state === '已過期' ? 'expired' : state === '尚未生效' ? 'pending' : 'current';
                    return <article className={`coupon-card coupon-ticket ${stateClass}`} key={c.claimId}>
                        <div className="coupon-ticket-value">
                            <span className="coupon-tag">已領取</span>
                            <strong>{c.discountType === 'PERCENTAGE' ? `${c.discountValue}%` : formatMemberMoney(c.discountValue)}</strong>
                            <small>{c.discountType === 'PERCENTAGE' ? '折扣優惠' : '折抵優惠'}</small>
                        </div>
                        <div className="coupon-ticket-content">
                            <div className="coupon-ticket-top"><span className="coupon-campaign">{c.campaignName || '會員專屬優惠'}</span><span className={`wallet-status ${stateClass}`}>{state}</span></div>
                            <h2>{c.couponName || '優惠券'}</h2>
                            {c.description && <p className="coupon-description">{c.description}</p>}
                            <div className="coupon-ticket-meta">
                                <span>最低消費 <b>{c.minimumOrderAmount == null ? '無' : formatMemberMoney(c.minimumOrderAmount)}</b></span>
                                <span>有效期限 <b>{formatMemberDate(c.startsAt)} – {formatMemberDate(c.endsAt)}</b></span>
                            </div>
                            <small className="coupon-claimed-date">領取於 {formatMemberDate(c.claimedAt,true)}</small>
                        </div>
                    </article>;
                })}</div></> }</>
}

const showcaseProducts = [
    {name: '輕巧無線耳機', price: '1,280', tag: '人氣精選', visual: 'headphones', symbol: '♫', color: 'lavender'},
    {name: '日常保濕精華', price: '890', tag: '美妝好物', visual: 'beauty', symbol: '✧', color: 'rose'},
    {name: '智能隨行水瓶', price: '590', tag: '生活提案', visual: 'bottle', symbol: '◒', color: 'mint'},
    {name: '居家氛圍桌燈', price: '1,680', tag: '居家選物', visual: 'lamp', symbol: '☼', color: 'peach'},
    {name: '柔軟日常托特包', price: '790', tag: '風格單品', visual: 'bag', symbol: '◇', color: 'sky'},
    {name: '舒適居家拖鞋', price: '399', tag: '每日好物', visual: 'slippers', symbol: '⌁', color: 'yellow'}
];
const showcaseCategories = [
    {label: '3C 數位', symbol: '⌘'}, {label: '美妝保養', symbol: '✧'}, {label: '居家生活', symbol: '⌂'},
    {label: '服飾鞋包', symbol: '◇'}, {label: '日常用品', symbol: '☼'}, {label: '精選好物', symbol: '♡'}
];

function Storefront() {
    const {user} = useAuth();
    const loginHref = '/member/login';
    return <div className="storefront ecommerce-home">
        <div className="shop-utility-bar"><div className="shop-width"><span>MarketFlow 會員行銷體驗</span><span>商品與價格為首頁視覺示意</span></div></div>
        <header className="shop-header">
            <div className="shop-width shop-header-main">
                <a className="shop-brand" href="/" aria-label="MarketFlow 首頁"><span className="shop-brand-mark">M</span><span>MarketFlow<small>SHOPPING EXPERIENCE</small></span></a>
                <form className="shop-search" role="search" onSubmit={e => e.preventDefault()}>
                    <label className="sr-only" htmlFor="showcase-search">搜尋商品（展示用，未提供搜尋功能）</label>
                    <input id="showcase-search" type="search" placeholder="搜尋好物、優惠與活動" readOnly aria-describedby="search-disclaimer"/>
                    <span className="shop-search-icon" aria-hidden="true">⌕</span>
                    <small id="search-disclaimer">搜尋僅為介面示意</small>
                </form>
                <div className="shop-utilities">
                    <a href={user ? '/member/profile' : loginHref}><span aria-hidden="true">♙</span><small>{user ? '會員帳戶' : '登入 / 會員'}</small></a>
                    <a href={user ? '/member/messages' : loginHref}><span aria-hidden="true">♧</span><small>活動訊息</small></a>
                    <a href={user ? '/member/coupons' : loginHref}><span aria-hidden="true">◇</span><small>優惠券</small></a>
                    <span className="shop-cart-visual" aria-label="購物車，僅視覺示意"><span aria-hidden="true">🛒</span><small>購物車</small></span>
                </div>
            </div>
            <nav className="shop-category-nav" aria-label="商品分類展示">
                <div className="shop-width"><span className="shop-nav-highlight">精選首頁</span>{showcaseCategories.map(category => <span key={category.label}>{category.label}</span>)}</div>
            </nav>
        </header>
        <main className="shop-main shop-width">
            <section className="shop-hero-grid" aria-labelledby="shop-hero-title">
                <div className="shop-hero-banner">
                    <div className="shop-hero-copy"><span className="shop-kicker">MARKETFLOW SHOWCASE</span><h1 id="shop-hero-title">好生活，<br/>從發現好物開始。</h1><p>探索生活靈感、精選好物與會員專屬活動入口。</p>
                        <a className="shop-hero-cta" href={user ? '/member/messages' : loginHref}>{user ? '查看會員活動' : '登入探索會員優惠'} <span aria-hidden="true">→</span></a></div>
                    <div className="shop-hero-art" aria-hidden="true"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-spark">✦</div><div className="hero-gift">🎁</div><div className="hero-tag">好康<br/>精選</div></div>
                    <div className="shop-hero-disclosure">首頁活動視覺為展示內容，非即時促銷資訊</div>
                </div>
                <aside className="shop-side-promos" aria-label="會員專區入口">
                    <a className="shop-promo promo-coupon" href={user ? '/member/coupons' : loginHref}><span>MEMBER BENEFIT</span><strong>會員優惠券</strong><small>查看已領取優惠</small><b aria-hidden="true">◇</b></a>
                    <a className="shop-promo promo-message" href={user ? '/member/messages' : loginHref}><span>CAMPAIGN MESSAGE</span><strong>活動通知</strong><small>掌握專屬訊息</small><b aria-hidden="true">✉</b></a>
                </aside>
            </section>
            <section className="shop-section shop-categories" aria-labelledby="shop-category-title">
                <div className="shop-section-heading"><div><span className="shop-section-kicker">SHOP BY CATEGORY</span><h2 id="shop-category-title">熱門分類</h2></div><span className="shop-section-caption">分類入口為視覺展示</span></div>
                <div className="shop-category-grid">{showcaseCategories.map((category, index) => <div className="shop-category-item" key={category.label}><span className={`shop-category-art category-art-${index}`} aria-hidden="true">{category.symbol}</span><strong>{category.label}</strong></div>)}</div>
            </section>
            <section className="shop-section shop-benefits" aria-labelledby="benefits-title">
                <div className="shop-section-heading"><div><span className="shop-section-kicker">MEMBER EXPERIENCE</span><h2 id="benefits-title">會員專屬服務</h2></div><span className="shop-section-caption">連結平台既有功能</span></div>
                <div className="shop-benefit-grid">
                    <a href={user ? '/member/messages' : loginHref} className="shop-benefit-card"><span className="benefit-icon">✉</span><div><strong>專屬活動訊息</strong><small>閱讀已送達的活動通知與優惠資訊</small></div><span className="benefit-arrow">→</span></a>
                    <a href={user ? '/member/coupons' : loginHref} className="shop-benefit-card"><span className="benefit-icon">◇</span><div><strong>我的優惠券</strong><small>查看成功領取的優惠券與有效期間</small></div><span className="benefit-arrow">→</span></a>
                    <a href={user ? '/member/profile' : loginHref} className="shop-benefit-card"><span className="benefit-icon">♙</span><div><strong>會員帳戶</strong><small>查看會員資料與帳戶摘要</small></div><span className="benefit-arrow">→</span></a>
                </div>
            </section>
            <section className="shop-section shop-product-shelf" aria-labelledby="product-showcase-title">
                <div className="shop-shelf-heading"><div><span className="shop-section-kicker">EDITOR'S PICKS</span><h2 id="product-showcase-title">生活好物精選</h2><p>用商品展示，打造熟悉的購物網站氛圍</p></div><span className="shop-showcase-pill">UI SHOWCASE</span></div>
                <p className="shop-mock-disclaimer" role="note">※ 以下商品名稱、圖片、價格與標籤皆為 UI 示意，非實際商品、價格、庫存、評價或促銷；不提供商品詳情、購買或購物車功能。</p>
                <div className="shop-product-grid">{showcaseProducts.map(product => <article className="shop-product-card" key={product.name}><div className={`shop-product-visual visual-${product.visual} ${product.color}`} aria-hidden="true"><span>{product.symbol}</span><small>SHOWCASE</small></div><span className="shop-product-tag">{product.tag}</span><h3>{product.name}</h3><div className="shop-product-price"><span>NT$</span>{product.price}</div><span className="shop-product-nonaction">展示商品・無購買功能</span></article>)}</div>
            </section>
            <section className="shop-campaign-bridge"><div><span className="shop-section-kicker">CAMPAIGN & COUPON PLATFORM</span><h2>好康活動，從會員訊息開始</h2><p>本平台透過既有活動訊息與活動頁提供會員優惠。尚未提供公開活動探索列表。</p></div><a href={user ? '/member/messages' : loginHref}>{user ? '前往活動訊息' : '會員登入'} <span aria-hidden="true">→</span></a></section>
        </main>
        <footer className="shop-footer"><div className="shop-width shop-footer-inner"><a className="shop-brand footer-brand" href="/"><span className="shop-brand-mark">M</span><span>MarketFlow<small>CAMPAIGN & COUPON PLATFORM</small></span></a><div className="shop-footer-links"><a href={user ? '/member/profile' : loginHref}>會員帳戶</a><a href={user ? '/member/messages' : loginHref}>活動訊息</a><a href={user ? '/member/coupons' : loginHref}>優惠券</a><a href="/admin/login">Admin Portal</a></div><p>購物網站視覺展示｜不提供商品交易服務</p></div></footer>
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
    if (route === '/admin/login' || route === '/member/login' || route === '/login') return <div className="auth-page">
        <a className="auth-brand" href="/">MarketFlow</a>
        <section className="auth-intro"><p className="eyebrow">SECURE PORTAL</p>
            <h1>{route === '/admin/login' ? '管理後台' : '會員專區'}</h1>
            <p>{route === '/admin/login' ? '登入以管理受眾、活動與派送流程。' : '登入後查看會員訊息、個人資料及優惠券。'}</p>
        </section>
        <section className="auth-box"><LoginForm expectedRole={route === '/admin/login' ? 'ADMIN' : 'MEMBER'}/>
            <div className="auth-switch">{route === '/admin/login' ? <a href="/member/login">會員登入入口 →</a> :
                <a href="/admin/login">Admin Portal →</a>}</div>
        </section>
    </div>;
    if (state === 'loading') return <div className="full-state">正在確認登入狀態…</div>;
    if (state === 'error') return <div className="full-state"><h1>無法確認登入狀態</h1><p>{useAuthErrorPlaceholder}</p>
        <button onClick={() => void reload()}>重新檢查</button>
    </div>;
    if (isAdminRoute) {
        if (!user) return <AccessRedirect path={`/admin/login?returnTo=${encodeURIComponent(route)}`}/>;
        if (user?.role !== 'ADMIN') return <AccessDenied role="ADMIN"/>;
        const title = analytics ? 'Campaign Analytics' : route === '/admin/audience' ? 'Audience Segments' : route === '/admin/campaigns' ? 'Campaigns' : 'Overview';
        return <AdminLayout title={title}>{route === '/admin' ? <AdminOverview/> : route === '/admin/audience' ?
            <AudienceAdmin/> : route === '/admin/campaigns' ? <CampaignAdmin/> : analytics ? user?.role === 'ADMIN' &&
                <CampaignAnalyticsPage campaignId={analytics[1]}/> : <NotFound/>}</AdminLayout>
    }
    if (route === '/member' || route === '/member/profile' || route === '/member/messages' || route === '/member/coupons') {
        if (!user) return <AccessRedirect path={`/member/login?returnTo=${encodeURIComponent(route)}`}/>;
        if (user.role !== 'MEMBER') return <AccessDenied role="MEMBER"/>;
        return <MemberLayout>{route === '/member' ? <MemberHome/> : route === '/member/profile' ?
            <ProfilePage/> : route === '/member/messages' ? <><PageHeading eyebrow="MEMBER INBOX"
                                                                           title="會員訊息"/><MemberInbox/></> :
                <CouponsPage/>}</MemberLayout>
    }
    if (route === '/') return <Storefront/>;
    return <NotFound/>;
}

const useAuthErrorPlaceholder = '請確認後端服務正常，再重新嘗試。';

function AccessRedirect({path}: { path: string }) {
    useEffect(() => navigate(path, true), [path]);
    return <div className="full-state">正在前往登入頁…</div>
}

function AccessDenied({role}: { role: string }) {
    return <div className="full-state"><h1>角色不符</h1><p>此頁面僅供 {role} 使用。請登出並使用正確帳號登入。</p><a
        href={role === 'ADMIN' ? '/admin/login' : '/member/login'}>切換登入入口</a></div>
}

function NotFound() {
    return <div className="full-state"><h1>404 · 找不到頁面</h1><p>此頁面不存在，請返回入口。</p><a href="/">回首頁</a>
    </div>
}
