import { Link } from 'react-router-dom';
import Seo from '../components/Seo.jsx';

export default function NotFound() {
  return (
    <section className="mx-auto max-w-lg px-4 py-24 text-center">
      <Seo title="Page not found" noindex />
      <p className="text-7xl font-extrabold text-brand-500">404</p>
      <h1 className="mt-3 text-2xl font-bold">This aisle doesn’t exist</h1>
      <p className="mt-2 text-ink-500">The page you’re looking for has moved or never existed.</p>
      <Link to="/" className="btn mt-6">Back to home</Link>
    </section>
  );
}
