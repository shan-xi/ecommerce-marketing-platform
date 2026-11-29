import {type FormEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {
    createAudienceSegment,
    getAudienceSegment,
    listAudienceSegments,
    previewAudience,
    updateAudienceSegment
} from '../../shared/lib/audienceApi';
import type {
    AudienceCondition,
    AudienceField,
    AudienceOperator,
    AudiencePreview,
    AudienceRules,
    AudienceSegment
} from '../../shared/types/audience';
import {Alert, EmptyState, LoadingState, PageHeader, Pagination, Panel} from '../../shared/components/AdminPrimitives';

const fields: {
    value: AudienceField;
    label: string;
    type: 'integer' | 'decimal' | 'enum' | 'datetime';
    values?: string[]
}[] = [
    {value: 'age', label: '年齡', type: 'integer'},
    {value: 'gender', label: '性別', type: 'enum', values: ['FEMALE', 'MALE', 'OTHER', 'UNDISCLOSED']},
    {value: 'registeredAt', label: '註冊時間', type: 'datetime'},
    {value: 'membershipTier', label: '會員等級', type: 'enum', values: ['STANDARD', 'SILVER', 'GOLD', 'PLATINUM']},
    {value: 'orderCount', label: '訂單數', type: 'integer'},
    {value: 'totalSpending', label: '累計消費 (TWD)', type: 'decimal'},
    {value: 'lastOrderAt', label: '最後訂單時間', type: 'datetime'},
    {value: 'lastLoginAt', label: '最後登入時間', type: 'datetime'}
];
const allOps: AudienceOperator[] = ['=', '!=', '>', '>=', '<', '<=', 'IN', 'NOT IN'];
const allowedOps = (field: AudienceField): AudienceOperator[] => field === 'gender' || field === 'membershipTier' ? ['=', '!=', 'IN', 'NOT IN'] : allOps;
const blankRules = (): AudienceRules => ({
    version: 1,
    match: 'ALL',
    conditions: [{field: 'membershipTier', operator: 'IN', value: ['GOLD', 'PLATINUM']}]
});
const errorMessage = (e: unknown) => e instanceof Error ? e.message : 'Request failed';

export function AudienceAdmin() {
    const [segments, setSegments] = useState<AudienceSegment[]>([]), [page, setPage] = useState(0), [pageInfo, setPageInfo] = useState({
        number: 0,
        size: 20,
        totalElements: 0,
        totalPages: 0
    });
    const [selected, setSelected] = useState<AudienceSegment | null>(null), [name, setName] = useState(''), [description, setDescription] = useState(''), [rules, setRules] = useState<AudienceRules>(blankRules());
    const [preview, setPreview] = useState<AudiencePreview | null>(null), [listError, setListError] = useState<string | null>(null), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [notice, setNotice] = useState<string | null>(null);
    const [listRequest, setListRequest] = useState(0);
    const refresh = useCallback(async (targetPage: number) => {
        setLoading(true);
        setListError(null);
        try {
            const result = await listAudienceSegments(targetPage);
            setSegments(result.data);
            setPageInfo(result.page);
            setPage(result.page.number)
        } catch (e) {
            setListError(errorMessage(e))
        } finally {
            setLoading(false)
        }
    }, []);
    useEffect(() => {
        void refresh(page)
    }, [refresh, page, listRequest]);

    function startNew() {
        setSelected(null);
        setName('');
        setDescription('');
        setRules(blankRules());
        setPreview(null);
        setError(null);
        setNotice(null)
    }

    async function selectSegment(id: string) {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const item = await getAudienceSegment(id);
            setSelected(item);
            setName(item.name);
            setDescription(item.description ?? '');
            setRules(item.rules);
            setPreview(null)
        } catch (e) {
            setError(errorMessage(e))
        } finally {
            setBusy(false)
        }
    }

    function updateCondition(index: number, patch: Partial<AudienceCondition>) {
        setRules(old => ({...old, conditions: old.conditions.map((c, i) => i === index ? {...c, ...patch} : c)}))
    }

    function changeField(index: number, field: AudienceField) {
        const ops = allowedOps(field);
        const spec = fields.find(f => f.value === field);
        updateCondition(index, {field, operator: ops[0], value: spec?.type === 'enum' ? (spec.values?.[0] ?? '') : ''})
    }

    function parseCondition(c: AudienceCondition): AudienceCondition {
        const spec = fields.find(f => f.value === c.field)!;
        const parse = (v: string): string | number => spec.type === 'integer' || spec.type === 'decimal' ? Number(v) : v;
        if (c.operator === 'IN' || c.operator === 'NOT IN') {
            const values = Array.isArray(c.value) ? c.value : String(c.value).split(',').map(v => v.trim());
            return {...c, value: values.map(v => parse(String(v))) as string[] | number[]}
        }
        return {...c, value: parse(String(c.value))}
    }

    const canonicalRules = useMemo(() => ({...rules, conditions: rules.conditions.map(parseCondition)}), [rules]);

    function validate() {
        if (!name.trim()) throw new Error('請輸入 Segment 名稱。');
        if (!rules.conditions.length) throw new Error('至少需要一個條件。');
        for (const c of rules.conditions) {
            const raw = Array.isArray(c.value) ? c.value.join(',') : String(c.value).trim();
            if (!raw.trim()) throw new Error('每個條件都必須填寫值。');
            if ((c.operator === 'IN' || c.operator === 'NOT IN') && raw.split(',').some(v => !v.trim())) throw new Error('IN / NOT IN 不可包含空值。');
            const spec = fields.find(f => f.value === c.field)!;
            if ((spec.type === 'integer' || spec.type === 'decimal') && raw.split(',').some(v => !Number.isFinite(Number(v)))) throw new Error('數值條件必須填入有效數字。');
            if (spec.type === 'datetime' && !raw.match(/T.*(?:Z|[+-]\d{2}:?\d{2})$/)) throw new Error('日期時間必須使用含時區的 ISO-8601 格式。')
        }
    }

    async function runPreview() {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            validate();
            setPreview(await previewAudience(canonicalRules))
        } catch (e) {
            setError(errorMessage(e))
        } finally {
            setBusy(false)
        }
    }

    async function save(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            validate();
            const input = {name: name.trim(), description: description.trim() || null, rules: canonicalRules};
            const saved = selected ? await updateAudienceSegment(selected.id, input) : await createAudienceSegment(input);
            setSelected(saved);
            setName(saved.name);
            setRules(saved.rules);
            setNotice(selected ? 'Segment 已更新。' : 'Segment 已建立。');
            if (!selected) {
                setPage(0);
                await refresh(0)
            } else setListRequest(v => v + 1)
        } catch (e) {
            setError(errorMessage(e))
        } finally {
            setBusy(false)
        }
    }

    return <div className="feature-page audience-feature">
        <PageHeader eyebrow="AUDIENCE" title="Audience Segments"
                    description="建立可重複使用的會員條件，並在儲存前預覽符合人數。"
                    action={<button type="button" onClick={startNew}>新增 Segment</button>}/>
        {error && <Alert>{error}</Alert>}{notice && <Alert kind="success">{notice}</Alert>}
        <div className="audience-workspace">
            <Panel title={`Segments · ${pageInfo.totalElements}`} description="選取既有 Segment 查看或編輯。">
                {loading ? <LoadingState label="載入 Segment…"/> : listError ?
                    <EmptyState title="無法載入 Segment" description={listError}
                                action={<button type="button" className="secondary"
                                                onClick={() => void refresh(page)}>重新載入</button>}/> : segments.length === 0 ?
                        <EmptyState title="尚無 Audience Segment" description="建立第一個 Segment，定義會員篩選條件。"
                                    action={<button type="button" className="secondary"
                                                    onClick={() => void refresh(page)}>重新載入</button>}/> :
                        <div className="segment-list redesigned-list">{segments.map(s => <button type="button"
                                                                                                 key={s.id}
                                                                                                 className={`segment-item ${selected?.id === s.id ? 'selected' : ''}`}
                                                                                                 onClick={() => void selectSegment(s.id)}
                                                                                                 aria-current={selected?.id === s.id ? 'true' : undefined}>
                            <strong>{s.name}</strong><small>更新於 {new Date(s.updatedAt).toLocaleDateString()}</small><span>{s.rules.conditions.length} 個條件</span>
                        </button>)}</div>}
                <Pagination page={pageInfo.number} totalPages={pageInfo.totalPages}
                            onPrevious={() => setPage(p => Math.max(0, p - 1))} onNext={() => setPage(p => p + 1)}/>
            </Panel>
            <form className="ui-panel audience-editor" onSubmit={save}>
                <header className="ui-panel-head">
                    <div><h2>{selected ? '編輯 Segment' : '建立 Segment'}</h2>
                        <p>{selected ? '調整條件並儲存更新。' : '設定名稱、描述與會員篩選條件。'}</p></div>
                    {selected && <button type="button" className="secondary" onClick={startNew}>新增模式</button>}
                </header>
                <div className="form-grid"><label className="field">Segment 名稱<input maxLength={120} value={name}
                                                                                       onChange={e => setName(e.target.value)}
                                                                                       required disabled={busy}/><small>最多
                    120 字元</small></label><label className="field">描述<textarea maxLength={500} rows={3}
                                                                                   value={description}
                                                                                   onChange={e => setDescription(e.target.value)}
                                                                                   disabled={busy}/></label></div>
                <div className="conditions-heading">
                    <div><h3>篩選條件</h3><p>所有條件均需符合（ALL / AND）。</p></div>
                    <button type="button" className="secondary" disabled={busy} onClick={() => setRules(r => ({
                        ...r,
                        conditions: [...r.conditions, {field: 'age', operator: '=', value: ''}]
                    }))}>＋ 新增條件
                    </button>
                </div>
                {rules.conditions.map((c, i) => {
                    const spec = fields.find(f => f.value === c.field)!;
                    return <div className="condition-row redesigned-condition" key={i}>
                        <label className="field"><span>會員欄位</span><select value={c.field} disabled={busy}
                                                                              onChange={e => changeField(i, e.target.value as AudienceField)}>{fields.map(f =>
                            <option key={f.value} value={f.value}>{f.label}</option>)}</select></label>
                        <label className="field"><span>運算子</span><select value={c.operator} disabled={busy}
                                                                            onChange={e => {
                                                                                const op = e.target.value as AudienceOperator;
                                                                                updateCondition(i, {
                                                                                    operator: op,
                                                                                    value: op === 'IN' || op === 'NOT IN' ? '' : spec.values?.[0] ?? ''
                                                                                })
                                                                            }}>{allowedOps(c.field).map(op => <option
                            key={op}>{op}</option>)}</select></label>
                        <label
                            className="field condition-value"><span>條件值</span>{spec.values && c.operator !== 'IN' && c.operator !== 'NOT IN' ?
                            <select value={String(c.value)} disabled={busy}
                                    onChange={e => updateCondition(i, {value: e.target.value})}>{spec.values.map(v =>
                                <option key={v}>{v}</option>)}</select> : <input
                                type={spec.type === 'datetime' || c.operator === 'IN' || c.operator === 'NOT IN' ? 'text' : 'number'}
                                step={spec.type === 'decimal' ? '0.01' : spec.type === 'integer' ? '1' : 'any'}
                                placeholder={c.operator === 'IN' || c.operator === 'NOT IN' ? '以逗號分隔' : '輸入值'}
                                value={Array.isArray(c.value) ? c.value.join(',') : String(c.value)} disabled={busy}
                                onChange={e => updateCondition(i, {value: e.target.value})}/>}</label>
                        <button type="button" className="icon-button remove-condition"
                                aria-label={`移除第 ${i + 1} 個條件`} disabled={busy || rules.conditions.length === 1}
                                onClick={() => setRules(r => ({
                                    ...r,
                                    conditions: r.conditions.filter((_, j) => j !== i)
                                }))}>移除
                        </button>
                    </div>
                })}
                <div className="editor-actions">
                    <button type="button" className="secondary" disabled={busy}
                            onClick={() => void runPreview()}>預覽受眾
                    </button>
                    <button type="submit"
                            disabled={busy || !name.trim()}>{busy ? '處理中…' : selected ? '儲存變更' : '建立 Segment'}</button>
                </div>
                {preview && <section className="ui-preview"><h3>Preview 結果</h3><p
                    className="preview-count">{preview.count.toLocaleString()} <span>位符合會員</span></p><p
                    className="muted">API 回傳最多 10
                    筆樣本；此預覽不是儲存或發布時的固定快照。</p>{preview.sample.length === 0 ?
                    <EmptyState title="沒有符合會員"/> :
                    <ul>{preview.sample.map(m => <li key={m.memberId}>{m.displayName}<small>{m.memberId}</small>
                    </li>)}</ul>}</section>}
            </form>
        </div>
    </div>
}
