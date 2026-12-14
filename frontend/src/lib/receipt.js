// Reads a payment screenshot in the browser and checks that it looks like THIS payment.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export async function readReceipt(file) {
  const { createWorker } = await import('tesseract.js'); // large: downloaded only when a screenshot is chosen
  const worker = await createWorker('eng');
  try { return (await worker.recognize(file)).data.text; }
  finally { await worker.terminate(); }
}

// all dates written in the text, e.g. "14 Dec 2026", "Dec 14, 2026", "14/12/2026"
export function datesIn(text) {
  const out = [];
  const add = (y, m, d) => { if (m >= 0 && m < 12 && d >= 1 && d <= 31) out.push(new Date(+y < 100 ? 2000 + +y : +y, m, +d)); };
  const month = (s) => MONTHS.indexOf(s.slice(0, 3).toLowerCase());
  for (const m of text.matchAll(/\b(\d{1,2})\s*(?:st|nd|rd|th)?[\s-]+([A-Za-z]{3,9})\.?,?[\s-]+(\d{4}|\d{2})\b/g)) add(m[3], month(m[2]), m[1]);
  for (const m of text.matchAll(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/g)) add(m[3], month(m[1]), m[2]);
  for (const m of text.matchAll(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/g)) add(m[3], m[2] - 1, m[1]);
  return out;
}

export function utrIn(text) {
  const labelled = text.match(/(?:UTR|UPI\s*(?:transaction|txn|ref)[^\d\n]{0,20}(?:ID|No)?)[^\d]{0,25}(\d{12})(?!\d)/i);
  if (labelled) return labelled[1];
  return [...text.matchAll(/(?<![\dA-Za-z])\d{12}(?!\d)/g)].map((m) => m[0]).find((n) => !/^91[6-9]/.test(n)) || '';
}

// Returns { error } for a wrong screenshot, or { utr } (may be empty) for an acceptable one.
export function checkReceipt(text, { amount, orderedAt }) {
  const t = text.replace(/(\d),(?=\d{2,3}\b)/g, '$1');
  if (/(failed|declined|unsuccessful|pending|processing)/i.test(t)) return { error: 'This screenshot shows a payment that failed or is still pending.' };
  if (!/(success|completed|paid to|paid successfully|payment to|money sent|transaction id|utr)/i.test(t))
    return { error: 'This does not look like a payment receipt. Upload the "Payment successful" screen.' };
  const [rupees, paise] = Number(amount).toFixed(2).split('.');
  // the ₹ sign is often misread as one extra character in front of the number
  const re = new RegExp(`(^|[^\\d.])[₹%¥FZR?]?\\s?${rupees}${paise === '00' ? '(\\.00)?' : `\\.${paise}`}(?![\\d.]*\\d)`, 'm');
  // Text reading has no ₹ sign and often turns it into a digit (₹249 -> 3249). Allow that only where the
  // amount ends a line, as it does on receipts. The shop owner still confirms the money either way.
  const misread = new RegExp(`(^|\\s)[2378]${rupees}${paise === '00' ? '(\\.00)?' : `\\.${paise}`}\\s*$`, 'm');
  if (!re.test(t) && !misread.test(t)) return { error: `The amount ₹${Number(amount)} is not on this screenshot. Upload the receipt of this payment.` };
  const dates = datesIn(t);
  if (!dates.length) return { error: 'The payment date cannot be read. Upload the full receipt screen.' };
  const from = new Date(orderedAt); from.setHours(0, 0, 0, 0);
  if (!dates.some((d) => d >= from && d - Date.now() < 86400000)) return { error: 'This is an old payment: its date is before this order.' };
  return { utr: utrIn(t) };
}
