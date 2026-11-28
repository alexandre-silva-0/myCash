import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Divider, HelperText, Text, TextInput, TouchableRipple } from 'react-native-paper';

import { descriptionSuggestions, frequentDescriptions, type Suggestion } from '@/domain/reports';
import { useLiveQuery } from '@/db/use-live-query';
import type { Category, EntryType } from '@/domain/types';
import { useI18n } from '@/i18n';
import { useAppTheme } from '@/theme/use-app-theme';

import { CategoryIcon } from './category-icon';

/**
 * Descrição com sugestões do histórico. Com o campo vazio, mostra as descrições mais
 * usadas como atalhos; ao digitar "m", oferece "Mercado". Escolher uma sugestão
 * preenche também a última categoria e o último valor usados.
 */
export function DescriptionInput({
  type,
  value,
  onChange,
  onPick,
  categories,
  error,
  placeholder,
}: {
  type: EntryType;
  value: string;
  onChange: (t: string) => void;
  onPick: (s: Suggestion) => void;
  categories: Map<string, Category>;
  error?: string | null;
  placeholder: string;
}) {
  const theme = useAppTheme();
  const { s, f } = useI18n();
  const [focused, setFocused] = useState(false);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      descriptionSuggestions(type, value)
        .then((r) => alive && setItems(r))
        .catch(() => {});
    }, 120);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [type, value]);

  const { data: frequent = [] } = useLiveQuery(() => frequentDescriptions(type), [type], ['transactions']);
  const pick = (it: Suggestion) => {
    setPicked(it.description);
    onPick(it);
  };

  const visible =
    focused &&
    picked !== value &&
    items.filter((it) => it.description.toLocaleLowerCase(f.locale) !== value.trim().toLocaleLowerCase(f.locale)).length > 0;

  return (
    <View>
      <TextInput
        mode="outlined"
        label={s.common.description}
        value={value}
        maxLength={120}
        placeholder={placeholder}
        onChangeText={(t) => {
          onChange(t);
          setPicked(null);
        }}
        onFocus={() => setFocused(true)}
        // Pequeno atraso para o toque na sugestão chegar antes de esconder a lista.
        onBlur={() => setTimeout(() => setFocused(false), 200)}
        left={<TextInput.Icon icon="text" />}
        error={!!error}
        autoCapitalize="sentences"
      />
      {error ? <HelperText type="error">{error}</HelperText> : null}
      {!value.trim() && frequent.length > 0 && (
        <View style={styles.quick}>
          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {s.suggestions.usedBefore}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.chips}>
              {frequent.map((it) => {
                const cat = it.categoryId ? categories.get(it.categoryId) : undefined;
                return (
                  <Chip
                    key={it.description}
                    compact
                    icon={cat?.icon ?? 'history'}
                    onPress={() => pick(it)}
                    accessibilityLabel={s.suggestions.useA11y(it.description, cat?.name ?? null, f.money(it.amountCents))}>
                    {it.description}
                  </Chip>
                );
              })}
            </View>
          </ScrollView>
        </View>
      )}
      {visible && (
        <View style={[styles.list, { backgroundColor: theme.colors.elevation.level2, borderColor: theme.colors.outlineVariant }]}>
          <Text variant="labelSmall" style={[styles.hint, { color: theme.colors.onSurfaceVariant }]}>
            {s.suggestions.usedBefore}
          </Text>
          {items.map((it, i) => {
            const cat = it.categoryId ? categories.get(it.categoryId) : undefined;
            return (
              <View key={it.description}>
                {i > 0 && <Divider />}
                <TouchableRipple
                  onPress={() => pick(it)}
                  accessibilityRole="button"
                  accessibilityLabel={s.suggestions.useA11y(it.description, cat?.name ?? null, f.money(it.amountCents))}>
                  <View style={styles.row}>
                    <CategoryIcon icon={cat?.icon} color={cat?.color} size={30} />
                    <View style={styles.flex}>
                      <Text variant="bodyMedium" numberOfLines={1}>
                        {it.description}
                      </Text>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {cat?.name ?? s.common.noCategory} · {it.uses}x
                      </Text>
                    </View>
                    <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
                      {f.money(it.amountCents)}
                    </Text>
                  </View>
                </TouchableRipple>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: 4, borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  quick: { marginTop: 8, gap: 6 },
  chips: { flexDirection: 'row', gap: 6 },
  hint: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8 },
  flex: { flex: 1 },
});
