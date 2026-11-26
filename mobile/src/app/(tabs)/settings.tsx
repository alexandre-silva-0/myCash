import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Avatar, Button, Card, Dialog, HelperText, List, Portal, Text, useTheme } from 'react-native-paper';

import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/auth-context';

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export default function SettingsScreen() {
  const theme = useTheme();
  const { user, signOut, deleteAccount } = useAuth();
  const [confirmDelete, setConfirmDelete] = useState(false);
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

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card mode="contained">
        <Card.Title
          title={user.name}
          subtitle={user.email}
          left={(props) => <Avatar.Text {...props} label={initials(user.name)} />}
        />
      </Card>

      <List.Section>
        <List.Subheader>Conta</List.Subheader>
        <List.Item
          title="Sair"
          description="Desconectar este aparelho"
          left={(props) => <List.Icon {...props} icon="logout" />}
          onPress={signOut}
        />
        <List.Item
          title="Excluir conta"
          description="Apaga sua conta e todos os seus dados"
          titleStyle={{ color: theme.colors.error }}
          left={(props) => <List.Icon {...props} icon="delete-outline" color={theme.colors.error} />}
          onPress={() => setConfirmDelete(true)}
        />
      </List.Section>

      <Portal>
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
  container: { padding: 16, gap: 8 },
  center: { textAlign: 'center' },
});
