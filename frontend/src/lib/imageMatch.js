// Finds look-alike product pictures right in the browser: compares colours and light/dark layout.
const cache = new Map();

function features(source) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(source, 0, 0, 32, 32);
  const px = g.getImageData(0, 0, 32, 32).data;
  const colour = new Array(64).fill(0);
  const shape = new Array(64).fill(0);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const i = (y * 32 + x) * 4;
    const [r, gr, b] = [px[i], px[i + 1], px[i + 2]];
    colour[(r >> 6) * 16 + (gr >> 6) * 4 + (b >> 6)] += 1 / 1024;
    shape[(y >> 2) * 8 + (x >> 2)] += (r * 0.3 + gr * 0.59 + b * 0.11) / (255 * 16);
  }
  return { colour, shape };
}

const load = (src) => new Promise((resolve, reject) => {
  const i = new Image();
  i.crossOrigin = 'anonymous'; // needed when images come from the backend's own domain
  i.onload = () => resolve(i);
  i.onerror = reject;
  i.src = src;
});

async function featuresOf(src) {
  if (!cache.has(src)) cache.set(src, load(src).then(features).catch(() => null));
  return cache.get(src);
}

const diff = (a, b) =>
  a.colour.reduce((s, v, i) => s + Math.abs(v - b.colour[i]), 0) / 2 * 0.65 +
  a.shape.reduce((s, v, i) => s + Math.abs(v - b.shape[i]), 0) / 64 * 0.35;

// returns [{ key, score }] best first
export async function matchImage(file, candidates) {
  const url = URL.createObjectURL(file);
  try {
    const target = features(await load(url));
    const scored = await Promise.all(candidates.map(async ({ key, src }) => {
      const f = await featuresOf(src);
      return f ? { key, score: diff(target, f) } : null;
    }));
    return scored.filter(Boolean).sort((a, b) => a.score - b.score);
  } finally {
    URL.revokeObjectURL(url);
  }
}
