import { useEffect, useState } from 'react';
import { MIN, MAX, STEP, formatAmount } from '../lib/measure.js';

// − [ grams / ml ] +  for loose goods
export default function AmountPicker({ type, value, onChange, label }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const set = (n) => onChange(Math.min(MAX, Math.max(MIN[type], Math.round(n))));
  const commit = () => { const n = Number(text); if (n > 0) set(n); setText(String(n >= MIN[type] ? Math.min(MAX, Math.round(n)) : MIN[type])); };
  return (
    <div>
      <div className="flex items-center gap-1">
        <button type="button" className="h-8 w-8 rounded-lg border border-ink-300 text-lg" aria-label={`Less ${label}`} onClick={() => set(value - STEP[type])}>−</button>
        <input type="number" inputMode="numeric" min={MIN[type]} step="1" value={text} onChange={(e) => setText(e.target.value)} onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()} aria-label={`${label} in ${type === 'g' ? 'grams' : 'millilitres'}`} className="h-8 w-20 rounded-lg border border-ink-300 text-center text-sm" />
        <span className="text-xs text-ink-500">{type}</span>
        <button type="button" className="h-8 w-8 rounded-lg border border-ink-300 text-lg" aria-label={`More ${label}`} onClick={() => set(value + STEP[type])}>+</button>
      </div>
      <p className="mt-0.5 text-[11px] text-ink-500">= {formatAmount(value, type)} · minimum {formatAmount(MIN[type], type)}</p>
    </div>
  );
}
