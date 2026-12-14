import { useEffect, useState } from 'react';
import { img, rupee } from '../lib/api.js';
import { amountQr, appLink, isBusiness, isPhone, readQr } from '../lib/upi.js';

export const APP_NAME = { phonepe: 'PhonePe', gpay: 'Google Pay' };

// Payee details of a shop for one method: undefined = still reading, null = not readable
export function useUpiPayee(shop, method) {
  const [payee, setPayee] = useState(undefined);
  const file = method === 'phonepe' ? shop?.qrPhonePe : method === 'gpay' ? shop?.qrGPay : null;
  useEffect(() => {
    let live = true;
    setPayee(undefined);
    if (!shop || !APP_NAME[method]) return;
    (file ? readQr(file) : Promise.resolve(null)).then((p) => live && setPayee(p || (shop.upiId ? { pa: shop.upiId, pn: shop.name } : null)));
    return () => { live = false; };
  }, [file, method, shop?.upiId]);
  return { payee, file };
}

// "Pay with PhonePe / Google Pay" button, with the shop's QR as the fallback
export default function UpiPay({ shop, method, amount, note }) {
  const { payee, file } = useUpiPayee(shop, method);
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState('');
  useEffect(() => {
    let live = true;
    setQr('');
    if (payee) amountQr(payee, amount, note).then((u) => live && setQr(u)).catch(() => {});
    return () => { live = false; };
  }, [payee, amount, note]);
  const app = APP_NAME[method];
  const copy = () => navigator.clipboard?.writeText(payee.pa).then(() => setCopied(true)).catch(() => {});

  return (
    <div className="text-center">
      {payee === undefined && <p className="text-sm text-ink-500">Reading the shop's QR…</p>}
      {payee && (
        <>
          <p className="text-sm">Pay <strong>{rupee(amount)}</strong> to <strong>{payee.pn || shop.name}</strong></p>
          <p className="mt-1 text-xs text-ink-500">{payee.pa} <button type="button" className="font-semibold text-brand-600" onClick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button></p>
          {isPhone() && isBusiness(payee) && <a className="btn mt-3 w-full py-3" href={appLink(method, payee, amount, note)}>Open {app} and pay</a>}
          {isPhone() && !isBusiness(payee) && (
            <div className="mt-3 rounded-xl bg-ink-50 p-3 text-left">
              <p className="text-sm font-semibold">Pay from this phone in 3 steps</p>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-ink-700">
                <li>Save the QR using the button below.</li>
                <li>Open {app}, tap <strong>Scan</strong>, then pick the saved QR from your gallery.</li>
                <li>Pay, come back here and enter the transaction ID.</li>
              </ol>
              {qr && <a className="btn mt-3 w-full py-3" href={qr} download={`pay-${Math.round(amount)}-rupees.png`}>⬇️ Save QR ({rupee(amount)})</a>}
              <p className="mt-2 text-xs text-ink-500">Or copy the UPI ID above and send {rupee(amount)} to it in {app}.</p>
            </div>
          )}
          {!isPhone() && <p className="mt-2 text-xs text-ink-500">Scan this QR with {app} on your phone.</p>}
        </>
      )}
      {qr && (
        <div className="mt-3">
          <p className="text-sm font-semibold">QR for this order — {rupee(amount)}</p>
          <figure>
            <img src={qr} alt={`UPI QR code to pay ${rupee(amount)} to ${payee.pn || shop.name}`} className="mx-auto mt-2 max-h-64 rounded-lg border bg-white" />
            <figcaption className="mt-1 text-xs text-ink-500">Scanning fills in {rupee(amount)} automatically.</figcaption>
          </figure>
        </div>
      )}
      {/* if the shop's QR could not be read, show their picture as it is */}
      {file && payee === null && (
        <>
          <img src={img(file)} alt={`${app} QR code of ${shop.name}`} loading="lazy" className="mx-auto mt-2 max-h-64 rounded-lg border bg-white" />
          <p className="mt-2 text-sm">Scan and enter <strong>{rupee(amount)}</strong> yourself.</p>
        </>
      )}
      {!file && payee === null && <p className="mt-2 text-sm text-ink-500">This shop has not uploaded a {app} QR. Please pay cash.</p>}
    </div>
  );
}
