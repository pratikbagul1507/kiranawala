// bcrypt work factor. 10 is still strong, and about 4x faster than 12 on Vercel's small CPUs.
export const HASH_COST = 10;
export const needsRehash = (hash) => /^\$2[aby]\$(\d\d)\$/.test(hash) && Number(hash.slice(4, 6)) > HASH_COST;
