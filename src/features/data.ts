import type { Result, Writes } from './contracts';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
export async function read<T>(query: PromiseLike<{ error: unknown; data: unknown }>): Promise<T> {
  const r = await query;
  if (r.error) throw Error('request');
  return r.data as T;
}
export const rpc = <K extends keyof Writes>(name: K, args: Writes[K]) =>
  read<Result<K>>(supabase.rpc(name, args));
export function useRows<T>(key: string, load: () => Promise<T[]>, enabled = true) {
  const [version, set] = useState(0),
    [state, save] = useState<{ key: string; rows: T[]; error?: boolean }>();
  const id = JSON.stringify([key, enabled, version]);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    load().then((rows) => {
      if (active) save({ key: id, rows });
    }).catch(() => {
      if (active) save({ key: id, rows: [], error: true });
    });
    return () => {
      active = false;
    };
    // All query inputs must be included in key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return {
    rows: state?.key === id ? state.rows : [],
    error: state?.key === id && state.error,
    loading: enabled && state?.key !== id,
    reload: () => set((v) => v + 1),
  };
}
