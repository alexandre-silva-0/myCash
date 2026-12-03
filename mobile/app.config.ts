import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json + a data em que o app foi gerado. Ela vai junto no APK (assets/app.config):
 * o app instalado compara a sua com a do APK publicado no site para saber se há versão
 * nova, e o deploy/update-apk.sh lê o mesmo arquivo de dentro do APK.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  extra: { ...config.extra, builtAt: new Date().toISOString() },
});
