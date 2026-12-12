import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import AuthShell from '../components/AuthShell.jsx';
import Field, { cls } from '../components/Field.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { Spinner, useSlow } from '../components/Busy.jsx';
import { homeFor } from '../components/ProtectedRoute.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false); // blocks a second tap before the button has re-drawn
  const slow = useSlow(busy);

  // while logging in, let submit() choose where to go
  if (user && !sending.current) return <Navigate to={homeFor(user)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (sending.current) return;
    setMsg('');
    const er = {};
    if (!id.trim()) er.identifier = 'Enter your email or mobile number';
    if (!pw) er.password = 'Enter your password';
    setErrors(er); if (Object.keys(er).length) return;
    sending.current = true; setBusy(true);
    try {
      const u = await login(id, pw);
      if (u.role === 'admin') nav('/admin', { replace: true });
      else if (u.role === 'owner') {
        const setup = ['draft', 'rejected'].includes(u.shop?.approval);
        nav(setup || !u.shop?.hasProducts ? '/owner/catalog' : '/owner', { replace: true });
      } else nav(loc.state?.from?.startsWith('/') && loc.state.from !== '/login' ? loc.state.from : '/shops', { replace: true });
    } catch (err) { setErrors(err.errors || {}); setMsg(err.message); sending.current = false; }
    setBusy(false);
  };

  return (
    <AuthShell title="Welcome back" subtitle="Login with your email or mobile number.">
      <Seo title="Login" description="Login to KiranaWala with your email or mobile number." />
      {loc.state?.registered && <p role="status" className="mt-4 alert alert-success">Registration successful! {loc.state.owner ? 'Login, set your prices and press "Make my shop live". ' : ''}Please login to continue.</p>}
      {loc.state?.from && !loc.state?.registered && <p role="status" className="mt-4 alert alert-warn">Please login to access that page.</p>}
      <form onSubmit={submit} noValidate className="card mt-6 space-y-4 p-6">
        {msg && Object.keys(errors).length === 0 && <p role="alert" className="alert alert-error">{msg}</p>}
        <Field label="Email or mobile number" error={errors.identifier}>
          {(i, er) => <input id={i} className={cls(er)} value={id} onChange={(e) => { setId(e.target.value); setErrors({}); }} autoComplete="username" />}
        </Field>
        <Field label="Password" error={errors.password}>
          {(i, er) => <PasswordInput id={i} className={cls(er)} value={pw} onChange={(e) => { setPw(e.target.value); setErrors({}); }} autoComplete="current-password" />}
        </Field>
        <button className="btn w-full py-3" disabled={busy}>{busy ? <><Spinner /> Logging in…</> : 'Login'}</button>
        {slow && <p role="status" className="text-center text-sm text-ink-500">Slow network or the server is waking up. Please wait, do not tap again.</p>}
        <p className="text-center text-sm text-ink-500">New here? <Link to="/register" className="font-semibold text-brand-600">Create an account</Link></p>
      </form>
    </AuthShell>
  );
}
