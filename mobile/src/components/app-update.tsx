import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, ProgressBar, Text } from 'react-native-paper';

import { useI18n, type Dict } from '@/i18n';
import type { Formatters } from '@/i18n/format';
import { useAppTheme } from '@/theme/use-app-theme';
import { apkUrl, dismissUpdate, installUpdate, type AvailableUpdate } from '@/utils/app-update';
import { toIsoDate } from '@/utils/dates';

/** "03/12/2026, 15:40": duas versões podem sair no mesmo dia. */
export function buildLabel(iso: string, f: Formatters): string {
  const d = new Date(iso);
  return `${f.date(toIsoDate(d))}, ${f.time(d)}`;
}

function sizeLabel(update: AvailableUpdate, s: Dict): string {
  return update.sizeBytes ? s.update.size(Math.round(update.sizeBytes / 1024 / 1024)) : '';
}

/** Aviso no topo do Início quando há versão nova do app Android. */
export function AppUpdateBanner({ update, onUpdate }: { update: AvailableUpdate; onUpdate: () => void }) {
  const theme = useAppTheme();
  const { s } = useI18n();
  const color = { color: theme.colors.onPrimaryContainer };
  return (
    <View style={[styles.banner, { backgroundColor: theme.colors.primaryContainer }]}>
      <MaterialCommunityIcons name="cellphone-arrow-down" size={26} color={theme.colors.onPrimaryContainer} />
      <View style={styles.flex}>
        <Text variant="titleSmall" style={[styles.bold, color]}>
          {s.update.bannerTitle}
        </Text>
        <Text variant="bodySmall" style={color}>
          {s.update.bannerText}
        </Text>
      </View>
      <Button mode="contained" compact onPress={onUpdate}>
        {s.update.install}
      </Button>
      <IconButton
        icon="close"
        size={18}
        iconColor={theme.colors.onPrimaryContainer}
        onPress={() => dismissUpdate(update)}
        accessibilityLabel={s.update.dismiss}
        style={styles.close}
      />
    </View>
  );
}

type Phase = { name: 'ask' } | { name: 'downloading'; progress: number | null } | { name: 'opened' } | { name: 'error' };

/** Confirma, baixa o APK (com progresso) e abre o instalador do Android. */
export function AppUpdateDialog({
  update,
  visible,
  onDismiss,
}: {
  update: AvailableUpdate;
  visible: boolean;
  onDismiss: () => void;
}) {
  const theme = useAppTheme();
  const { s, f } = useI18n();
  const [phase, setPhase] = useState<Phase>({ name: 'ask' });
  const abort = useRef<AbortController | null>(null);
  const busy = phase.name === 'downloading';
  const muted = { color: theme.colors.onSurfaceVariant };

  function close() {
    abort.current?.abort();
    abort.current = null;
    setPhase({ name: 'ask' });
    onDismiss();
  }

  async function start() {
    const controller = new AbortController();
    abort.current = controller;
    setPhase({ name: 'downloading', progress: 0 });
    try {
      await installUpdate(update, (p) => {
        if (!controller.signal.aborted) setPhase({ name: 'downloading', progress: p });
      }, controller.signal);
      if (!controller.signal.aborted) setPhase({ name: 'opened' });
    } catch {
      if (!controller.signal.aborted) setPhase({ name: 'error' });
    }
  }

  const pct = phase.name === 'downloading' && phase.progress !== null ? Math.round(phase.progress * 100) : null;

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={busy ? undefined : close} style={styles.dialog}>
        <Dialog.Icon icon={phase.name === 'error' ? 'alert-circle-outline' : 'cellphone-arrow-down'} />
        <Dialog.Title style={styles.center}>{s.update.dialogTitle}</Dialog.Title>
        <Dialog.Content style={styles.gap}>
          {phase.name === 'ask' && (
            <>
              <Text variant="bodyMedium">{s.update.dialogText(buildLabel(update.builtAt, f), sizeLabel(update, s))}</Text>
              <Text variant="bodySmall" style={muted}>
                {s.update.permissionHint}
              </Text>
            </>
          )}
          {phase.name === 'downloading' && (
            <>
              <Text variant="bodyMedium">{s.update.downloading(pct)}</Text>
              <ProgressBar progress={phase.progress ?? 0} indeterminate={phase.progress === null} />
            </>
          )}
          {phase.name === 'opened' && (
            <Text variant="bodyMedium">{s.update.opened}</Text>
          )}
          {phase.name === 'error' && <Text variant="bodyMedium">{s.update.failed}</Text>}
        </Dialog.Content>
        <Dialog.Actions>
          {phase.name === 'ask' && (
            <>
              <Button onPress={close}>{s.update.later}</Button>
              <Button mode="contained" onPress={() => void start()}>
                {s.update.install}
              </Button>
            </>
          )}
          {phase.name === 'downloading' && <Button onPress={close}>{s.common.cancel}</Button>}
          {phase.name === 'opened' && (
            <>
              <Button onPress={close}>{s.common.close}</Button>
              <Button onPress={() => void start()}>{s.update.openAgain}</Button>
            </>
          )}
          {phase.name === 'error' && (
            <>
              <Button onPress={() => void Linking.openURL(apkUrl())}>{s.update.browser}</Button>
              <Button mode="contained" onPress={() => void start()}>
                {s.update.retry}
              </Button>
            </>
          )}
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  center: { textAlign: 'center' },
  gap: { gap: 12 },
  dialog: { maxWidth: 520, width: '92%', alignSelf: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, paddingVertical: 10, paddingLeft: 14 },
  close: { margin: 0, marginRight: 4 },
});
