import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Seo from '../components/Seo.jsx';
import Field, { cls } from '../components/Field.jsx';
import ImagePicker from '../components/ImagePicker.jsx';
import { parseUnit } from '../lib/measure.js';
import { api, img, CATEGORIES } from '../lib/api.js';

export default function ProductForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', category: '', unit: '', price: '' });
  const [file, setFile] = useState(null);
  const [existing, setExisting] = useState(null);
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [added, setAdded] = useState(0);
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [loose, setLoose] = useState(true);

  useEffect(() => { if (id) api('/products').then(({ products }) => { const p = products.find((x) => x._id === id); if (p) { setF({ name: p.name, category: p.category, unit: p.unit, price: String(p.price) }); setExisting(p.image); setLoose(p.loose !== false); } }); }, [id]);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: undefined }); };

  const submit = async (e, another = false) => {
    e.preventDefault(); setMsg('');
    const er = {};
    if (!f.name.trim()) er.name = 'Product name is required';
    if (!f.category) er.category = 'Select a category';
    if (!f.unit.trim()) er.unit = 'Quantity / unit is required (e.g. 500 g)';
    if (!f.price || +f.price <= 0) er.price = 'Enter a valid price greater than 0';
    if (!id && !file) er.image = 'Product image is required';
    setErrors(er); if (Object.keys(er).length) return;
    const fd = new FormData(); Object.entries(f).forEach(([k, v]) => fd.append(k, v)); if (file) fd.append('image', file);
    fd.append('loose', loose);
    setBusy(true);
    try {
      await api(id ? `/products/${id}` : '/products', { method: id ? 'PUT' : 'POST', form: fd });
      if (another) { setF({ name: '', category: f.category, unit: '', price: '' }); setFile(null); setFormKey((k) => k + 1); setAdded((n) => n + 1); }
      else nav('/owner/products');
    } catch (err) { setErrors(err.errors || {}); setMsg(err.message); }
    setBusy(false);
  };

  return (
    <section className="mx-auto max-w-xl px-4 py-8" aria-labelledby="pf-t">
      <Seo title={id ? 'Edit product' : 'Add product'} noindex />
      <h1 id="pf-t" className="text-2xl font-bold">{id ? 'Edit product' : 'Add your products'}</h1>
      {!id && <p className="mt-1 text-sm text-ink-500">Add product details, price and image. {added > 0 && <strong className="text-green-600">{added} added!</strong>}</p>}
      <form key={formKey} onSubmit={submit} noValidate className="card mt-4 space-y-4 p-6">
        {msg && <p role="alert" className="alert alert-error">{msg}</p>}
        <Field label="Product name" error={errors.name}>{(i, er) => <input id={i} className={cls(er)} value={f.name} onChange={set('name')} />}</Field>
        <Field label="Category" error={errors.category}>{(i, er) => <select id={i} className={cls(er)} value={f.category} onChange={set('category')}><option value="">Select…</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>}</Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Quantity / unit" error={errors.unit}>{(i, er) => <input id={i} className={cls(er)} placeholder="e.g. 1 kg" value={f.unit} onChange={set('unit')} />}</Field>
          <Field label="Price (₹)" error={errors.price}>{(i, er) => <input id={i} type="number" min="1" step="0.5" className={cls(er)} value={f.price} onChange={set('price')} />}</Field>
        </div>
        {parseUnit(f.unit) && (
          <label className="flex items-start gap-3 rounded-xl border border-ink-100 p-3 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-500" checked={loose} onChange={(e) => setLoose(e.target.checked)} />
            <span><strong>Sold loose</strong><span className="block text-xs text-ink-500">Customer chooses {parseUnit(f.unit).type === 'g' ? 'grams (from 50 g)' : 'litres / ml (from 250 ml)'} and the price is calculated from your price for {f.unit}. Untick for sealed packets.</span></span>
          </label>
        )}
        <Field label="Product image" error={errors.image}>
          {() => <ImagePicker file={file} existing={existing && img(existing)} error={errors.image} onChange={(f) => { setFile(f); setErrors({ ...errors, image: undefined }); }} />}
        </Field>
        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={busy}>{id ? 'Save changes' : 'Submit & finish'}</button>
          {!id && <button type="button" className="btn-outline" disabled={busy} onClick={(e) => submit(e, true)}>Submit & add another</button>}
          <Link to="/owner/products" className="btn-outline">Cancel</Link>
        </div>
      </form>
    </section>
  );
}
