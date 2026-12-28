import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldAlert } from 'lucide-react';

const company = (branding) => (branding?.appName && branding.appName !== 'Unizova' ? branding.appName : 'Unizova Technologies');

const points = (name) => [
  ['We provide software only', `${name} is an AI trading software provider. We are not your broker, portfolio manager or investment adviser, and we do not hold your funds.`],
  ['You trade at your own risk', 'Crypto, stocks, forex, futures and options carry a high risk of loss. You can lose part or all of your money, and with leverage losses can build up very quickly.'],
  ['No guaranteed profit', 'AI signals, scores, backtests and paper-trading results are estimates. Past performance does not guarantee future results.'],
  ['Not financial advice', 'Everything shown in this app is for information and automation only. It is not a recommendation to buy or sell. Consult a qualified financial adviser if you are unsure.'],
  ['You are in control', 'You choose the strategies, limits and live mode, and you are responsible for every order placed through your account, including orders placed by bots you start.'],
  ['Technical risk', 'Internet, exchange, broker or software failures can delay, reject or change orders. Monitor your trades and keep your API keys and password safe.'],
  ['Laws and taxes', 'You are responsible for following the laws that apply to you and for paying your own taxes.'],
  ['Responsibility for losses', `To the extent permitted by law, ${name} is not liable for trading losses or lost profits arising from the use of this software.`],
];

function DisclaimerModal({ name, onClose }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  // portal: the 3D login card is transformed, which would trap a fixed overlay inside it
  return createPortal(
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="risk-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="risk-title" className="risk-title"><ShieldAlert size={22} /> Risk disclaimer</h2>
        <ol className="risk-list">{points(name).map(([t, d]) => <li key={t}><b>{t}.</b> {d}</li>)}</ol>
        <button type="button" className="btn primary block" autoFocus onClick={onClose}>I understand</button>
      </div>
    </div>,
    document.body,
  );
}

// variant: 'login' = notice box, 'signup' = required checkbox, 'footer' = one line inside the app
export default function Disclaimer({ branding, variant = 'login' }) {
  const [open, setOpen] = useState(false);
  const name = company(branding);
  const link = <button type="button" className="risk-link" onClick={() => setOpen(true)}>{variant === 'signup' ? 'risk disclaimer' : 'Read full disclaimer'}</button>;
  return (
    <>
      {variant === 'login' && (
        <div className="risk-note">
          <ShieldAlert size={16} />
          <span><b>Trade at your own risk.</b> {name} only provides AI trading software. Profits are not guaranteed, and you are responsible for your trades and losses. By signing in you accept this. {link}</span>
        </div>
      )}
      {variant === 'signup' && (
        <div className="risk-note">
          <input id="risk-ok" type="checkbox" required />
          <span><label htmlFor="risk-ok">I understand that trading can lose money, that I trade at my own risk, and that {name} only provides AI trading software. I accept the</label> {link}.</span>
        </div>
      )}
      {variant === 'footer' && <footer className="risk-foot">Trade at your own risk. {name} is an AI trading software provider, not a financial adviser. {link}</footer>}
      {open && <DisclaimerModal name={name} onClose={() => setOpen(false)} />}
    </>
  );
}
