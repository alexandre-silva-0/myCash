import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';
import { HelperText, Text } from 'react-native-paper';

import type { Category } from '@/domain/types';
import { useI18n } from '@/i18n';
import { useAppTheme } from '@/theme/use-app-theme';

import { CategoryIcon } from './category-icon';

/** Grade de categorias para escolher uma. */
export function CategoryPicker({
  categories,
  value,
  onChange,
  error,
  onCreateNew,
}: {
  categories: Category[];
  value: string | null;
  onChange: (id: string) => void;
  error?: string | null;
  /** Mostra o botão "Nova" para criar uma categoria sem sair da tela. */
  onCreateNew?: () => void;
}) {
  const theme = useAppTheme();
  const { s } = useI18n();
  return (
    <View style={styles.gap}>
      <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
        {s.common.category}
      </Text>
      <View style={styles.grid}>
        {categories.map((c) => {
          const selected = c.id === value;
          return (
            <Pressable
              key={c.id}
              onPress={() => onChange(c.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={c.name}
              style={[
                styles.item,
                {
                  borderColor: selected ? c.color : theme.colors.outlineVariant,
                  backgroundColor: selected ? c.color + (theme.dark ? '2E' : '14') : theme.colors.surface,
                },
              ]}>
              <CategoryIcon icon={c.icon} color={c.color} size={32} />
              <Text variant="labelMedium" numberOfLines={1} style={styles.label}>
                {c.name}
              </Text>
            </Pressable>
          );
        })}
        {onCreateNew && (
          <Pressable
            onPress={onCreateNew}
            accessibilityRole="button"
            accessibilityLabel={s.categories.createNewA11y}
            style={[styles.item, styles.newItem, { borderColor: theme.colors.primary }]}>
            <View style={[styles.newIcon, { backgroundColor: theme.colors.primaryContainer }]}>
              <MaterialCommunityIcons name="plus" size={20} color={theme.colors.onPrimaryContainer} />
            </View>
            <Text variant="labelMedium" style={[styles.label, { color: theme.colors.primary }]}>
              {s.categories.newShort}
            </Text>
          </Pressable>
        )}
      </View>
      {error ? <HelperText type="error">{error}</HelperText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: {
    width: 96,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 6,
  },
  label: { maxWidth: 84, textAlign: 'center' },
  newItem: { borderStyle: 'dashed' },
  newIcon: { width: 32, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
