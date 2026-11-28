import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Avatar, Button, Card, Dialog, HelperText, List, Portal, SegmentedButtons, Text, useTheme } from 'react-native-paper';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { AndroidAppPanel } from '@/components/android-app';
import { syncNow, useSyncState, type SyncState } from '@/sync/sync-manager';
import { useThemePreference, type ThemePreference } from '@/theme/theme-preference';
import { useAndroidApk } from '@/utils/android-app';

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

function describeSync(s: SyncState): string {
  if (s.status === 'syncing') return 'Sincronizando...';
  if (s.status === 'offline') return 'Sem conexão. As alterações serão enviadas quando a internet voltar.';
  if (s.status === 'error') return `Erro: ${s.error ?? 'falha na sincronização'}`;
  if (!s.lastSyncedAt) return 'Ainda não sincronizado';
  const d = new Date(s.lastSyncedAt);
  const sameDay = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? `Sincronizado hoje às ${time}` : `Sincronizado em ${d.toLocaleDateString('pt-BR')} às ${time}`;
}

export default function SettingsScreen() {
  const theme = useTheme();
  const { preference, setPreference } = useThemePreference();
  const { user, signOut, deleteAccount } = useAuth();
  const sync = useSyncState();
  const apk = useAndroidApk();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!user) return null;

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
    } catch (err) {
      setDeleteError(
        err instanceof ApiError && err.isNetwork
          ? 'Sem conexão. Para excluir a conta é preciso estar online.'
          : 'Não foi possível excluir a conta. Tente novamente.',
      );
      setDeleting(false);
    }
  }

  function handleSignOut() {
    // Ao sair, o banco local é apagado: avisa se há alterações que ainda não foram para o servidor.
    if (sync.pending > 0) setConfirmSignOut(true);
    else void signOut();
  }

  const group = [styles.group, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card mode="contained" style={group}>
        <Card.Title
          title={user.name}
          subtitle={user.email}
          left={(props) => <Avatar.Text {...props} label={initials(user.name)} />}
        />
      </Card>

      <List.Section>
        <List.Subheader>Organização</List.Subheader>
        <View style={group}>
          <List.Item
            title="Categorias"
            description="Criar, editar e arquivar categorias"
            left={(props) => <List.Icon {...props} icon="shape-outline" />}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
            onPress={() => router.push('/categories')}
          />
          <List.Item
            title="Fixos do mês"
            description="Gastos fixos e receitas mensais"
            left={(props) => <List.Icon {...props} icon="repeat" />}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
            onPress={() => router.push('/recurring')}
          />
        </View>
      </List.Section>

      <List.Section>
        <List.Subheader>Aparência</List.Subheader>
        <View style={styles.indent}>
          <SegmentedButtons
            value={preference}
            onValueChange={(v) => setPreference(v as ThemePreference)}
            buttons={[
              { value: 'system', label: 'Sistema', icon: 'theme-light-dark' },
              { value: 'light', label: 'Claro', icon: 'white-balance-sunny' },
              { value: 'dark', label: 'Escuro', icon: 'weather-night' },
            ]}
          />
        </View>
      </List.Section>

      {apk && (
        <List.Section>
          <List.Subheader>App para Android</List.Subheader>
          <View style={[group, styles.panel]}>
            <AndroidAppPanel info={apk} />
          </View>
        </List.Section>
      )}

      <List.Section>
        <List.Subheader>Sincronização</List.Subheader>
        <View style={[group, styles.groupPad]}>
          <List.Item
            title={describeSync(sync)}
            titleNumberOfLines={2}
            description={
              sync.pending > 0
                ? `${sync.pending} ${sync.pending === 1 ? 'alteração aguardando' : 'alterações aguardando'} envio`
                : 'Todos os dados estão no servidor'
            }
            left={(props) => (
              <List.Icon
                {...props}
                icon={sync.status === 'offline' ? 'cloud-off-outline' : sync.status === 'error' ? 'cloud-alert-outline' : 'cloud-check-outline'}
                color={sync.status === 'error' ? theme.colors.error : props.color}
              />
            )}
          />
          {sync.rejected > 0 && (
            <HelperText type="error" style={styles.indent}>
              {sync.rejected} {sync.rejected === 1 ? 'registro foi recusado' : 'registros foram recusados'} pelo servidor.
            </HelperText>
          )}
          <Button
            mode="outlined"
            icon="sync"
            onPress={() => void syncNow()}
            loading={sync.status === 'syncing'}
            disabled={sync.status === 'syncing'}
            style={styles.indent}>
            Sincronizar agora
          </Button>
        </View>
      </List.Section>

      <List.Section>
        <List.Subheader>Conta</List.Subheader>
        <View style={group}>
          <List.Item
            title="Sair"
            description="Desconectar este aparelho"
            left={(props) => <List.Icon {...props} icon="logout" />}
            onPress={handleSignOut}
          />
          <List.Item
            title="Excluir conta"
            description="Apaga sua conta e todos os seus dados"
            titleStyle={{ color: theme.colors.error }}
            left={(props) => <List.Icon {...props} icon="delete-outline" color={theme.colors.error} />}
            onPress={() => setConfirmDelete(true)}
          />
        </View>
      </List.Section>

      <Portal>
        <Dialog visible={confirmSignOut} onDismiss={() => setConfirmSignOut(false)}>
          <Dialog.Icon icon="cloud-upload-outline" />
          <Dialog.Title style={styles.center}>Alterações não sincronizadas</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              {sync.pending} {sync.pending === 1 ? 'alteração ainda não foi enviada' : 'alterações ainda não foram enviadas'} ao
              servidor e {sync.pending === 1 ? 'será perdida' : 'serão perdidas'} se você sair agora. Conecte-se à internet e
              sincronize antes de sair.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmSignOut(false)}>Cancelar</Button>
            <Button
              textColor={theme.colors.error}
              onPress={() => {
                setConfirmSignOut(false);
                void signOut();
              }}>
              Sair mesmo assim
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={confirmDelete} onDismiss={() => !deleting && setConfirmDelete(false)}>
          <Dialog.Icon icon="alert-outline" color={theme.colors.error} />
          <Dialog.Title style={styles.center}>Excluir conta?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Sua conta e todos os lançamentos, categorias, orçamentos e metas serão apagados permanentemente, em
              todos os aparelhos. Essa ação não pode ser desfeita.
            </Text>
            <HelperText type="error" visible={!!deleteError}>
              {deleteError}
            </HelperText>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDelete(false)} disabled={deleting}>
              Cancelar
            </Button>
            <Button textColor={theme.colors.error} onPress={handleDelete} loading={deleting} disabled={deleting}>
              Excluir
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8, maxWidth: 720, width: '100%', alignSelf: 'center' },
  center: { textAlign: 'center' },
  indent: { marginHorizontal: 16 },
  group: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  groupPad: { paddingBottom: 16 },
  panel: { padding: 16 },
});
