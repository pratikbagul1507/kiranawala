import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import Upload from '../models/Upload.js';

// Only used for images saved before uploads moved to MongoDB (local development)
export const UPLOAD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads');

const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    /^image\/(png|jpe?g|webp)$/.test(file.mimetype) ? cb(null, true) : cb(new Error('Only PNG, JPG or WEBP images are allowed')),
});

// After multer has read the files into memory, save each one in MongoDB and give it a `filename`,
// so routes can keep using req.file.filename / req.files[x][0].filename.
async function persist(req, _res, next) {
  try {
    const files = [req.file, ...Object.values(req.files || {}).flat()].filter(Boolean);
    // save all pictures at the same time
    await Promise.all(files.map(async (f) => {
      f.filename = crypto.randomUUID() + path.extname(f.originalname).toLowerCase();
      await Upload.create({ name: f.filename, type: f.mimetype, data: f.buffer });
      delete f.buffer;
    }));
    next();
  } catch (e) { next(e); }
}

const wrap = (mw) => [mw, persist];
export const upload = {
  fields: (f) => wrap(parser.fields(f)),
  single: (n) => wrap(parser.single(n)),
  none: () => parser.none(),
};
