import { useState } from 'react';
import ImagePicker from './ImagePicker.jsx';
import { matchImage } from '../lib/imageMatch.js';

// candidates: [{ key, src }]. onResult(keys | null)
export default function ImageSearch({ candidates, onResult }) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState('');

  const pick = async (f) => {
    setFile(f);
    if (!f) { setMsg(''); return onResult(null); }
    setMsg('Searching…');
    try {
      const best = (await matchImage(f, candidates)).slice(0, 12);
      onResult(best.map((m) => m.key));
      setMsg(best.length ? 'Showing the 12 closest-looking pictures, best first. A clear, close photo works best.' : 'No pictures to compare with.');
    } catch { setMsg('Could not read this image.'); }
  };
  const close = () => { setOpen(!open); if (open) pick(null); };

  return (
    <div>
      <button type="button" className="btn-outline" aria-expanded={open} onClick={close}>📷 Search by image</button>
      {open && <div className="mt-2 rounded-xl bg-ink-50 p-3"><ImagePicker file={file} onChange={pick} />{msg && <p role="status" className="mt-2 text-xs text-ink-500">{msg}</p>}</div>}
    </div>
  );
}
