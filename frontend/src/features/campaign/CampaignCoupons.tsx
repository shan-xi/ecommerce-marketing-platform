import {type FormEvent, useCallback, useEffect, useState} from 'react';
import {apiRequest, AuthApiError} from '../../shared/lib/authApi';

type Coupon = {
    id: string;
    campaignId: string;
    name: string;
    description: string | null;
    discountType: 'FIXED_AMOUNT' | 'PERCENTAGE';
    discountValue: number;
    minimumOrderAmount: number | null;
    totalQuantity: number;
    claimedQuantity: number;
    startsAt: string;
    endsAt: string
};
type Write = {
    name: string;
    description: string | null;
    discountType: 'FIXED_AMOUNT' | 'PERCENTAGE';
    discountValue: number;
    minimumOrderAmount: number | null;
    totalQuantity: number;
    startsAt: string;
    endsAt: string
};
const localDate = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const errorMessage = (e: unknown) => e instanceof AuthApiError ? `HTTP ${e.status}${e.code ? ` · ${e.code}` : ''}: ${e.message}${e.traceId ? ` (Trace ID: ${e.traceId})` : ''}` : e instanceof Error ? e.message : 'Action failed';

export function CampaignCoupons({campaignId, editable}: { campaignId: string; editable: boolean }) {
    const [items, setItems] = useState<Coupon[]>([]), [editing, setEditing] = useState<Coupon | null>(null), [name, setName] = useState(''), [description, setDescription] = useState(''), [type, setType] = useState<'FIXED_AMOUNT' | 'PERCENTAGE'>('FIXED_AMOUNT'), [value, setValue] = useState('100'), [minimum, setMinimum] = useState(''), [quantity, setQuantity] = useState('100'), [starts, setStarts] = useState(localDate(new Date())), [ends, setEnds] = useState(localDate(new Date(Date.now() + 30 * 86400000))), [error, setError] = useState(''), [notice, setNotice] = useState(''), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
    const refresh = useCallback(async () => {
        setLoading(true);
        try {
            const r = await apiRequest<{ data: Coupon[] }>(`/api/v1/admin/campaigns/${campaignId}/coupons`);
            setItems(r.data);
        } finally {
            setLoading(false);
        }
    }, [campaignId]);
    useEffect(() => {
        void refresh().catch(e => setError(errorMessage(e)))
    }, [refresh]);

    function clear() {
        setError('');
        setNotice('');
        setEditing(null);
        setName('');
        setDescription('');
        setType('FIXED_AMOUNT');
        setValue('100');
        setMinimum('');
        setQuantity('100');
        setStarts(localDate(new Date()));
        setEnds(localDate(new Date(Date.now() + 30 * 86400000)));
    }

    function edit(c: Coupon) {
        setEditing(c);
        setName(c.name);
        setDescription(c.description ?? '');
        setType(c.discountType);
        setValue(String(c.discountValue));
        setMinimum(c.minimumOrderAmount == null ? '' : String(c.minimumOrderAmount));
        setQuantity(String(c.totalQuantity));
        setStarts(localDate(new Date(c.startsAt)));
        setEnds(localDate(new Date(c.endsAt)));
    }

    async function save(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError('');
        setNotice('');
        try {
            if (!name.trim()) throw new Error('Enter a coupon name.');
            if (!Number.isFinite(Number(value)) || Number(value) <= 0 || (type === 'PERCENTAGE' && Number(value) > 100)) throw new Error('Discount value is invalid.');
            if (minimum !== '' && (!Number.isFinite(Number(minimum)) || Number(minimum) < 0)) throw new Error('Minimum order amount cannot be negative.');
            if (!Number.isInteger(Number(quantity)) || Number(quantity) < (editing ? editing.claimedQuantity : 1)) throw new Error('Total quantity must be a valid integer and cannot be lower than the claimed quantity.');
            if (!starts || !ends || new Date(starts) >= new Date(ends)) throw new Error('Start time must be earlier than end time.');
            const payload: Write = {
                name,
                description: description || null,
                discountType: type,
                discountValue: Number(value),
                minimumOrderAmount: minimum === '' ? null : Number(minimum),
                totalQuantity: Number(quantity),
                startsAt: new Date(starts).toISOString(),
                endsAt: new Date(ends).toISOString()
            };
            await apiRequest(`/api/v1/admin/campaigns/${campaignId}/coupons${editing ? `/${editing.id}` : ''}`, {
                method: editing ? 'PUT' : 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(payload)
            });
            clear();
            setNotice(editing ? 'Coupon updated.' : 'Coupon created.');
            await refresh()
        } catch (e) {
            setError(errorMessage(e))
        } finally {
            setBusy(false)
        }
    }

    return <section className="audience-shell" style={{marginTop: 20}}>
        <div className="audience-heading">
            <div><p className="eyebrow">PHASE 6 · COUPON CONFIGURATION</p><h2>Campaign Coupons</h2><p
                className="status-detail">Manage coupons, discounts, quantities, and validity periods for this campaign.</p></div>
            {editable && <button type="button" onClick={clear}>Add Coupon</button>}</div>
        {error && <p className="error-message" role="alert">{error}</p>}{notice &&
        <p className="success-message" role="status">{notice}</p>}
        <div className="table-wrap">
            {loading ? <p role="status" className="state">Loading coupons…</p> : <table>
                <thead>
                <tr>
                    <th>Name</th>
                    <th>Discount</th>
                    <th>Quantity</th>
                    <th>Validity Period</th>
                    <th></th>
                </tr>
                </thead>
                <tbody>{!loading && items.map(c => <tr key={c.id}>
                    <td><strong>{c.name}</strong><small>{c.description}</small></td>
                    <td>{c.discountType === 'PERCENTAGE' ? `${c.discountValue}%` : `NT$ ${c.discountValue}`}</td>
                    <td>{c.claimedQuantity} / {c.totalQuantity}</td>
                    <td>{new Date(c.startsAt).toLocaleString()} – {new Date(c.endsAt).toLocaleString()}</td>
                    <td>{editable &&
                        <button className="secondary" type="button" onClick={() => edit(c)}>Edit</button>}</td>
                </tr>)}{!loading && items.length === 0 && <tr>
                    <td colSpan={5}>No coupons configured yet.</td>
                </tr>}</tbody>
            </table>}
        </div>
        {editable && <form className="segment-editor" style={{marginTop: 18}} onSubmit={save}>
            <div className="editor-title"><h3>{editing ? 'Edit Coupon' : 'Add Coupon'}</h3>{editing &&
                <button type="button" className="secondary" onClick={clear}>Cancel Editing</button>}</div>
            <label>Name<input required maxLength={160} value={name}
                              onChange={e => setName(e.target.value)}/></label><label>Description<textarea rows={2}
                                                                                                    value={description}
                                                                                                    onChange={e => setDescription(e.target.value)}/></label>
            <div className="campaign-dates"><label>Discount Type<select value={type}
                                                                   onChange={e => setType(e.target.value as typeof type)}>
                <option value="FIXED_AMOUNT">Fixed Amount (TWD)</option>
                <option value="PERCENTAGE">Percentage (%)</option>
            </select></label><label>Discount Value<input required type="number" min="0.01"
                                                 max={type === 'PERCENTAGE' ? 100 : undefined} step="0.01" value={value}
                                                 onChange={e => setValue(e.target.value)}/></label></div>
            <div className="campaign-dates"><label>Minimum Order Amount (Optional)<input type="number" min="0" step="0.01"
                                                                             value={minimum}
                                                                             onChange={e => setMinimum(e.target.value)}/></label><label>Total Quantity<input
                required type="number" min={editing ? editing.claimedQuantity : 1} step="1" value={quantity}
                onChange={e => setQuantity(e.target.value)}/></label></div>
            <div className="campaign-dates"><label>Start Time<input required type="datetime-local" value={starts}
                                                                  onChange={e => setStarts(e.target.value)}/></label><label>End Time<input
                required type="datetime-local" value={ends} onChange={e => setEnds(e.target.value)}/></label></div>
            <div className="editor-actions">
                <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save Coupon'}</button>
            </div>
        </form>}
        {!editable && <p className="muted">Coupons are read-only when the campaign is not in DRAFT status.</p>}</section>
}
