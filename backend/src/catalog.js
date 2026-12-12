import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const CATALOG_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'catalog');
export const catalog = JSON.parse(fs.readFileSync(path.join(CATALOG_DIR, 'items.json'), 'utf8'));
export const catalogById = new Map(catalog.map((c) => [c.id, c]));
export const LANGUAGES = ['en', 'hi', 'mr', 'gu', 'ta', 'te', 'kn', 'bn', 'pa', 'ml', 'or', 'as'];
