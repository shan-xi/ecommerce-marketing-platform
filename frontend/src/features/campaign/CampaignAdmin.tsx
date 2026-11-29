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
const errorText = (e: unknown) => e instanceof Error ? e.message : '發生未知錯誤。';
type WorkspaceTab = 'overview' | 'audience' | 'coupons' | 'message';
const tabs: { id: WorkspaceTab; label: string; description: string }[] = [{
    id: 'overview',
    label: '基本資料',
    description: '活動名稱、期間與 Landing Page'
}, {id: 'audience', label: 'Audience', description: '選擇受眾並預覽估算'}, {
    id: 'coupons',
    label: 'Coupons',
    description: '優惠券設定'
}, {id: 'message', label: 'Message & Delivery', description: '訊息編輯、發布與派送'}];

export function CampaignAdmin() {
    const [rows, setRows] = useState<CampaignSummary[]>([]), [segments, setSegments] = useState<AudienceSegment[]>([]), [page, setPage] = useState(0), [pageInfo, setPageInfo] = useState({
        number: 0,
        size: 20,
        totalElements: 0,
        totalPages: 0
    }), [status, setStatus] = useState<CampaignStatus | ''>(''), [listError, setListError] = useState<string | null>(null), [listLoading, setListLoading] = useState(true);
    const [selected, setSelected] = useState<Campaign | null>(null), [tab, setTab] = useState<WorkspaceTab>('overview'), [name, setName] = useState(''), [description, setDescription] = useState(''), [startsAt, setStartsAt] = useState(''), [endsAt, setEndsAt] = useState(''), [headline, setHeadline] = useState(''), [body, setBody] = useState(''), [segmentId, setSegmentId] = useState(''), [useRules, setUseRules] = useState(false), [rulesText, setRulesText] = useState(JSON.stringify(emptyRules(), null, 2)), [preview, setPreview] = useState<AudiencePreview | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [notice, setNotice] = useState<string | null>(null);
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

    function payload(): CampaignWrite {
        let rules: AudienceRules | null = null;
        if (useRules) {
            try {
                rules = JSON.parse(rulesText) as AudienceRules
            } catch {
                throw new Error('Audience rules 必須是有效 JSON。')
            }
        }
        if (!segmentId && !rules) throw new Error('請選擇 Segment 或啟用 campaign-specific rules。');
        if (!startsAt || !endsAt) throw new Error('請填寫開始與結束時間。');
        if (new Date(startsAt) >= new Date(endsAt)) throw new Error('活動開始時間必須早於結束時間。');
        if (!name.trim() || !headline.trim() || !body.trim()) throw new Error('名稱、Landing Page 標題與內容為必填。');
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
            setNotice(selected ? 'Campaign Draft 已更新。' : 'Campaign Draft 已建立。');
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
            setNotice('Audience 設定已儲存。')
        } catch (e) {
            setError(errorText(e))
        } finally {
            setBusy(false)
        }
    }

    async function runPreview() {
        if (!selected) {
            setError('請先儲存 Campaign，再預覽已儲存的 Audience。');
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
                    description="建立活動草稿、設定受眾與優惠，並依活動狀態執行後續操作。"
                    action={<button type="button" onClick={reset}>＋ 新增 Campaign</button>}/>
        {error && <Alert>{error}</Alert>}{notice && <Alert kind="success">{notice}</Alert>}
        <Panel title="Campaign List" description="依狀態檢視活動；選取項目進入工作區。">
            <div className="campaign-list-toolbar"><label className="field">狀態篩選<select value={status}
                                                                                            onChange={e => {
                                                                                                setStatus(e.target.value as CampaignStatus | '');
                                                                                                setPage(0)
                                                                                            }}>
                <option value="">全部狀態</option>
                <option value="DRAFT">DRAFT</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="PAUSED">PAUSED</option>
                <option value="ENDED">ENDED</option>
            </select></label><span className="muted">共 {pageInfo.totalElements} 筆</span></div>
            {listLoading ? <LoadingState label="載入 Campaign…"/> : listError ?
                <EmptyState title="無法載入 Campaign" description={listError}
                            action={<button type="button" className="secondary"
                                            onClick={() => void refresh(page, status)}>重新載入</button>}/> : rows.length === 0 ?
                    <EmptyState title="目前沒有 Campaign" description="建立新的 Campaign Draft 開始設定。"
                                action={<button type="button" className="secondary"
                                                onClick={() => void refresh(page, status)}>重新載入</button>}/> :
                    <div className="table-wrap">
                        <table className="campaign-table">
                            <thead>
                            <tr>
                                <th>Campaign</th>
                                <th>狀態</th>
                                <th>活動期間</th>
                                <th>更新時間</th>
                                <th>操作</th>
                            </tr>
                            </thead>
                            <tbody>{rows.map(c => <tr key={c.id}>
                                <td><strong>{c.name}</strong><small>{c.description || c.id}</small></td>
                                <td><StatusBadge status={c.status}/></td>
                                <td>{new Date(c.startsAt).toLocaleDateString()} – {new Date(c.endsAt).toLocaleDateString()}</td>
                                <td>{new Date(c.updatedAt).toLocaleDateString()}</td>
                                <td>
                                    <button type="button" className="secondary"
                                            onClick={() => void openCampaign(c.id)}>開啟工作區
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
                   description={selected ? `ID ${selected.id} · ${selected.status}` : '建立或選擇 Campaign，以下工作區會顯示編輯與管理工具。'}
                   action={selected && selected.status !== 'DRAFT' ?
                       <a className="secondary-link" href={`/admin/campaigns/${selected.id}/analytics`}>Campaign
                           Analytics ↗</a> : undefined}>
                {!selected && <EmptyState title="尚未選擇 Campaign"
                                          description="從上方列表開啟一個活動，或按新增 Campaign 建立草稿。"/>}
                {selected && <>
                    <nav className="workspace-tabs" aria-label="Campaign 工作區">
                        <div className="workspace-tab-list" role="tablist">{tabs.map(t => <button key={t.id}
                                                                                                  type="button"
                                                                                                  role="tab"
                                                                                                  aria-selected={tab === t.id}
                                                                                                  className={tab === t.id ? 'active' : ''}
                                                                                                  onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
                        <p>{tabs.find(t => t.id === tab)?.description}</p></nav>
                    {tab === 'overview' && <form className="workspace-form" onSubmit={save}>
                        <div className="form-grid"><label className="field">Campaign 名稱<input maxLength={160} required
                                                                                                disabled={readOnly || busy}
                                                                                                value={name}
                                                                                                onChange={e => setName(e.target.value)}/></label><label
                            className="field">描述<textarea rows={3} disabled={readOnly || busy} value={description}
                                                            onChange={e => setDescription(e.target.value)}/></label><label
                            className="field">開始時間<input type="datetime-local" required disabled={readOnly || busy}
                                                             value={startsAt}
                                                             onChange={e => setStartsAt(e.target.value)}/></label><label
                            className="field">結束時間<input type="datetime-local" required disabled={readOnly || busy}
                                                             value={endsAt} onChange={e => setEndsAt(e.target.value)}/></label><label
                            className="field">Landing Page 標題<input maxLength={200} required
                                                                      disabled={readOnly || busy} value={headline}
                                                                      onChange={e => setHeadline(e.target.value)}/></label><label
                            className="field">Landing Page 內容<textarea maxLength={10000} rows={5} required
                                                                         disabled={readOnly || busy} value={body}
                                                                         onChange={e => setBody(e.target.value)}/></label>
                        </div>
                        <div className="editor-actions">
                            <button type="submit"
                                    disabled={busy || readOnly}>{busy ? '儲存中…' : selected.status === 'DRAFT' ? '儲存 Draft' : '此 Campaign 已鎖定'}</button>
                        </div>
                        {readOnly && <p className="ui-note">Campaign 非 Draft 狀態，基本資料唯讀。</p>}</form>}
                    {tab === 'audience' && <div className="workspace-form">
                        <div className="form-grid"><label className="field">Saved Audience Segment<select
                            disabled={readOnly} value={segmentId} onChange={e => setSegmentId(e.target.value)}>
                            <option value="">不使用 Segment</option>
                            {segments.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select></label><label className="field field-check"><input type="checkbox" disabled={readOnly}
                                                                                     checked={useRules}
                                                                                     onChange={e => setUseRules(e.target.checked)}/>campaign-specific
                            rules（與 Segment 使用 AND）</label></div>
                        {useRules && <label className="field">Audience Rules JSON<textarea rows={10} disabled={readOnly}
                                                                                           value={rulesText}
                                                                                           onChange={e => setRulesText(e.target.value)}/></label>}
                        <div className="editor-actions">
                            <button type="button" disabled={busy || readOnly} onClick={() => void saveAudience()}>儲存
                                Audience 設定
                            </button>
                            <button type="button" className="secondary" disabled={busy || !selected}
                                    onClick={() => void runPreview()}>Preview Audience
                            </button>
                        </div>
                        {preview && <div className="ui-preview"><h3>預覽結果</h3>
                            <strong>{preview.count.toLocaleString()} 位會員符合</strong><p
                                className="muted">此為預覽估算，發布時會依既有 snapshot
                                流程處理。</p>{preview.sample.length > 0 && <ul>{preview.sample.map(m => <li
                                key={m.memberId}>{m.displayName}<small>{m.memberId}</small></li>)}</ul>}</div>}</div>}
                    {tab === 'coupons' &&
                        <CampaignCoupons campaignId={selected.id} editable={selected.status === 'DRAFT'}/>}
                    {tab === 'message' && <CampaignLifecycle campaignId={selected.id} campaignStatus={selected.status}
                                                             onUpdated={async () => {
                                                                 await openCampaign(selected.id);
                                                                 await refresh(page, status)
                                                             }}/>}
                </>}
            </Panel>
        </section>
    </div>
}
