import { useCatalog } from '../context/CatalogContext.jsx';

export default function LocalName({ id }) {
  const { localNames, language } = useCatalog();
  const names = localNames(id);
  return names.length ? <p lang={language} className="text-sm font-medium text-ink-700">{names.join(' · ')}</p> : null;
}
