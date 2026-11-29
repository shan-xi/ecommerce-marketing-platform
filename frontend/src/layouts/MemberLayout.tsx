import {type ReactNode, useState} from 'react';
import {useAuth} from '../features/auth/AuthProvider';
import {navigate} from '../app/router';

const navItems = [
    {path: '/member', label: '會員首頁'},
    {path: '/member/messages', label: '會員訊息'},
    {path: '/member/coupons', label: '我的優惠券'},
    {path: '/member/profile', label: '會員資料'}
];

export function MemberLayout({children}: { children: ReactNode }) {
    const {user, signOut} = useAuth();
    const [logoutError, setLogoutError] = useState('');
    const currentPath = location.pathname;
    return <div className="storefront">
        <header className="store-header">
            <a className="store-brand" href="/" onClick={e => {e.preventDefault(); navigate('/')}}><span className="brand-mark">M</span> MarketFlow</a>
            <nav aria-label="會員導覽">{navItems.filter(item => item.path !== '/member/profile' || user).map(item => <a key={item.path}
                href={item.path} aria-current={currentPath === item.path ? 'page' : undefined} className={currentPath === item.path ? 'is-active' : undefined}>{item.label}</a>)}</nav>
            <div className="store-account">{user ? <><span>會員</span><button type="button" onClick={() => {
                setLogoutError(''); void signOut().then(() => navigate('/')).catch(cause => setLogoutError(cause instanceof Error ? cause.message : '登出失敗，請重試。'));
            }}>登出</button></> : <a className="button-link" href="/member/login">會員登入</a>}</div>
        </header>
        {logoutError && <div className="store-global-alert" role="alert">{logoutError}</div>}
        <main className="store-content">{children}</main>
        <footer className="store-footer"><span>MarketFlow · Campaign & Coupon</span><a href="/admin/login">Admin</a></footer>
    </div>
}
