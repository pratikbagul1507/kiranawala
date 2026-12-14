// Opening PhonePe / Google Pay with the payee and amount filled in, using the shop's own payment QR.
import { img } from './api.js';

export const isAndroid = () => /Android/i.test(navigator.userAgent);
export const isIos = () => /iPhone|iPad|iPod/i.test(navigator.userAgent);
export const isPhone = () => isAndroid() || isIos();

// The text inside a UPI QR looks like: upi://pay?pa=name@bank&pn=Shop%20Name
export function parseUpi(text = '') {
  if (!/^upi:\/\/pay\?/i.test(text.trim())) return null;
  const params = Object.fromEntries(new URLSearchParams(text.trim().slice(text.indexOf('?') + 1)));
  return /^[\w.\-]+@[\w.\-]+$/.test(params.pa || '') ? params : null;
}

// Reads the UPI details out of the shop's QR picture. Returns null if it cannot be read.
export const readQr = (file) => readQrUrl(img(file));

export async function readQrUrl(url) {
  try {
    const image = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const { default: jsQR } = await import('jsqr'); // loaded only when someone pays online
    for (const side of [1000, 600, 1600]) { // some posters read better at another size
      const scale = Math.min(1, side / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const found = jsQR(data, width, height);
      if (found) return parseUpi(found.data);
    }
  } catch { /* fall back to showing the QR */ }
  return null;
}

// Apps allow a website to open a payment only for business (merchant) UPI IDs. For personal IDs they
// decline it "for security reasons", so those customers pay with the QR or the UPI ID instead.
export const isBusiness = (payee) => !!payee?.mc && payee.mc !== '0000';

// The payee's details plus the amount of this order, as used in both the app link and the QR.
function payQuery(payee, amount, note) {
  // Personal QRs carry extra settings (mode, purpose, aid, mc=0000 ...) that can make an app ignore the
  // amount, so send only the payee. Business QRs keep their merchant details.
  const rest = isBusiness(payee) ? { ...payee } : { pa: payee.pa, pn: payee.pn || '' };
  // a signature made for the original QR is not valid once an amount is added
  delete rest.sign; delete rest.mode; delete rest.orgid;
  const all = { ...rest, am: Number(amount).toFixed(2), cu: 'INR', tn: note };
  return Object.entries(all).map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%40/g, '@')}`).join('&');
}

// A QR picture that already contains the amount: scanning it fills in the rupees in any UPI app.
export async function amountQr(payee, amount, note) {
  const { default: QRCode } = await import('qrcode');
  return QRCode.toDataURL(`upi://pay?${payQuery(payee, amount, note)}`, { width: 600, margin: 2, errorCorrectionLevel: 'M' });
}

// Link that opens the chosen app. `method` is 'phonepe' or 'gpay'.
export function appLink(method, payee, amount, note) {
  const query = payQuery(payee, amount, note);
  if (isAndroid()) {
    const app = method === 'gpay' ? 'com.google.android.apps.nbu.paisa.user' : 'com.phonepe.app';
    return `intent://pay?${query}#Intent;scheme=upi;package=${app};end`;
  }
  if (isIos()) return `${method === 'gpay' ? 'tez://upi/pay' : 'phonepe://pay'}?${query}`;
  return `upi://pay?${query}`;
}
