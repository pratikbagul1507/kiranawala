import { useState } from 'react';
import AmountPicker from './AmountPicker.jsx';
import LocalName from './LocalName.jsx';
import { img, rupee, CATEGORY_EMOJI } from '../lib/api.js';
import { measureOf, formatAmount, money, CHIPS } from '../lib/measure.js';

export default function ProductCard({ p, inCart, open, onAdd, onSet }) {
  const m = measureOf(p);
  const [picked, setPicked] = useState(m ? Math.min(m.base, 1000) : 0);
  const amount = inCart?.amount || picked;
  const change = (n) => { setPicked(n); if (inCart) onSet(p._id, n); };
  const unavailable = !p.inStock || !open;

  return (
    <article className="card flex h-full flex-col p-4">
      <div className="flex gap-4">
        <figure className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-50 text-3xl">
          {p.image ? <img src={img(p.image)} alt={p.name} loading="lazy" className="h-full w-full object-cover" /> : <span aria-hidden="true">{CATEGORY_EMOJI[p.category] || '🛒'}</span>}
        </figure>
        <div>
          <h3 className="font-semibold leading-tight">{p.name}</h3>
          <LocalName id={p.catalogId} />
          <p className="mt-1 text-xs text-ink-500">{rupee(p.price)} per {p.unit}</p>
          {m && !unavailable && <p className="mt-1 font-bold text-brand-600">{formatAmount(amount, m.type)} = {rupee(money((p.price * amount) / m.base))}</p>}
          {!m && <p className="mt-1 font-bold">{rupee(p.price)}</p>}
        </div>
      </div>

      {unavailable ? <p className="mt-3 text-xs text-ink-500">Unavailable</p> : (
        <div className="mt-auto pt-3">
          {m && (
            <div className="mb-2 flex flex-wrap gap-1">
              {CHIPS[m.type].map((c) => <button key={c} type="button" onClick={() => change(c)} className={`chip border ${amount === c ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-ink-100 text-ink-700'}`}>{formatAmount(c, m.type)}</button>)}
            </div>
          )}
          <div className="flex items-end justify-between gap-2">
            {m && <AmountPicker type={m.type} value={amount} onChange={change} label={p.name} />}
            {!inCart ? <button type="button" className="btn ml-auto px-5 py-1.5" onClick={() => onAdd(p, m ? amount : undefined)}>Add</button>
              : m ? <button type="button" className="btn-outline px-3 py-1.5 text-red-600" onClick={() => onSet(p._id, 0)}>Remove</button>
              : (
                <div className="ml-auto flex items-center gap-2 rounded-lg border border-brand-500 px-1">
                  <button type="button" className="px-2 text-lg text-brand-600" aria-label={`Remove one ${p.name}`} onClick={() => onSet(p._id, inCart.qty - 1)}>−</button>
                  <span className="min-w-4 text-center text-sm font-semibold">{inCart.qty}</span>
                  <button type="button" className="px-2 text-lg text-brand-600" aria-label={`Add one more ${p.name}`} onClick={() => onSet(p._id, inCart.qty + 1)}>+</button>
                </div>
              )}
          </div>
          {m && inCart && <p className="mt-1 text-xs font-semibold text-green-700">✓ In your cart</p>}
        </div>
      )}
    </article>
  );
}
