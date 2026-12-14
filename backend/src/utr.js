// A UPI transaction number (UTR / RRN) has 12 digits and normally starts with the last digit of the
// year followed by the day of the year, e.g. 6348... = 14 December 2026. Used only to warn the owner.
export function looksRecent(utr, since) {
  const day = 24 * 60 * 60 * 1000;
  for (let t = new Date(since).getTime(); t <= Date.now() + day; t += day) {
    const d = new Date(t + 5.5 * 60 * 60 * 1000); // India time
    const n = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / day) + 1;
    if (utr.startsWith(`${d.getUTCFullYear() % 10}${String(n).padStart(3, '0')}`)) return true;
  }
  return false;
}
