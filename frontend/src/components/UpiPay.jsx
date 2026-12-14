import { useEffect, useState } from 'react';
import { img, rupee } from '../lib/api.js';
import { appLink, isPhone, readQr } from '../lib/upi.js';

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
  const app = APP_NAME[method];
  const copy = () => navigator.clipboard?.writeText(payee.pa).then(() => setCopied(true)).catch(() => {});

  return (
    <div className="text-center">
      {payee === undefined && <p className="text-sm text-ink-500">Reading the shop's QR…</p>}
      {payee && (
        <>
          <p className="text-sm">Pay <strong>{rupee(amount)}</strong> to <strong>{payee.pn || shop.name}</strong></p>
          <p className="mt-1 text-xs text-ink-500">{payee.pa} <button type="button" className="font-semibold text-brand-600" onClick={copy}>{copied ? 'Copied ✓' : 'Copy'}</button></p>
          {isPhone()
            ? <a className="btn mt-3 w-full py-3" href={appLink(method, payee, amount, note)}>Open {app} and pay</a>
            : <p className="mt-2 text-xs text-ink-500">On a computer, scan the QR below with {app} on your phone.</p>}
        </>
      )}
      {file && (
        <details className="mt-3" open={!isPhone() || payee === null}>
          <summary className="cursor-pointer text-xs font-semibold text-brand-600">Show QR code</summary>
          <img src={img(file)} alt={`${app} QR code of ${shop.name}`} loading="lazy" className="mx-auto mt-2 max-h-64 rounded-lg border bg-white" />
        </details>
      )}
      {!file && payee === null && <p className="mt-2 text-sm text-ink-500">This shop has not uploaded a {app} QR. Please pay cash.</p>}
    </div>
  );
}
