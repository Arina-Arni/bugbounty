// Tiny hash router: #/ (home), #/review, #/review/:id, #/detective, #/simulator, #/compare, #/history, #/rules.
// Hash routing needs no server config, so the app works on any static host.
import { useEffect, useState } from 'react';

function parse(hash) {
  const parts = hash.replace(/^#/, '').split('/').filter(Boolean);
  if (parts[0] === 'review') return { page: 'review', id: parts[1] || null };
  if (['detective', 'simulator', 'compare', 'history', 'rules'].includes(parts[0])) return { page: parts[0] };
  return { page: 'home' };
}

export function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash || '#/');
  useEffect(() => {
    const onChange = () => setHash(window.location.hash || '#/');
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return parse(hash);
}

export function go(path) {
  window.location.hash = path;
}

/** Change the URL without adding a history entry. */
export function replace(path) {
  window.history.replaceState(null, '', `#${path}`);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
