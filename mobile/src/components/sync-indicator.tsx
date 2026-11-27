import { Badge, IconButton, useTheme } from 'react-native-paper';
import { StyleSheet, View } from 'react-native';

import { syncNow, useSyncState } from '@/sync/sync-manager';

/** Ícone no cabeçalho com o estado da sincronização. Tocar sincroniza agora. */
export function SyncIndicator() {
  const theme = useTheme();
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
      ? 'Sincronizando'
      : status === 'offline'
        ? 'Sem conexão'
        : status === 'error'
          ? 'Erro na sincronização'
          : pending > 0
            ? `${pending} alterações pendentes`
            : 'Sincronizado';

  return (
    <View>
      <IconButton
        icon={icon}
        iconColor={color}
        onPress={() => void syncNow()}
        disabled={status === 'syncing'}
        accessibilityLabel={`${label}. Toque para sincronizar`}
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
