import { router } from 'expo-router';

/** Fecha o formulário. Sem tela anterior (ex.: aberto direto pela URL na versão web), vai para o início. */
export function closeScreen(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
