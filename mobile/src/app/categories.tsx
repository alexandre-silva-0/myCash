import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Divider, FAB, List, SegmentedButtons, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryIcon } from '@/components/category-icon';
import { listCategories } from '@/domain/categories';
import type { EntryType } from '@/domain/types';
import { useLiveQuery } from '@/db/use-live-query';
import { useI18n } from '@/i18n';
import { useAppTheme } from '@/theme/use-app-theme';

export default function CategoriesScreen() {
  const theme = useAppTheme();
  const { s } = useI18n();
  const insets = useSafeAreaInsets();
  const [type, setType] = useState<EntryType>('expense');
  const { data: all = [] } = useLiveQuery(() => listCategories(true), [], ['categories']);

  const active = all.filter((c) => c.type === type && !c.archived);
  const archived = all.filter((c) => c.type === type && c.archived);

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: 96 + insets.bottom }]}>
        <SegmentedButtons
          value={type}
          onValueChange={(v) => setType(v as EntryType)}
          buttons={[
            { value: 'expense', label: s.common.expenses, icon: 'arrow-down' },
            { value: 'income', label: s.common.incomes, icon: 'arrow-up' },
          ]}
        />

        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
          {active.map((c, i) => (
            <View key={c.id}>
              {i > 0 && <Divider />}
              <List.Item
                title={c.name}
                left={() => (
                  <View style={styles.icon}>
                    <CategoryIcon icon={c.icon} color={c.color} />
                  </View>
                )}
                right={(p) => <List.Icon {...p} icon="chevron-right" />}
                onPress={() => router.push({ pathname: '/category-form', params: { id: c.id } })}
              />
            </View>
          ))}
          {active.length === 0 && (
            <Text style={[styles.empty, { color: theme.colors.onSurfaceVariant }]}>{s.categories.none}</Text>
          )}
        </View>

        {archived.length > 0 && (
          <>
            <Text variant="labelLarge" style={[styles.subheader, { color: theme.colors.onSurfaceVariant }]}>
              {s.categories.archived}
            </Text>
            <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant }]}>
              {archived.map((c, i) => (
                <View key={c.id}>
                  {i > 0 && <Divider />}
                  <List.Item
                    title={c.name}
                    titleStyle={{ color: theme.colors.onSurfaceVariant }}
                    left={() => (
                      <View style={[styles.icon, styles.dim]}>
                        <CategoryIcon icon={c.icon} color={c.color} />
                      </View>
                    )}
                    onPress={() => router.push({ pathname: '/category-form', params: { id: c.id } })}
                  />
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
      <FAB
        icon="plus"
        label={s.categories.new}
        style={[styles.fab, { bottom: 16 + insets.bottom }]}
        onPress={() => router.push({ pathname: '/category-form', params: { type } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: 16, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' },
  card: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  icon: { justifyContent: 'center', paddingLeft: 12 },
  dim: { opacity: 0.5 },
  empty: { padding: 16, textAlign: 'center' },
  subheader: { marginTop: 8, marginLeft: 4 },
  fab: { position: 'absolute', right: 16 },
});
