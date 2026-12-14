import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell.jsx';
import Seo from '../components/Seo.jsx';
import Field, { cls } from '../components/Field.jsx';
import MapPicker from '../components/MapPicker.jsx';
import ImagePicker from '../components/ImagePicker.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { Spinner, useSlow } from '../components/Busy.jsx';
import { compressImage } from '../lib/compress.js';
import DeliveryFields from '../components/DeliveryFields.jsx';
import RazorpayFields from '../components/RazorpayFields.jsx';
import { readQrUrl } from '../lib/upi.js';
import { api, strongPassword, passwordScore } from '../lib/api.js';
import { LANGUAGES, languageForState } from '../lib/lang.js';

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function RegisterForm({ role }) {
  const owner = role === 'owner';
  const nav = useNavigate();
  const [f, setF] = useState({ firstName: '', lastName: '', mobile: '', email: '', password: '', shopName: '', address: '', area: '', city: '', state: '', pincode: '' });
  const [loc, setLoc] = useState(null);
  const [delivery, setDelivery] = useState({ deliveryMode: 'both', deliveryRadiusKm: '3', perKmRate: '' });
  const [language, setLanguage] = useState('en');
  const languageChosen = useRef(false);
  const autoAddress = useRef(''); // last address filled from the map
  const [qr, setQr] = useState({ qrPhonePe: null, qrGPay: null });
  const [shopImage, setShopImage] = useState(null);
  const [rzp, setRzp] = useState({ rzpKeyId: '', rzpSecret: '' });
  const [upiFound, setUpiFound] = useState({}); // what was read from each QR picture
  const checkQr = async (k, file) => {
    setUpiFound((x) => ({ ...x, [k]: file ? 'reading' : undefined }));
    if (!file) return;
    const url = URL.createObjectURL(file);
    const found = await readQrUrl(url);
    URL.revokeObjectURL(url);
    setUpiFound((x) => ({ ...x, [k]: found }));
  };
  const [errors, setErrors] = useState({});
  const [serverMsg, setServerMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false); // blocks a second tap before the button has re-drawn
  const slow = useSlow(busy);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: undefined }); };

  const validate = () => {
    const e = {}; const need = (k, l) => { if (!f[k].trim()) e[k] = `${l} is required`; };
    need('firstName', 'First name'); need('lastName', 'Last name'); need('mobile', 'Mobile number'); need('email', 'Email'); need('password', 'Password');
    need('address', owner ? 'Shop address' : 'Home address');
    if (owner) { need('shopName', 'Shop name'); need('city', 'City'); need('state', 'State'); need('pincode', 'Pincode'); if (!qr.qrPhonePe) e.qrPhonePe = 'PhonePe QR image is required'; if (!qr.qrGPay) e.qrGPay = 'Google Pay QR image is required'; }
    if (!e.mobile && !/^[6-9]\d{9}$/.test(f.mobile)) e.mobile = 'Enter a valid 10-digit mobile number';
    if (!e.email && !emailRe.test(f.email)) e.email = 'Enter a valid email address';
    if (!e.password && !strongPassword(f.password)) e.password = 'Use 8+ characters with uppercase, lowercase, number and special character';
    if (!e.pincode && owner && !/^\d{6}$/.test(f.pincode)) e.pincode = 'Enter a valid 6-digit pincode';
    if (owner && delivery.deliveryMode !== 'pickup') {
      const km = Number(delivery.deliveryRadiusKm);
      if (delivery.deliveryRadiusKm === '' || !(km >= 1 && km <= 100)) e.deliveryRadiusKm = 'Enter how far you deliver (1 to 100 km)';
      const r = Number(delivery.perKmRate);
      if (delivery.perKmRate === '' || !(r >= 0 && r <= 1000)) e.perKmRate = 'Enter the charge per km (0 to 1000 rupees)';
    }
    if (owner && rzp.rzpKeyId.trim() && !rzp.rzpSecret.trim()) e.rzpSecret = 'Enter the Key Secret also';
    if (owner && rzp.rzpSecret.trim() && !rzp.rzpKeyId.trim()) e.rzpKeyId = 'Enter the Key ID also';
    if (!loc) e.map = 'Please select the location on the map';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (sending.current) return;
    setServerMsg('');
    const e = validate(); setErrors(e);
    if (Object.keys(e).length) return;
    const fd = new FormData();
    fd.append('firstName', f.firstName); fd.append('lastName', f.lastName); fd.append('mobile', f.mobile); fd.append('email', f.email); fd.append('password', f.password);
    fd.append('lat', loc.lat); fd.append('lng', loc.lng); fd.append('language', language);
    if (owner) { ['shopName', 'area', 'city', 'state', 'pincode'].forEach((k) => fd.append(k, f[k])); fd.append('shopAddress', f.address); Object.entries(delivery).forEach(([k, v]) => fd.append(k, v)); Object.entries(rzp).forEach(([k, v]) => fd.append(k, v.trim())); fd.append('qrPhonePe', qr.qrPhonePe); fd.append('qrGPay', qr.qrGPay); if (shopImage) fd.append('shopImage', shopImage); }
    else fd.append('address', f.address);
    sending.current = true; setBusy(true);
    try {
      await api(`/auth/register/${role}`, { method: 'POST', form: fd });
      nav('/login', { state: { registered: true, owner } });
    } catch (err) {
      setErrors({ ...err.errors, map: err.errors?.lat || err.errors?.lng });
      setServerMsg(err.message);
    }
    sending.current = false; setBusy(false);
  };

  const score = passwordScore(f.password);
  const text = (k, label, props = {}) => (
    <Field label={label} error={errors[k]} hint={props.hint}>
      {(id, er) => <input id={id} className={cls(er)} value={f[k]} onChange={set(k)} aria-invalid={!!er} {...props} />}
    </Field>
  );

  return (
    <AuthShell wide title={owner ? "Register your shop" : "Create customer account"} subtitle="All fields marked * are required." points={owner ? ["Reach customers around your shop","List unlimited products","Get paid on your own PhonePe / GPay QR"] : undefined}>
      <Seo title={owner ? 'Register your shop' : 'Customer registration'} description="Create your KiranaWala account." />

      <form onSubmit={submit} noValidate className="card mt-6 space-y-5 p-6">
        {serverMsg && <p role="alert" className="alert alert-error">{serverMsg}</p>}
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="sr-only">Personal details</legend>
          {text('firstName', 'First name', { autoComplete: 'given-name' })}
          {text('lastName', 'Last name', { autoComplete: 'family-name' })}
          {text('mobile', 'Mobile number', { inputMode: 'numeric', maxLength: 10, autoComplete: 'tel', placeholder: '10-digit number' })}
          {text('email', 'Email', { type: 'email', autoComplete: 'email' })}
        </fieldset>

        {owner && <>
          {text('shopName', 'Shop name')}
          <Field label="Shop front photo" optional hint="A photo of your shop from the front helps customers recognise it.">
            {() => <ImagePicker file={shopImage} onChange={setShopImage} />}
          </Field>
        </>}

        <MapPicker
          label={owner ? 'Shop location on map' : 'Home location on map'}
          value={loc} error={errors.map}
          onChange={(p, geo) => {
            setLoc(p); setErrors((x) => ({ ...x, map: undefined }));
            if (!geo) return;
            if (!languageChosen.current) setLanguage(languageForState(geo.state));
            const previous = autoAddress.current;
            autoAddress.current = geo.display;
            // keep what the user typed; refresh only what the map filled in
            setF((x) => ({ ...x, address: !x.address || x.address === previous ? geo.display : x.address, ...(owner && { area: geo.area, city: geo.city, state: geo.state, pincode: geo.pincode }) }));
          }}
        />

        <Field label={owner ? 'Shop address' : 'Home address'} error={errors.address} hint="Auto-filled from the map; edit to add shop/house number.">
          {(id, er) => <textarea id={id} rows={2} className={cls(er)} value={f.address} onChange={set('address')} aria-invalid={!!er} />}
        </Field>

        {owner && (
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="sr-only">Shop area details</legend>
            {text('city', 'City')}
            {text('state', 'State')}
            {text('pincode', 'Pincode', { inputMode: 'numeric', maxLength: 6 })}
          </fieldset>
        )}

        {owner && <DeliveryFields value={delivery} onChange={(x) => { setDelivery(x); setErrors((er) => ({ ...er, deliveryMode: undefined, deliveryRadiusKm: undefined, perKmRate: undefined })); }} errors={errors} location={loc} />}

        {owner && (
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-1 text-sm font-semibold">Payment QR codes (customers will scan these)</legend>
            {[['qrPhonePe', 'PhonePe QR image'], ['qrGPay', 'Google Pay QR image']].map(([k, l]) => (
              <Field key={k} label={l} error={errors[k]}>
                {(id, er) => (
                  <input id={id} type="file" accept="image/png,image/jpeg,image/webp" className={cls(er)} aria-invalid={!!er}
                    onChange={async (e) => { const f = e.target.files[0]; setErrors({ ...errors, [k]: undefined }); const small = f ? await compressImage(f, 1600, 0.9) : null; setQr((x) => ({ ...x, [k]: small })); checkQr(k, small); }} />
                )}
              </Field>
            ))}
          </fieldset>
        )}

        {owner && Object.values(upiFound).some((x) => x !== undefined) && (
          <ul className="space-y-1 rounded-xl bg-ink-50 p-3 text-xs" aria-live="polite">
            {[['qrPhonePe', 'PhonePe'], ['qrGPay', 'Google Pay']].map(([k, l]) => upiFound[k] !== undefined && (
              <li key={k}>{upiFound[k] === 'reading' ? `Reading ${l} QR…`
                : upiFound[k] ? <>✅ {l}: <strong>{upiFound[k].pa}</strong> {upiFound[k].mc && upiFound[k].mc !== '0000' ? '(business QR)' : '(personal QR: customers scan it or copy the ID)'}</>
                : <span className="text-red-600">⚠️ {l}: this picture could not be read as a UPI QR. Upload a clear QR image.</span>}</li>
            ))}
          </ul>
        )}

        {owner && <RazorpayFields value={rzp} onChange={(x) => { setRzp(x); setErrors((er) => ({ ...er, rzpKeyId: undefined, rzpSecret: undefined })); }} errors={errors} />}

        <Field label="Language" optional hint="Picked from your state; change it if you like. Product names show in this language, with English.">
          {(id) => (
            <select id={id} className="input" value={language} onChange={(e) => { languageChosen.current = true; setLanguage(e.target.value); }}>
              {Object.entries(LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          )}
        </Field>

        <Field label="Password" error={errors.password}>
          {(id, er) => (
            <>
              <PasswordInput id={id} autoComplete="new-password" className={cls(er)} value={f.password} onChange={set('password')} aria-invalid={!!er} />
              <div className="mt-2 flex gap-1" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((i) => <span key={i} className={`h-1.5 flex-1 rounded ${i <= score ? (score < 3 ? 'bg-red-500' : score < 5 ? 'bg-yellow-500' : 'bg-green-500') : 'bg-gray-200'}`} />)}
              </div>
              <p className="mt-1 text-xs text-ink-500">At least 8 characters with uppercase, lowercase, a number and a special character.</p>
            </>
          )}
        </Field>

        <button type="submit" className="btn w-full py-3" disabled={busy}>{busy ? <><Spinner /> Registering…</> : 'Register'}</button>
        {slow && <p role="status" className="text-center text-sm text-ink-500">Uploading on a slow network can take a little while. Please keep this page open.</p>}
        <p className="text-center text-sm text-ink-500">{owner ? "Not a shop owner?" : "Own a kirana store?"} <Link to={owner ? "/register/customer" : "/register/owner"} className="font-semibold text-brand-600">Register as {owner ? "customer" : "owner"}</Link> · Already have an account? <Link to="/login" className="font-semibold text-brand-600">Login</Link></p>
      </form>
    </AuthShell>
  );
}
