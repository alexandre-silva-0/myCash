import { useCallback, useEffect, useRef, useState } from 'react';

import { onDataChanged } from './events';
import type { TableName } from './schema';

/**
 * Executa uma consulta ao banco local e repete sempre que uma das tabelas muda
 * (edição local ou dados vindos da sincronização).
 */
export function useLiveQuery<T>(query: () => Promise<T>, deps: unknown[], tables: TableName[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const queryRef = useRef(query);
  const seq = useRef(0);

  // Sempre usa a versão mais recente da consulta (declarado antes do efeito que consulta).
  useEffect(() => {
    queryRef.current = query;
  });

  const reload = useCallback(() => {
    const id = ++seq.current;
    queryRef
      .current()
      .then((result) => {
        if (id === seq.current) setData(result);
      })
      .catch((err) => console.warn('consulta local falhou', err));
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reload, deps);

  const tablesKey = tables.join(',');
  useEffect(() => {
    const watched = new Set(tablesKey.split(','));
    return onDataChanged((changed) => {
      if (changed.some((t) => watched.has(t))) reload();
    });
  }, [tablesKey, reload]);

  return { data, reload };
}
