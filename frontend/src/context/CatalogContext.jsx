import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';

const Ctx = createContext(null);
export const useCatalog = () => useContext(Ctx);

export function CatalogProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const language = user?.language || 'en';
  useEffect(() => { if (user && !items.length) api('/catalog').then((d) => setItems(d.items)).catch(() => {}); }, [user, items.length]);

  const byId = new Map(items.map((i) => [i.id, i]));
  // names to show under the English name: own language, plus Hindi
  const localNames = (catalogId) => {
    const names = byId.get(catalogId)?.names;
    if (!names) return [];
    return [...new Set([names[language], names.hi].filter(Boolean))];
  };
  const searchText = (p) => [p.name, ...Object.values(byId.get(p.catalogId || p.id)?.names || {})].join(' ').toLowerCase();

  return <Ctx.Provider value={{ items, language, localNames, searchText }}>{children}</Ctx.Provider>;
}
