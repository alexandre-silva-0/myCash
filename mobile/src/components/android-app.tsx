import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, Text } from 'react-native-paper';

import { useAppTheme } from '@/theme/use-app-theme';
import { downloadApk, isAndroidBrowser, type ApkInfo } from '@/utils/android-app';

import { QrCode } from './qr-code';

const STEPS = [
  'Baixe o arquivo do app.',
  'Abra o arquivo baixado. Se o Android pedir, permita instalar apps vindos do navegador.',
  'Toque em Instalar. Se o Play Protect avisar que o app não é da loja, toque em "Instalar mesmo assim".',
];

/** Instruções para instalar o app Android: botão de download no celular, QR code no computador. */
export function AndroidAppPanel({ info }: { info: ApkInfo }) {
  const theme = useAppTheme();
  const muted = { color: theme.colors.onSurfaceVariant };
  const onAndroid = isAndroidBrowser();
  const details = [
    info.sizeMb ? `${info.sizeMb} MB` : null,
    info.updatedAt ? `atualizado em ${info.updatedAt.toLocaleDateString('pt-BR')}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.gap}>
      {onAndroid ? (
        <Button mode="contained" icon="download" onPress={() => downloadApk(info)} contentStyle={styles.button}>
          Baixar o app
        </Button>
      ) : (
        <View style={styles.qrRow}>
          <QrCode value={info.url} />
          <View style={styles.qrText}>
            <Text variant="titleSmall" style={styles.bold}>
              Aponte a câmera do celular Android
            </Text>
            <Text variant="bodySmall" style={muted}>
              Ou abra este site no navegador do celular e use a opção “App para Android”.
            </Text>
          </View>
        </View>
      )}
      {details ? (
        <Text variant="labelSmall" style={[muted, onAndroid && styles.center]}>
          {details}
        </Text>
      ) : null}
      <View style={styles.steps}>
        {STEPS.map((s, i) => (
          <View key={i} style={styles.step}>
            <View style={[styles.stepNum, { backgroundColor: theme.colors.secondaryContainer }]}>
              <Text variant="labelSmall" style={{ color: theme.colors.onSecondaryContainer }}>
                {i + 1}
              </Text>
            </View>
            <Text variant="bodySmall" style={[styles.flex, muted]}>
              {s}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function AndroidAppDialog({ info, visible, onDismiss }: { info: ApkInfo; visible: boolean; onDismiss: () => void }) {
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Icon icon="android" />
        <Dialog.Title style={styles.center}>App para Android</Dialog.Title>
        <Dialog.Content>
          <AndroidAppPanel info={info} />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Fechar</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

/** Aviso no topo do Início, só no navegador do Android. */
export function AndroidAppBanner({ info, onDismiss }: { info: ApkInfo; onDismiss: () => void }) {
  const theme = useAppTheme();
  return (
    <View style={[styles.banner, { backgroundColor: theme.colors.primaryContainer }]}>
      <MaterialCommunityIcons name="android" size={26} color={theme.colors.onPrimaryContainer} />
      <View style={styles.flex}>
        <Text variant="titleSmall" style={[styles.bold, { color: theme.colors.onPrimaryContainer }]}>
          Instale o app no celular
        </Text>
        <Text variant="bodySmall" style={{ color: theme.colors.onPrimaryContainer }}>
          Abre mais rápido e funciona sem internet.
        </Text>
      </View>
      <Button mode="contained" compact onPress={() => downloadApk(info)}>
        Baixar
      </Button>
      <IconButton
        icon="close"
        size={18}
        iconColor={theme.colors.onPrimaryContainer}
        onPress={onDismiss}
        accessibilityLabel="Dispensar aviso"
        style={styles.close}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12 },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  center: { textAlign: 'center' },
  button: { paddingVertical: 6 },
  qrRow: { flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
  qrText: { flex: 1, minWidth: 160, gap: 4 },
  steps: { gap: 8 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  stepNum: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dialog: { maxWidth: 520, width: '92%', alignSelf: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingVertical: 10, paddingLeft: 14 },
  close: { margin: 0, marginRight: 4 },
});
