import { lazy } from 'react';

// Like React.lazy, but if a page file is missing (the site was re-deployed while this tab was open)
// reload once to fetch the new version instead of showing a blank screen.
export const lazyPage = (load) => lazy(() => load()
  .then((m) => { sessionStorage.removeItem('reloaded'); return m; })
  .catch((e) => {
    if (sessionStorage.getItem('reloaded')) throw e;
    sessionStorage.setItem('reloaded', '1');
    window.location.reload();
    return new Promise(() => {});
  }));
