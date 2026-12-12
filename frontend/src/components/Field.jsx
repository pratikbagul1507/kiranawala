import { useId } from 'react';

export default function Field({ label, error, children, hint, optional }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">{label} {optional ? <span className="text-xs font-normal text-gray-500">(optional)</span> : <span className="text-red-500" aria-hidden="true">*</span>}</label>
      {children(id, error)}
      {hint && !error && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}
export const cls = (error) => `input ${error ? 'input-error' : ''}`;
