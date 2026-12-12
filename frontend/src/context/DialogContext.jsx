import { createContext, useCallback, useContext, useEffect, useState } from 'react';

// Stylish replacement for window.confirm / window.prompt
const Ctx = createContext(null);
export const useDialog = () => useContext(Ctx);

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const [value, setValue] = useState('');
  const show = useCallback((options) => new Promise((resolve) => { setValue(''); setDialog({ ...options, resolve }); }), []);
  const close = (result) => { dialog.resolve(result); setDialog(null); };
  const confirm = useCallback((o) => show({ ...o, type: 'confirm' }), [show]);
  const prompt = useCallback((o) => show({ ...o, type: 'prompt' }), [show]);

  useEffect(() => {
    if (!dialog) return;
    const esc = (e) => e.key === 'Escape' && close(dialog.type === 'prompt' ? null : false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  });

  const danger = dialog?.danger;
  return (
    <Ctx.Provider value={{ confirm, prompt }}>
      {children}
      {dialog && (
        <div className="fixed inset-0 z-[4000] flex items-center justify-center bg-ink-900/50 p-4 backdrop-blur-sm">
          <form role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" className="pop w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-lift"
            onSubmit={(e) => { e.preventDefault(); close(dialog.type === 'prompt' ? value : true); }}>
            <div className={`h-1.5 ${danger ? 'bg-red-500' : 'bg-gradient-to-r from-brand-500 to-orange-400'}`} />
            <div className="p-6 text-center">
              <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-2xl ${danger ? 'bg-red-50' : 'bg-brand-50'}`} aria-hidden="true">{dialog.icon || (danger ? '⚠️' : '❓')}</span>
              <h2 id="dlg-t" className="mt-3 text-lg font-extrabold">{dialog.title}</h2>
              {dialog.message && <p className="mt-1 text-sm text-ink-500">{dialog.message}</p>}
              {dialog.type === 'prompt' && <textarea autoFocus required minLength={3} rows={3} className="input mt-4 text-left" placeholder={dialog.placeholder} aria-label={dialog.title} value={value} onChange={(e) => setValue(e.target.value)} />}
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button type="button" className="btn-outline" onClick={() => close(dialog.type === 'prompt' ? null : false)}>No, go back</button>
                <button autoFocus={dialog.type !== 'prompt'} className={`btn ${danger ? 'bg-red-600 hover:bg-red-700' : ''}`}>{dialog.confirmText || 'Yes'}</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </Ctx.Provider>
  );
}
