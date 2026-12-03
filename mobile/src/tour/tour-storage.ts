import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Marca que o tour de boas-vindas ainda não foi visto. Gravada só ao criar a conta,
 * então o tour aparece no primeiro acesso e não em logins seguintes ou em outro aparelho.
 * Some ao concluir ou pular o tour, e ao sair da conta.
 */
const KEY = 'mycash.tour-pending';

export async function isTourPending(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(KEY) === '1';
    return (await SecureStore.getItemAsync(KEY)) === '1';
  } catch {
    return false;
  }
}

export async function setTourPending(pending: boolean): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (pending) globalThis.localStorage?.setItem(KEY, '1');
      else globalThis.localStorage?.removeItem(KEY);
      return;
    }
    if (pending) await SecureStore.setItemAsync(KEY, '1');
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    // sem armazenamento: o tour só não é lembrado
  }
}
