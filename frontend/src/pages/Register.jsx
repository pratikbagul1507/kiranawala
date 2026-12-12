import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import AuthShell from '../components/AuthShell.jsx';

const Option = ({ to, icon, title, text, cta }) => (
  <Link to={to} className="card group flex items-center gap-5 p-6 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-lift">
    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-3xl" aria-hidden="true">{icon}</span>
    <div className="flex-1"><h2 className="text-lg font-bold">{title}</h2><p className="text-sm text-ink-500">{text}</p></div>
    <span className="text-sm font-semibold text-brand-600 group-hover:translate-x-1 transition">{cta} →</span>
  </Link>
);

export default function Register() {
  return (
    <AuthShell title="Create your account" subtitle="How would you like to use KiranaWala?">
      <Seo title="Register" description="Create a KiranaWala account as a customer or register your kirana shop as an owner." />
      <div className="mt-8 space-y-4">
        <Option to="/register/customer" icon="🛍️" title="I’m a Customer" text="Order groceries from shops near me" cta="Continue" />
        <Option to="/register/owner" icon="🏪" title="I’m a Shop Owner" text="List my shop and sell products" cta="Continue" />
      </div>
      <p className="mt-6 text-sm text-ink-500">Already registered? <Link to="/login" className="font-semibold text-brand-600">Login</Link></p>
    </AuthShell>
  );
}
