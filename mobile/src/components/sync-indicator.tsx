import { Badge, IconButton, useTheme } from 'react-native-paper';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';
import { syncNow, useSyncState } from '@/sync/sync-manager';

/** Ícone no cabeçalho com o estado da sincronização. Tocar sincroniza agora. */
export function SyncIndicator() {
  const theme = useTheme();
  const { s } = useI18n();
  const { status, pending } = useSyncState();

  const icon =
    status === 'syncing'
      ? 'cloud-sync-outline'
      : status === 'offline'
        ? 'cloud-off-outline'
        : status === 'error'
          ? 'cloud-alert-outline'
          : pending > 0
            ? 'cloud-upload-outline'
            : 'cloud-check-outline';

  const color = status === 'error' ? theme.colors.error : theme.colors.onSurfaceVariant;
  const label =
    status === 'syncing'
      ? s.sync.syncing
      : status === 'offline'
        ? s.sync.offline
        : status === 'error'
          ? s.sync.error
          : pending > 0
            ? s.sync.pending(pending)
            : s.sync.synced;

  return (
    <View>
      <IconButton
        icon={icon}
        iconColor={color}
        onPress={() => void syncNow()}
        disabled={status === 'syncing'}
        accessibilityLabel={s.sync.tapToSync(label)}
      />
      {pending > 0 && status !== 'syncing' && (
        <Badge size={16} style={styles.badge}>
          {pending > 99 ? '99+' : pending}
        </Badge>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', top: 6, right: 6 },
});
