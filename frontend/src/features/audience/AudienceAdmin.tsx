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
    {value: 'age', label: 'Age', type: 'integer'},
    {value: 'gender', label: 'Gender', type: 'enum', values: ['FEMALE', 'MALE', 'OTHER', 'UNDISCLOSED']},
    {value: 'registeredAt', label: 'Registration Date', type: 'datetime'},
    {value: 'membershipTier', label: 'Membership Tier', type: 'enum', values: ['STANDARD', 'SILVER', 'GOLD', 'PLATINUM']},
    {value: 'orderCount', label: 'Order Count', type: 'integer'},
    {value: 'totalSpending', label: 'Total Spending (TWD)', type: 'decimal'},
    {value: 'lastOrderAt', label: 'Last Order Date', type: 'datetime'},
    {value: 'lastLoginAt', label: 'Last Login Date', type: 'datetime'}
];
const allOps: AudienceOperator[] = ['=', '!=', '>', '>=', '<', '<=', 'IN', 'NOT IN'];
const allowedOps = (field: AudienceField): AudienceOperator[] => field === 'gender' || field === 'membershipTier' ? ['=', '!=', 'IN', 'NOT IN'] : allOps;
const blankRules = (): AudienceRules => ({
    version: 1,
    match: 'ALL',
    conditions: [{field: 'membershipTier', operator: 'IN', value: ['STANDARD', 'SILVER', 'GOLD', 'PLATINUM']}]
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
        if (!name.trim()) throw new Error('Enter a segment name.');
        if (!rules.conditions.length) throw new Error('At least one condition is required.');
        for (const c of rules.conditions) {
            const raw = Array.isArray(c.value) ? c.value.join(',') : String(c.value).trim();
            if (!raw.trim()) throw new Error('Every condition must have a value.');
            if ((c.operator === 'IN' || c.operator === 'NOT IN') && raw.split(',').some(v => !v.trim())) throw new Error('IN / NOT IN values cannot be empty.');
            const spec = fields.find(f => f.value === c.field)!;
            if ((spec.type === 'integer' || spec.type === 'decimal') && raw.split(',').some(v => !Number.isFinite(Number(v)))) throw new Error('Numeric conditions must contain valid numbers.');
            if (spec.type === 'datetime' && !raw.match(/T.*(?:Z|[+-]\d{2}:?\d{2})$/)) throw new Error('Date-time values must use ISO-8601 format with a time zone.')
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
            setNotice(selected ? 'Segment updated.' : 'Segment created.');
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
                    description="Create reusable member criteria and preview the matching count before saving."
                    action={<button type="button" onClick={startNew}>New Segment</button>}/>
        {error && <Alert>{error}</Alert>}{notice && <Alert kind="success">{notice}</Alert>}
        <div className="audience-workspace">
            <Panel title={`Segments · ${pageInfo.totalElements}`} description="Select an existing segment to view or edit it.">
                {loading ? <LoadingState label="Loading segments…"/> : listError ?
                    <EmptyState title="Unable to Load Segments" description={listError}
                                action={<button type="button" className="secondary"
                                                onClick={() => void refresh(page)}>Reload</button>}/> : segments.length === 0 ?
                        <EmptyState title="No Audience Segments Yet" description="Create your first segment to define member filters."
                                    action={<button type="button" className="secondary"
                                                    onClick={() => void refresh(page)}>Reload</button>}/> :
                        <div className="segment-list redesigned-list">{segments.map(s => <button type="button"
                                                                                                 key={s.id}
                                                                                                 className={`segment-item ${selected?.id === s.id ? 'selected' : ''}`}
                                                                                                 onClick={() => void selectSegment(s.id)}
                                                                                                 aria-current={selected?.id === s.id ? 'true' : undefined}>
                            <strong>{s.name}</strong><small>Updated {new Date(s.updatedAt).toLocaleDateString()}</small><span>{s.rules.conditions.length} conditions</span>
                        </button>)}</div>}
                <Pagination page={pageInfo.number} totalPages={pageInfo.totalPages}
                            onPrevious={() => setPage(p => Math.max(0, p - 1))} onNext={() => setPage(p => p + 1)}/>
            </Panel>
            <form className="ui-panel audience-editor" onSubmit={save}>
                <header className="ui-panel-head">
                    <div><h2>{selected ? 'Edit Segment' : 'Create Segment'}</h2>
                        <p>{selected ? 'Adjust the criteria and save your changes.' : 'Set a name, description, and member filter criteria.'}</p></div>
                    {selected && <button type="button" className="secondary" onClick={startNew}>New Mode</button>}
                </header>
                <div className="form-grid"><label className="field">Segment Name<input maxLength={120} value={name}
                                                                                       onChange={e => setName(e.target.value)}
                                                                                       required disabled={busy}/><small>Up to 
                    120  characters</small></label><label className="field">Description<textarea maxLength={500} rows={3}
                                                                                   value={description}
                                                                                   onChange={e => setDescription(e.target.value)}
                                                                                   disabled={busy}/></label></div>
                <div className="conditions-heading">
                    <div><h3>Filter Criteria</h3><p>All conditions must match (ALL / AND).</p></div>
                    <button type="button" className="secondary" disabled={busy} onClick={() => setRules(r => ({
                        ...r,
                        conditions: [...r.conditions, {field: 'age', operator: '=', value: ''}]
                    }))}>＋ Add Condition
                    </button>
                </div>
                {rules.conditions.map((c, i) => {
                    const spec = fields.find(f => f.value === c.field)!;
                    return <div className="condition-row redesigned-condition" key={i}>
                        <label className="field"><span>Member Field</span><select value={c.field} disabled={busy}
                                                                              onChange={e => changeField(i, e.target.value as AudienceField)}>{fields.map(f =>
                            <option key={f.value} value={f.value}>{f.label}</option>)}</select></label>
                        <label className="field"><span>Operator</span><select value={c.operator} disabled={busy}
                                                                            onChange={e => {
                                                                                const op = e.target.value as AudienceOperator;
                                                                                updateCondition(i, {
                                                                                    operator: op,
                                                                                    value: op === 'IN' || op === 'NOT IN' ? '' : spec.values?.[0] ?? ''
                                                                                })
                                                                            }}>{allowedOps(c.field).map(op => <option
                            key={op}>{op}</option>)}</select></label>
                        <label
                            className="field condition-value"><span>Value</span>{spec.values && c.operator !== 'IN' && c.operator !== 'NOT IN' ?
                            <select value={String(c.value)} disabled={busy}
                                    onChange={e => updateCondition(i, {value: e.target.value})}>{spec.values.map(v =>
                                <option key={v}>{v}</option>)}</select> : <input
                                type={spec.type === 'datetime' || c.operator === 'IN' || c.operator === 'NOT IN' ? 'text' : 'number'}
                                step={spec.type === 'decimal' ? '0.01' : spec.type === 'integer' ? '1' : 'any'}
                                placeholder={c.operator === 'IN' || c.operator === 'NOT IN' ? 'Separate values with commas' : 'Enter a value'}
                                value={Array.isArray(c.value) ? c.value.join(',') : String(c.value)} disabled={busy}
                                onChange={e => updateCondition(i, {value: e.target.value})}/>}</label>
                        <button type="button" className="icon-button remove-condition"
                                aria-label={`RemovePage ${i + 1}  conditions`} disabled={busy || rules.conditions.length === 1}
                                onClick={() => setRules(r => ({
                                    ...r,
                                    conditions: r.conditions.filter((_, j) => j !== i)
                                }))}>Remove
                        </button>
                    </div>
                })}
                <div className="editor-actions">
                    <button type="button" className="secondary" disabled={busy}
                            onClick={() => void runPreview()}>Preview Audience
                    </button>
                    <button type="submit"
                            disabled={busy || !name.trim()}>{busy ? 'Processing…' : selected ? 'Save Changes' : 'Create Segment'}</button>
                </div>
                {preview && <section className="ui-preview"><h3>Preview Results</h3><p
                    className="preview-count">{preview.count.toLocaleString()} <span>matching members</span></p><p
                    className="muted">The API returns up to 10
                     sample records. This preview is not a fixed snapshot for saving or publishing.</p>{preview.sample.length === 0 ?
                    <EmptyState title="No matching members"/> :
                    <ul>{preview.sample.map(m => <li key={m.memberId}>{m.displayName}<small>{m.memberId}</small>
                    </li>)}</ul>}</section>}
            </form>
        </div>
    </div>
}
