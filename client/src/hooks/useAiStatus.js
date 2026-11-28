import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

let cache = null;

/** AI mode reported by the server: { mode: 'mock' | 'gemini', model }. Cached per session. */
export function useAiStatus() {
  const [status, setStatus] = useState(cache);
  useEffect(() => {
    if (cache) return;
    api.ai
      .status()
      .then((s) => {
        cache = s;
        setStatus(s);
      })
      .catch(() => {});
  }, []);
  return status;
}
