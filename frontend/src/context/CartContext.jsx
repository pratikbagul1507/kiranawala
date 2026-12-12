import { createContext, useContext, useEffect, useState } from 'react';
import { measureOf, lineTotal, money } from '../lib/measure.js';

const Ctx = createContext(null);
export const useCart = () => useContext(Ctx);
const KEY = 'kirana_cart';
const empty = { shop: null, items: {} };

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => { try { return JSON.parse(localStorage.getItem(KEY)) || empty; } catch { return empty; } });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* ignore */ } }, [cart]);

  // One shop per cart, like food-delivery apps. `amount` is grams/ml for loose goods.
  const add = (shop, p, amount) => setCart((c) => {
    const same = !c.shop || c.shop._id === shop._id;
    const items = same ? c.items : {};
    const m = measureOf(p);
    const line = { _id: p._id, catalogId: p.catalogId, name: p.name, unit: p.unit, price: p.price, image: p.image, category: p.category,
      ...(m ? { measure: m.type, base: m.base, amount, qty: 1 } : { qty: (items[p._id]?.qty || 0) + 1 }) };
    return { shop: { _id: shop._id, name: shop.name, slug: shop.slug }, items: { ...items, [p._id]: line } };
  });

  // value = new amount (loose) or new count (packet); 0 removes the item
  const setQty = (id, value) => setCart((c) => {
    const items = { ...c.items };
    if (value <= 0) delete items[id];
    else if (items[id].measure) items[id] = { ...items[id], amount: value };
    else items[id] = { ...items[id], qty: Math.min(value, 50) };
    return { shop: Object.keys(items).length ? c.shop : null, items };
  });
  const clear = () => setCart(empty);

  const list = Object.values(cart.items);
  const count = list.reduce((s, i) => s + i.qty, 0);
  const total = money(list.reduce((s, i) => s + lineTotal(i), 0));
  return <Ctx.Provider value={{ cart, list, count, total, add, setQty, clear }}>{children}</Ctx.Provider>;
}
