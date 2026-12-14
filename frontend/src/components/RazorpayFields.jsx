import PasswordInput from './PasswordInput.jsx';

// The shop's own Razorpay keys. value = { rzpKeyId, rzpSecret }
export default function RazorpayFields({ value, onChange, errors = {} }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <fieldset className="space-y-3 rounded-xl border border-ink-100 p-4">
      <legend className="px-1 text-sm font-semibold">Card / UPI payment with auto-confirmation <span className="font-normal text-ink-500">(optional)</span></legend>
      <p className="rounded-lg bg-ink-50 p-3 text-xs text-ink-700">Customers can then pay by UPI, debit or credit card, and the order is marked paid automatically. The money goes to <strong>your own</strong> Razorpay account. You can leave this empty and add it later.</p>
      <details className="text-xs text-ink-700">
        <summary className="cursor-pointer font-semibold text-brand-600">How do I get these keys?</summary>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          <li>Create an account on <a className="text-brand-600 underline" href="https://razorpay.com" target="_blank" rel="noopener noreferrer">razorpay.com</a>.</li>
          <li>In the dashboard open Account &amp; Settings → API Keys and press Generate Key.</li>
          <li>Copy the Key ID and Key Secret here. (Test Mode keys are for trying out; for real money finish KYC and use Live keys.)</li>
        </ol>
      </details>
      <label className="block text-sm font-medium">Key ID
        <input className={`input mt-1 ${errors.rzpKeyId ? 'input-error' : ''}`} value={value.rzpKeyId} onChange={set('rzpKeyId')} placeholder="rzp_live_..." autoComplete="off" />
        {errors.rzpKeyId && <span className="err" role="alert">{errors.rzpKeyId}</span>}
      </label>
      <label className="block text-sm font-medium">Key Secret
        <PasswordInput className={`input mt-1 ${errors.rzpSecret ? 'input-error' : ''}`} value={value.rzpSecret} onChange={set('rzpSecret')} autoComplete="new-password" />
        {errors.rzpSecret && <span className="err" role="alert">{errors.rzpSecret}</span>}
      </label>
    </fieldset>
  );
}
