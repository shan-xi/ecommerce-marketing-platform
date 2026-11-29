import {type FormEvent, useState} from 'react';
import {useAuth} from './AuthProvider';
import {navigate, safeReturnTo} from '../../app/router';

export function LoginForm({expectedRole = 'MEMBER'}: { expectedRole?: 'ADMIN' | 'MEMBER' }) {
    const {state, user, error, signIn, signOut} = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [logoutSubmitting, setLogoutSubmitting] = useState(false);
    const [logoutError, setLogoutError] = useState<string | null>(null);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setSubmitting(true);
        setFormError(null);
        try {
            const signedIn = await signIn(email, password);
            if (signedIn.role !== expectedRole) {
                setFormError(`This login page only accepts ${expectedRole}. The signed-in account has role ${signedIn.role}. Please log out and sign in with the correct account.`);
                return;
            }
            const returnTo = safeReturnTo(new URLSearchParams(window.location.search).get('returnTo'), expectedRole);
            navigate(returnTo ?? (expectedRole === 'ADMIN' ? '/admin' : '/'), true);
        } catch (cause) {
            setFormError(cause instanceof Error ? cause.message : 'Login failed');
        } finally {
            setSubmitting(false);
        }
    }

    async function submitLogout() {
        setLogoutSubmitting(true);
        setLogoutError(null);
        try {
            await signOut();
        } catch (cause) {
            setLogoutError(cause instanceof Error ? cause.message : 'Logout failed. Please try again later.');
        } finally {
            setLogoutSubmitting(false);
        }
    }

    if (state === 'loading') return <section className="auth-card"><p>Checking sign-in status…</p></section>;
    if (user && user.role !== expectedRole) return <section className="auth-card"><p className="card-label">Role mismatch</p>
        <h2>{user.role}</h2><p role="alert"
                               className="error-message">This login page only accepts {expectedRole}. The current account has role {user.role}.</p><p
            className="status-detail">{user.userId}</p>
        <button type="button" onClick={() => void submitLogout()}
                disabled={logoutSubmitting}>{logoutSubmitting ? 'Logging out…' : 'Log out and switch account'}</button>
        {(logoutError ?? error) && <p className="error-message">{logoutError ?? error}</p>}</section>;
    if (user) return <section className="auth-card">
        <p className="card-label">Signed in</p>
        <h2>{user.role}</h2><p className="status-detail">{user.userId}</p>
        <button type="button" onClick={() => void submitLogout()} disabled={logoutSubmitting}>
            {logoutSubmitting ? 'Logging out…' : 'Log out'}
        </button>
        {(logoutError ?? error) && <p className="error-message">{logoutError ?? error}</p>}
    </section>;

    return <section className="auth-card">
        <p className="card-label">SECURE ACCESS</p>
        <h2>{expectedRole === 'ADMIN' ? 'Admin Login' : 'Member Login'}</h2>
        <form onSubmit={submit}>
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="username" value={email}
                   onChange={(event) => setEmail(event.target.value)} required/>
            <label htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete="current-password" value={password}
                   onChange={(event) => setPassword(event.target.value)} required/>
            <button type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}</button>
        </form>
        {(formError ?? error) && <p className="error-message">{formError ?? error}</p>}
        {expectedRole === 'MEMBER' && <div className="auth-switch auth-member-links"><a href="/member/register">Create an account →</a><a href="/member/forgot-password">Forgot password?</a></div>}<p className="status-detail">Authentication is managed through an HttpOnly cookie; JWTs are not stored in browser storage.</p>
    </section>;
}
