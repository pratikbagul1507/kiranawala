import Shop from './models/Shop.js';

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export async function uniqueSlug(name) {
  const base = slugify(name) || 'shop';
  let slug = base, n = 1;
  while (await Shop.exists({ slug })) slug = `${base}-${++n}`;
  return slug;
}
