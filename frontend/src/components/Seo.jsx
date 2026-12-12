import { Helmet } from 'react-helmet-async';

export default function Seo({ title, description, noindex = false, jsonLd }) {
  const full = title ? `${title} | KiranaWala` : 'KiranaWala – Order groceries from nearby kirana stores';
  return (
    <Helmet>
      <title>{full}</title>
      {description && <meta name="description" content={description} />}
      <meta property="og:title" content={full} />
      {description && <meta property="og:description" content={description} />}
      {noindex && <meta name="robots" content="noindex, nofollow" />}
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </Helmet>
  );
}
