import { useEffect, useRef, useState } from 'react';
import { compressImage } from '../lib/compress.js';

// Pick an image from the gallery/files OR take a photo with the device camera.
export default function ImagePicker({ file, onChange, existing, error }) {
  const gallery = useRef(null);
  const camera = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handle = async (e) => {
    const f = e.target.files[0] || null;
    e.target.value = '';
    onChange(f ? await compressImage(f) : null);
  };
  const shown = preview || existing;

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-outline" onClick={() => camera.current.click()}>📷 Take photo</button>
        <button type="button" className="btn-outline" onClick={() => gallery.current.click()}>🖼️ Choose from gallery</button>
        {file && <button type="button" className="btn-outline text-red-600" onClick={() => onChange(null)}>Remove</button>}
      </div>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={handle} aria-label="Take a photo with camera" />
      <input ref={gallery} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handle} aria-label="Choose image from files" />
      {shown && <img src={shown} alt="Selected image preview" className={`mt-2 h-32 rounded-lg border object-cover ${error ? 'border-red-500' : ''}`} />}
    </div>
  );
}
