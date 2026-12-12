// Local development: `npm run dev`. On Vercel the app is started from api/index.js instead.
import app, { connect } from './app.js';
import { checkReminders } from './subscription.js';

await connect();
const remind = () => checkReminders().catch((e) => console.error('Reminder check failed:', e.message));
remind();
setInterval(remind, 60 * 60 * 1000);
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API on http://localhost:${port}`));
