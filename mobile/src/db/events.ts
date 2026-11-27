import type { TableName } from './schema';

/** Avisa telas e sincronização quando dados locais mudam (por edição do usuário ou por pull). */
type Listener = (tables: TableName[], source: 'local' | 'sync') => void;

const listeners = new Set<Listener>();

export function onDataChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitDataChanged(tables: TableName[], source: 'local' | 'sync'): void {
  if (tables.length === 0) return;
  for (const l of listeners) l(tables, source);
}
