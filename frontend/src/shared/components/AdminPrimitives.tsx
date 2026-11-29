import type {ReactNode} from 'react';

export function PageHeader({title, description, eyebrow, action}: {
    title: string;
    description?: string;
    eyebrow?: string;
    action?: ReactNode
}) {
    return <header className="ui-page-header">
        <div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p>{description}</p>}
        </div>
        {action && <div className="ui-page-action">{action}</div>}</header>;
}

export function Panel({title, description, children, action, className = ''}: {
    title?: string;
    description?: string;
    children: ReactNode;
    action?: ReactNode;
    className?: string
}) {
    return <section className={`ui-panel ${className}`}>
        <header className="ui-panel-head">{(title || description) &&
            <div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>}{action}</header>
        {children}</section>;
}

export function Alert({kind = 'error', children}: { kind?: 'error' | 'success' | 'info'; children: ReactNode }) {
    return <div className={`ui-alert ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function LoadingState({label = 'Loading…'}: { label?: string }) {
    return <div className="ui-state loading" role="status" aria-live="polite"><span className="ui-spinner"
                                                                                    aria-hidden="true"/>{label}</div>;
}

export function EmptyState({title, description, action}: { title: string; description?: string; action?: ReactNode }) {
    return <div className="ui-state empty"><h3>{title}</h3>{description && <p>{description}</p>}{action}</div>;
}

export function Pagination({page, totalPages, onPrevious, onNext}: {
    page: number;
    totalPages: number;
    onPrevious: () => void;
    onNext: () => void
}) {
    if (totalPages <= 1) return null;
    return <nav className="ui-pagination" aria-label="Pagination">
        <button type="button" className="secondary" disabled={page <= 0} onClick={onPrevious}>Previous</button>
        <span>Page {page + 1} / {totalPages}</span>
        <button type="button" className="secondary" disabled={page + 1 >= totalPages} onClick={onNext}>Next</button>
    </nav>;
}

export function StatusBadge({status}: { status: string }) {
    return <span className={`ui-status status-${status.toLowerCase()}`}>{status}</span>;
}
