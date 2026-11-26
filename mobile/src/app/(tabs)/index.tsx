import { ScrollView, StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';

import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatMoney, formatMonth } from '@/utils/format';

export default function HomeScreen() {
  const theme = useAppTheme();
  const { user } = useAuth();
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // Valores de exemplo até a etapa do banco local.
  const income = 0;
  const expenses = 0;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text variant="headlineSmall">Olá, {user?.name.split(' ')[0]}</Text>
      <Text variant="titleMedium">{formatMonth(month)}</Text>

      <Card mode="contained">
        <Card.Content>
          <Text variant="labelLarge">Saldo do mês</Text>
          <Text variant="displaySmall">{formatMoney(income - expenses)}</Text>
        </Card.Content>
      </Card>

      <View style={styles.row}>
        <Card style={styles.flex}>
          <Card.Content>
            <Text variant="labelMedium">Receitas</Text>
            <Text variant="titleLarge" style={{ color: theme.finance.income }}>
              {formatMoney(income)}
            </Text>
          </Card.Content>
        </Card>
        <Card style={styles.flex}>
          <Card.Content>
            <Text variant="labelMedium">Despesas</Text>
            <Text variant="titleLarge" style={{ color: theme.finance.expense }}>
              {formatMoney(expenses)}
            </Text>
          </Card.Content>
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
