// Text messages go through Fast2SMS (India) when FAST2SMS_API_KEY is set in .env.
// Without a key the message is only printed in the backend terminal.
export async function sendSms(mobile, message) {
  const key = process.env.FAST2SMS_API_KEY;
  if (!key) return console.log(`[SMS not configured] to ${mobile}:\n${message}\n`);
  try {
    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: { authorization: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ route: 'q', message, numbers: mobile }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => ({}));
    if (!data.return) console.error('SMS failed:', data.message || res.status);
  } catch (e) {
    console.error('SMS failed:', e.message);
  }
}
