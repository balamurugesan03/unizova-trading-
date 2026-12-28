// Buying a plan: pay the Super Admin's UPI, upload the payment screenshot, wait for approval.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Upload } from 'lucide-react';
import { api } from '../lib/api.js';
import { fileToImage } from '../lib/image.js';
import { Field, Spinner } from './ui.jsx';

export default function BuyPlan({ plan, priceLabel, onClose, onDone, toast }) {
  const [pay, setPay] = useState(null);
  const [err, setErr] = useState('');
  const [qr, setQr] = useState(null);
  const [shot, setShot] = useState(null);
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get(`/account/subscription/payment/${plan._id}`).then(setPay).catch((e) => setErr(e.message)); }, [plan._id]);

  const link = pay?.upiId
    ? `upi://pay?pa=${encodeURIComponent(pay.upiId)}&pn=${encodeURIComponent(pay.payeeName || 'Unizova')}&am=${Number(pay.amount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(`${plan.name} plan`)}`
    : null;
  useEffect(() => {
    if (pay?.qrImage) setQr(pay.qrImage);
    else if (link) QRCode.toDataURL(link, { width: 440, margin: 2 }).then(setQr).catch(() => setQr(null));
  }, [pay, link]);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // lets the same file be picked again
    if (!file) return;
    try { setShot(await fileToImage(file)); } catch (ex) { toast(ex.message, 'err'); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(pay.upiId); toast('UPI ID copied'); } catch { toast('Could not copy - select the UPI ID and copy it', 'err'); } };
  const send = async () => {
    setBusy(true);
    try {
      await api.post('/account/subscription/request', { planId: plan._id, screenshot: shot || undefined, utr });
      toast('Sent - you will be notified when it is approved');
      onDone();
    } catch (e) { toast(e.message, 'err'); setBusy(false); }
  };

  return (
    <div className="modal-bg">
      <div className="modal col" role="dialog" aria-modal="true" aria-label={`Buy ${plan.name}`} style={{ gap: 14, maxWidth: 460 }}>
        <div className="row between"><span className="bold" style={{ fontSize: 17 }}>Buy {plan.name}</span><span className="bold">{priceLabel}</span></div>
        {err && <div className="alert error">{err}</div>}
        {!pay && !err && <Spinner />}
        {pay && !pay.required && <div className="small muted">Send a request for this plan. The admin activates it once payment is confirmed.</div>}
        {pay?.required && (
          <>
            <div className="bold small">1. Pay ₹{Number(pay.amount).toLocaleString('en-IN')} by UPI</div>
            {qr && <img src={qr} alt="UPI QR code" style={{ width: 220, maxWidth: '100%', maxHeight: 320, objectFit: 'contain', alignSelf: 'center', background: '#fff', borderRadius: 12 }} />}
            {pay.payeeName && <div className="small" style={{ textAlign: 'center' }}>{pay.payeeName}</div>}
            {pay.upiId && (
              <div className="row" style={{ gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                <span className="mono small" style={{ wordBreak: 'break-all' }}>{pay.upiId}</span>
                <button className="btn small" onClick={copy}><Copy size={13} /> Copy</button>
                <a className="btn small" href={link}>Open UPI app</a>
              </div>
            )}
            {pay.instructions && <div className="small muted" style={{ whiteSpace: 'pre-wrap' }}>{pay.instructions}</div>}
            <div className="bold small">2. Upload the payment screenshot</div>
            {shot && <img src={shot} alt="Your payment screenshot" style={{ maxHeight: 220, maxWidth: '100%', objectFit: 'contain', alignSelf: 'center', borderRadius: 10 }} />}
            <label className="btn" style={{ cursor: 'pointer' }}><Upload size={14} /> {shot ? 'Change screenshot' : 'Choose screenshot'}<input type="file" accept="image/*" onChange={pick} style={{ display: 'none' }} /></label>
            <Field label="UPI transaction ID / UTR (optional)" hint="Helps the admin find your payment faster"><input className="input mono" value={utr} onChange={(e) => setUtr(e.target.value)} maxLength={40} /></Field>
          </>
        )}
        <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn primary" onClick={send} disabled={busy || !pay || (pay.required && !shot)}>{busy && <Spinner />}{pay?.required ? 'Submit for approval' : 'Send request'}</button>
        </div>
      </div>
    </div>
  );
}
