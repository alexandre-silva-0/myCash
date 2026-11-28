import { CryptoDigestAlgorithm, digest } from 'expo-crypto';

/** Namespace fixo do MyCash para UUIDs determinísticos (v5). */
const NAMESPACE = '6f1c2a4e-8d3b-4c5a-9e7f-2b1d0c9a8e76';

function uuidToBytes(uuid: string): Uint8Array {
  const hex = uuid.replace(/-/g, '');
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToUuid(b: Uint8Array): string {
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * UUID v5 (RFC 9562): o mesmo nome gera sempre o mesmo id, em qualquer aparelho.
 * Usado nos lançamentos de gastos fixos: id = f(regra, mês), então dois aparelhos
 * que geram o mesmo mês produzem o mesmo registro (sem duplicar).
 */
export async function uuidV5(name: string): Promise<string> {
  const ns = uuidToBytes(NAMESPACE);
  const nameBytes = new TextEncoder().encode(name);
  const data = new Uint8Array(ns.length + nameBytes.length);
  data.set(ns);
  data.set(nameBytes, ns.length);
  const hash = new Uint8Array(await digest(CryptoDigestAlgorithm.SHA1, data));
  const b = hash.slice(0, 16);
  b[6] = (b[6]! & 0x0f) | 0x50; // versão 5
  b[8] = (b[8]! & 0x3f) | 0x80; // variante RFC
  return bytesToUuid(b);
}

export const recurringOccurrenceId = (ruleId: string, month: string) => uuidV5(`recurring:${ruleId}:${month}`);
