import {type FormEvent, useCallback, useEffect, useState} from 'react';
import {listAudienceSegments} from '../../shared/lib/audienceApi';
import {
    createCampaign,
    getCampaign,
    listCampaigns,
    previewCampaignAudience,
    updateCampaign
} from '../../shared/lib/campaignApi';
import type {AudiencePreview, AudienceRules, AudienceSegment} from '../../shared/types/audience';
import type {Campaign, CampaignStatus, CampaignSummary, CampaignWrite} from '../../shared/types/campaign';
import {CampaignCoupons} from './CampaignCoupons';
import {CampaignLifecycle} from './CampaignLifecycle';
import {CampaignEmail} from './CampaignEmail';
import {
    Alert,
    EmptyState,
    LoadingState,
    PageHeader,
    Pagination,
    Panel,
    StatusBadge
} from '../../shared/components/AdminPrimitives';

const emptyRules = (): AudienceRules => ({
    version: 1,
    match: 'ALL',
    conditions: [{field: 'age', operator: '>=', value: 18}]
});
const dateValue = (value?: string) => value ? new Date(value).toISOString().slice(0, 16) : '';
const errorText = (e: unknown) => e instanceof Error ? e.message : 'An unexpected error occurred.';
type WorkspaceTab = 'overview' | 'audience' | 'coupons' | 'message' | 'email';
const tabs: { id: WorkspaceTab; label: string; description: string }[] = [{
    id: 'overview',
    label: 'Details',
    description: 'Campaign name, schedule, and landing page'
}, {id: 'audience', label: 'Audience', description: 'Select an audience and preview the estimate'}, {
    id: 'coupons',
    label: 'Coupons',
    description: 'Coupon configuration'
}, {id: 'message', label: 'Inbox Message', description: 'Edit the in-app message and manage publication'}, {id: 'email', label: 'Email Push', description: 'Configure optional marketing email and view its independent delivery status'}];

export function CampaignAdmin() {
    const [rows, setRows] = useState<CampaignSummary[]>([]), [segments, setSegments] = useState<AudienceSegment[]>([]), [page, setPage] = useState(0), [pageInfo, setPageInfo] = useState({
        number: 0,
        size: 20,
        totalElements: 0,
        totalPages: 0
    }), [status, setStatus] = useState<CampaignStatus | ''>(''), [listError, setListError] = useState<string | null>(null), [listLoading, setListLoading] = useState(true);
    const [selected, setSelected] = useState<Campaign | null>(null), [creating, setCreating] = useState(false), [sourceCampaignId, setSourceCampaignId] = useState(''), [tab, setTab] = useState<WorkspaceTab>('overview'), [name, setName] = useState(''), [description, setDescription] = useState(''), [startsAt, setStartsAt] = useState(''), [endsAt, setEndsAt] = useState(''), [headline, setHeadline] = useState(''), [body, setBody] = useState(''), [segmentId, setSegmentId] = useState(''), [useRules, setUseRules] = useState(false), [rulesText, setRulesText] = useState(JSON.stringify(emptyRules(), null, 2)), [preview, setPreview] = useState<AudiencePreview | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [notice, setNotice] = useState<string | null>(null);
    const readOnly = Boolean(selected && selected.status !== 'DRAFT');
    const refresh = useCallback(async (p: number, filter: CampaignStatus | '') => {
        setListLoading(true);
        setListError(null);
        try {
            const result = await listCampaigns(p, 20, filter);
            setRows(result.data);
            setPageInfo(result.page);
            setPage(result.page.number)
        } catch (e) {
            setListError(errorText(e))
        } finally {
            setListLoading(false)
        }
    }, []);
    useEffect(() => {
        void refresh(page, status)
    }, [page, status, refresh]);
    useEffect(() => {
        listAudienceSegments(0, 100).then(r => setSegments(r.data)).catch(e => setError(errorText(e)))
    }, []);

    function reset() {
        setSelected(null);
        setCreating(true);
        setSourceCampaignId('');
        setTab('overview');
        setName('');
        setDescription('');
        setStartsAt('');
        setEndsAt('');
        setHeadline('');
        setBody('');
        setSegmentId('');
        setUseRules(false);
        setRulesText(JSON.stringify(emptyRules(), null, 2));
        setPreview(null);
        setError(null);
        setNotice(null)
    }

    async function openCampaign(id: string) {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const c = await getCampaign(id);
            setCreating(false);
            setSourceCampaignId('');
            setSelected(c);
            setTab('overview');
            setName(c.name);
            setDescription(c.description ?? '');
            setStartsAt(dateValue(c.startsAt));
            setEndsAt(dateValue(c.endsAt));
            setHeadline(c.landingPage.headline);
            setBody(c.landingPage.body);
            setSegmentId(c.audience.segmentId ?? '');
            setUseRules(Boolean(c.audience.rules));
            setRulesText(JSON.stringify(c.audience.rules ?? emptyRules(), null, 2));
            setPreview(null)
        } catch (e) {
            setError(errorText(e))
        } finally {
            setBusy(false)
        }
    }

    async function copyAudienceFromCampaign(id: string) {
        setSourceCampaignId(id);
        setError(null);
        if (!id) return;
        setBusy(true);
        try {
            const source = await getCampaign(id);
            setSegmentId(source.audience.segmentId ?? '');
            setUseRules(Boolean(source.audience.rules));
            setRulesText(JSON.stringify(source.audience.rules ?? emptyRules(), null, 2));
            setNotice(`Audience settings copied from “${source.name}”. Review the settings before saving.`);
        } catch (e) {
            setError(`Unable to copy audience settings: ${errorText(e)}`);
        } finally {
            setBusy(false);
        }
    }

    function payload(): CampaignWrite {
        let rules: AudienceRules | null = null;
        if (useRules) {
            try {
                rules = JSON.parse(rulesText) as AudienceRules
            } catch {
                throw new Error('Audience rules must be valid JSON.')
            }
        }
        if (!segmentId && !rules) throw new Error('Select a segment or enable campaign-specific rules.');
        if (!startsAt || !endsAt) throw new Error('Enter the start and end times.');
        if (new Date(startsAt) >= new Date(endsAt)) throw new Error('The campaign start time must be earlier than its end time.');
        if (!name.trim() || !headline.trim() || !body.trim()) throw new Error('Name, landing page title, and content are required.');
        return {
            name: name.trim(),
            description: description.trim() || null,
            startsAt: new Date(startsAt).toISOString(),
            endsAt: new Date(endsAt).toISOString(),
            landingPage: {headline, body},
            audience: {segmentId: segmentId || null, ...(useRules ? {rules: rules!} : {})}
        }
    }

    async function save(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const input = payload();
            const c = selected ? await updateCampaign(selected.id, input) : await createCampaign(input);
            setSelected(c);
            setCreating(false);
            setNotice(selected ? 'Campaign draft updated.' : 'Campaign draft created.');
            await refresh(page, status)
        } catch (e) {
            setError(errorText(e))
        } finally {
            setBusy(false)
        }
    }

    async function saveAudience() {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const input = payload();
            const c = await updateCampaign(selected!.id, input);
            setSelected(c);
            setNotice('Audience settings saved.')
        } catch (e) {
            setError(errorText(e))
        } finally {
            setBusy(false)
        }
    }

    async function runPreview() {
        if (!selected) {
            setError('Save the campaign before previewing the saved audience.');
            return
        }
        setBusy(true);
        setError(null);
        try {
            setPreview(await previewCampaignAudience(selected.id))
        } catch (e) {
            setError(errorText(e))
        } finally {
            setBusy(false)
        }
    }

    return <div className="feature-page campaign-feature">
        <PageHeader eyebrow="CAMPAIGNS" title="Campaign Management"
                    description="Create campaign drafts, configure audiences and offers, and perform actions based on campaign status."
                    action={<button type="button" onClick={reset}>＋ New Campaign</button>}/>
        {error && <Alert>{error}</Alert>}{notice && <Alert kind="success">{notice}</Alert>}
        <Panel title="Campaign List" description="View campaigns by status and select one to open its workspace.">
            <div className="campaign-list-toolbar"><label className="field">Filter by Status<select value={status}
                                                                                            onChange={e => {
                                                                                                setStatus(e.target.value as CampaignStatus | '');
                                                                                                setPage(0)
                                                                                            }}>
                <option value="">All statuses</option>
                <option value="DRAFT">DRAFT</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="PAUSED">PAUSED</option>
                <option value="ENDED">ENDED</option>
            </select></label><span className="muted">Total: {pageInfo.totalElements} items</span></div>
            {listLoading ? <LoadingState label="Loading campaigns…"/> : listError ?
                <EmptyState title="Unable to Load Campaigns" description={listError}
                            action={<button type="button" className="secondary"
                                            onClick={() => void refresh(page, status)}>Reload</button>}/> : rows.length === 0 ?
                    <EmptyState title="No campaigns found" description="Create a new campaign draft to get started."
                                action={<button type="button" className="secondary"
                                                onClick={() => void refresh(page, status)}>Reload</button>}/> :
                    <div className="table-wrap">
                        <table className="campaign-table">
                            <thead>
                            <tr>
                                <th>Campaign</th>
                                <th>Status</th>
                                <th>Campaign Period</th>
                                <th>Last Updated</th>
                                <th>Actions</th>
                            </tr>
                            </thead>
                            <tbody>{rows.map(c => <tr key={c.id}>
                                <td><strong>{c.name}</strong><small>{c.description || c.id}</small></td>
                                <td><StatusBadge status={c.status}/></td>
                                <td>{new Date(c.startsAt).toLocaleDateString()} – {new Date(c.endsAt).toLocaleDateString()}</td>
                                <td>{new Date(c.updatedAt).toLocaleDateString()}</td>
                                <td>
                                    <button type="button" className="secondary"
                                            onClick={() => void openCampaign(c.id)}>Open Workspace
                                    </button>
                                </td>
                            </tr>)}</tbody>
                        </table>
                    </div>}
            <Pagination page={pageInfo.number} totalPages={pageInfo.totalPages}
                        onPrevious={() => setPage(p => Math.max(0, p - 1))} onNext={() => setPage(p => p + 1)}/>
        </Panel>
        <section className="campaign-workspace">
            <Panel title={selected ? `Campaign Workspace · ${selected.name}` : 'Campaign Workspace'}
                   description={selected ? `ID ${selected.id} · ${selected.status}` : 'Create or select a campaign to display editing and management tools in the workspace below.'}
                   action={selected && selected.status !== 'DRAFT' ?
                       <a className="secondary-link" href={`/admin/campaigns/${selected.id}/analytics`}>Campaign
                           Analytics ↗</a> : undefined}>
                {!selected && !creating && <EmptyState title="No Campaign Selected"
                                          description="Open a campaign from the list above or click New Campaign to create a draft."/>}
                {(selected || creating) && <>
                    {selected && <nav className="workspace-tabs" aria-label="Campaign workspace">
                        <div className="workspace-tab-list" role="tablist">{tabs.map(t => <button key={t.id}
                                                                                                  type="button"
                                                                                                  role="tab"
                                                                                                  aria-selected={tab === t.id}
                                                                                                  className={tab === t.id ? 'active' : ''}
                                                                                                  onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
                        <p>{tabs.find(t => t.id === tab)?.description}</p></nav>}
                    {tab === 'overview' && <form className="workspace-form" onSubmit={save}>
                        <div className="form-grid"><label className="field">Campaign Name<input maxLength={160} required
                                                                                                disabled={readOnly || busy}
                                                                                                value={name}
                                                                                                onChange={e => setName(e.target.value)}/></label><label
                            className="field">Description<textarea rows={3} disabled={readOnly || busy} value={description}
                                                            onChange={e => setDescription(e.target.value)}/></label><label
                            className="field">Start Time<input type="datetime-local" required disabled={readOnly || busy}
                                                             value={startsAt}
                                                             onChange={e => setStartsAt(e.target.value)}/></label><label
                            className="field">End Time<input type="datetime-local" required disabled={readOnly || busy}
                                                             value={endsAt} onChange={e => setEndsAt(e.target.value)}/></label><label
                            className="field">Landing Page Title<input maxLength={200} required
                                                                      disabled={readOnly || busy} value={headline}
                                                                      onChange={e => setHeadline(e.target.value)}/></label><label
                            className="field">Landing Page Content<textarea maxLength={10000} rows={5} required
                                                                         disabled={readOnly || busy} value={body}
                                                                         onChange={e => setBody(e.target.value)}/></label>
                        </div>
                        {creating && <section className="campaign-audience-setup" aria-label="Campaign audience setup">
                            <h3>Audience Settings</h3>
                            <p className="muted">Reuse audience settings from an existing campaign, select a saved segment, or define campaign-specific rules.</p>
                            <label className="field">Copy audience settings from existing campaign
                                <select disabled={busy} value={sourceCampaignId} onChange={e => void copyAudienceFromCampaign(e.target.value)}>
                                    <option value="">Do not copy</option>
                                    {rows.map(c => <option key={c.id} value={c.id}>{c.name} ({c.status})</option>)}
                                </select>
                            </label>
                            <label className="field">Saved Audience Segment
                                <select disabled={busy} value={segmentId} onChange={e => setSegmentId(e.target.value)}>
                                    <option value="">No Segment</option>
                                    {segments.map(segment => <option key={segment.id} value={segment.id}>{segment.name}</option>)}
                                </select>
                            </label>
                            <label className="field field-check"><input type="checkbox" disabled={busy} checked={useRules} onChange={e => setUseRules(e.target.checked)}/>
                                Enable campaign-specific rules (combined with the segment using AND)
                            </label>
                            {useRules && <label className="field">Audience Rules JSON
                                <textarea rows={10} disabled={busy} value={rulesText} onChange={e => setRulesText(e.target.value)}/>
                            </label>}
                        </section>}
                        <div className="editor-actions">
                            <button type="submit"
                                    disabled={busy || readOnly}>{busy ? 'Saving…' : (!selected || selected.status === 'DRAFT') ? 'Save Draft' : 'This campaign is locked'}</button>
                        </div>
                        {readOnly && <p className="ui-note">Campaign details are read-only when the campaign is not in DRAFT status.</p>}</form>}
                    {selected && tab === 'audience' && <div className="workspace-form">
                        <div className="form-grid"><label className="field">Saved Audience Segment<select
                            disabled={readOnly} value={segmentId} onChange={e => setSegmentId(e.target.value)}>
                            <option value="">No Segment</option>
                            {segments.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select></label><label className="field field-check"><input type="checkbox" disabled={readOnly}
                                                                                     checked={useRules}
                                                                                     onChange={e => setUseRules(e.target.checked)}/>campaign-specific
                            rules (combined with the segment using AND)</label></div>
                        {useRules && <label className="field">Audience Rules JSON<textarea rows={10} disabled={readOnly}
                                                                                           value={rulesText}
                                                                                           onChange={e => setRulesText(e.target.value)}/></label>}
                        <div className="editor-actions">
                            <button type="button" disabled={busy || readOnly} onClick={() => void saveAudience()}>Save
                                Audience Settings
                            </button>
                            <button type="button" className="secondary" disabled={busy || !selected}
                                    onClick={() => void runPreview()}>Preview Audience
                            </button>
                        </div>
                        {preview && <div className="ui-preview"><h3>Preview Results</h3>
                            <strong>{preview.count.toLocaleString()} matching members</strong><p
                                className="muted">This is an estimate. When publishing, the existing snapshot
                                process is used.</p>{preview.sample.length > 0 && <ul>{preview.sample.map(m => <li
                                key={m.memberId}>{m.displayName}<small>{m.memberId}</small></li>)}</ul>}</div>}</div>}
                    {selected && tab === 'coupons' &&
                        <CampaignCoupons campaignId={selected.id} editable={selected.status === 'DRAFT'}/>}
                    {selected && tab === 'message' && <CampaignLifecycle campaignId={selected.id} campaignStatus={selected.status}
                                                             onUpdated={async () => {
                                                                 await openCampaign(selected.id);
                                                                 await refresh(page, status)
                                                             }}/>}
                    {selected && tab === 'email' && <CampaignEmail campaignId={selected.id} editable={selected.status === 'DRAFT'}/>}
                </>}
            </Panel>
        </section>
    </div>
}
