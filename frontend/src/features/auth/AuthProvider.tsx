import {createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {
    AuthApiError,
    type AuthUser,
    getCurrentUser,
    login as loginRequest,
    logout as logoutRequest
} from '../../shared/lib/authApi';

type AuthState = 'loading' | 'authenticated' | 'anonymous' | 'error';
type AuthContextValue = {
    state: AuthState;
    user: AuthUser | null;
    error: string | null;
    signIn: (email: string, password: string) => Promise<AuthUser>;
    signOut: () => Promise<void>;
    reload: () => Promise<void>;
};
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: { children: ReactNode }) {
    const [state, setState] = useState<AuthState>('loading');
    const [user, setUser] = useState<AuthUser | null>(null);
    const [error, setError] = useState<string | null>(null);

    const reload = useCallback(async () => {
        setState('loading');
        try {
            const current = await getCurrentUser();
            setUser(current);
            setState('authenticated');
            setError(null);
        } catch (cause) {
            setUser(null);
            if (cause instanceof AuthApiError && cause.status === 401) {
                setState('anonymous');
                setError(null);
            } else {
                setState('error');
                setError(cause instanceof TypeError
                    ? 'Unable to connect to the backend. Please try again later.'
                    : cause instanceof Error ? cause.message : 'Unable to verify the current login status. Please try again later.');
            }
        }
    }, []);

    useEffect(() => {
        void reload();
    }, [reload]);

    const signIn = useCallback(async (email: string, password: string) => {
        try {
            const current = await loginRequest({email, password});
            setUser(current);
            setState('authenticated');
            setError(null);
            return current;
        } catch (cause) {
            const message = cause instanceof Error ? cause.message : 'Login failed';
            setError(message);
            setState('anonymous');
            throw cause;
        }
    }, []);

    const signOut = useCallback(async () => {
        setError(null);
        try {
            await logoutRequest();
            setUser(null);
            setState('anonymous');
        } catch (cause) {
            // Keep the current principal visible: the server may not have revoked the
            // refresh-token family, so do not report a successful local sign-out.
            setError(cause instanceof Error
                ? `Logout failed. Unable to confirm that the server session was revoked: ${cause.message}`
                : 'Logout failed. Unable to confirm that the server session was revoked.');
            throw cause;
        }
    }, []);

    const value = useMemo(() => ({state, user, error, signIn, signOut, reload}),
        [state, user, error, signIn, signOut, reload]);
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const value = useContext(AuthContext);
    if (!value) throw new Error('useAuth must be used within AuthProvider');
    return value;
}
