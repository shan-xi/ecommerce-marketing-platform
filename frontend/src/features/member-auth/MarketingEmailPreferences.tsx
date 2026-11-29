import {useEffect,useState} from 'react';
import {getMarketingEmailPreference,updateMarketingEmailPreference,type MarketingEmailPreference} from '../../shared/lib/marketingEmailApi';

export function MarketingEmailPreferences(){
    const [preference,setPreference]=useState<MarketingEmailPreference|null>(null);
    const [busy,setBusy]=useState(false);
    const [error,setError]=useState('');
    const [notice,setNotice]=useState('');
    useEffect(()=>{getMarketingEmailPreference().then(setPreference).catch(e=>setError(e instanceof Error?e.message:'Unable to load marketing email preference.'))},[]);
    async function change(subscribed:boolean){setBusy(true);setError('');setNotice('');try{const result=await updateMarketingEmailPreference(subscribed);setPreference(result);setNotice(subscribed?'You have opted in to campaign marketing email.':'You have withdrawn your marketing email consent.')}catch(e){setError(e instanceof Error?e.message:'Unable to update preference.')}finally{setBusy(false)}}
    return <section className="panel profile-section marketing-email-preferences"><h2>Marketing Email Preferences</h2><p>Choose whether you want to receive optional campaign marketing emails. This setting does not affect password-reset or other transactional emails.</p>{error&&<p className="error-message" role="alert">{error}</p>}{notice&&<p className="success-message" role="status">{notice}</p>}{!preference?<p className="state">Loading preference…</p>:<><label className="field field-check"><input type="checkbox" checked={preference.subscribed} disabled={busy} onChange={e=>void change(e.target.checked)}/> I agree to receive campaign marketing emails from MarketFlow.</label><p className="muted">Consent is optional and can be withdrawn at any time. Every marketing email includes an unsubscribe link. Your current status: <strong>{preference.subscribed?'Subscribed':'Not subscribed'}</strong>.</p>{preference.capturedAt&&<p className="muted">Consent recorded: {new Date(preference.capturedAt).toLocaleString()}</p>}{preference.withdrawnAt&&<p className="muted">Last withdrawn: {new Date(preference.withdrawnAt).toLocaleString()}</p>}</>}</section>
}
