import {type ReactNode, useState} from 'react';
import {useAuth} from '../features/auth/AuthProvider';
import {navigate} from '../app/router';

const navItems = [
    {path: '/member', label: 'Member Home'},
    {path: '/member/messages', label: 'Member Messages'},
    {path: '/member/coupons', label: 'My Coupons'},
    {path: '/member/profile', label: 'Member Profile'}
];

export function MemberLayout({children}: { children: ReactNode }) {
    const {user, signOut} = useAuth();
    const [logoutError, setLogoutError] = useState('');
    const currentPath = location.pathname;
    return <div className="storefront">
        <header className="store-header">
            <a className="store-brand" href="/" onClick={e => {e.preventDefault(); navigate('/')}}><span className="brand-mark">M</span> MarketFlow</a>
            <nav aria-label="Member navigation">{navItems.filter(item => item.path !== '/member/profile' || user).map(item => <a key={item.path}
                href={item.path} aria-current={currentPath === item.path ? 'page' : undefined} className={currentPath === item.path ? 'is-active' : undefined}>{item.label}</a>)}</nav>
            <div className="store-account">{user ? <><span>Member</span><button type="button" onClick={() => {
                setLogoutError(''); void signOut().then(() => navigate('/')).catch(cause => setLogoutError(cause instanceof Error ? cause.message : 'Logout failed. Please try again.'));
            }}>Log out</button></> : <a className="button-link" href="/member/login">Member Login</a>}</div>
        </header>
        {logoutError && <div className="store-global-alert" role="alert">{logoutError}</div>}
        <main className="store-content">{children}</main>
        <footer className="store-footer"><span>MarketFlow · Campaign & Coupon</span><a href="/admin/login">Admin</a></footer>
    </div>
}
