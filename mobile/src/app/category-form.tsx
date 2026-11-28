import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, HelperText, Portal, SegmentedButtons, Text, TextInput } from 'react-native-paper';

import { CategoryIcon } from '@/components/category-icon';
import { createCategory, removeCategory, updateCategory } from '@/domain/categories';
import type { Category, EntryType } from '@/domain/types';
import { getRecord } from '@/db/repository';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { closeScreen } from '@/utils/navigation';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export default function CategoryFormScreen() {
  const theme = useAppTheme();
  const params = useLocalSearchParams<{ id?: string; type?: EntryType }>();
  const [existing, setExisting] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<EntryType>(params.type ?? 'expense');
  const [color, setColor] = useState(CATEGORY_COLORS[0]!);
  const [icon, setIcon] = useState<string>(CATEGORY_ICONS[0]);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!params.id) return;
    getRecord<Category>('categories', params.id).then((c) => {
      if (!c) return;
      setExisting(c);
      setName(c.name);
      setType(c.type);
      setColor(c.color);
      setIcon(c.icon);
    });
  }, [params.id]);

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Informe o nome');
      return;
    }
    setSaving(true);
    if (existing) await updateCategory(existing.id, { name: trimmed, type, color, icon });
    else await createCategory({ name: trimmed, type, color, icon });
    closeScreen();
  }

  async function remove() {
    if (!existing) return;
    setConfirmRemove(false);
    await removeCategory(existing.id);
    closeScreen();
  }

  return (
    <>
      <Stack.Screen options={{ title: existing ? 'Editar categoria' : 'Nova categoria' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.preview}>
          <CategoryIcon icon={icon} color={color} size={72} />
          <Text variant="titleMedium">{name.trim() || 'Nova categoria'}</Text>
        </View>

        <SegmentedButtons
          value={type}
          onValueChange={(v) => setType(v as EntryType)}
          buttons={[
            { value: 'expense', label: 'Despesa', icon: 'arrow-down' },
            { value: 'income', label: 'Receita', icon: 'arrow-up' },
          ]}
        />

        <View>
          <TextInput
            mode="outlined"
            label="Nome"
            value={name}
            maxLength={60}
            onChangeText={(t) => {
              setName(t);
              setError(null);
            }}
            error={!!error}
          />
          <HelperText type="error" visible={!!error}>
            {error}
          </HelperText>
        </View>

        <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
          Cor
        </Text>
        <View style={styles.wrap}>
          {CATEGORY_COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setColor(c)}
              accessibilityLabel={`Cor ${c}`}
              accessibilityState={{ selected: c === color }}
              style={[styles.swatch, { backgroundColor: c, borderColor: c === color ? theme.colors.onSurface : 'transparent' }]}>
              {c === color && <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" />}
            </Pressable>
          ))}
        </View>

        <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
          Ícone
        </Text>
        <View style={styles.wrap}>
          {CATEGORY_ICONS.map((i) => {
            const selected = i === icon;
            return (
              <Pressable
                key={i}
                onPress={() => setIcon(i)}
                accessibilityLabel={`Ícone ${i}`}
                accessibilityState={{ selected }}
                style={[
                  styles.iconCell,
                  {
                    backgroundColor: selected ? color + '26' : theme.colors.surface,
                    borderColor: selected ? color : theme.colors.outlineVariant,
                  },
                ]}>
                <MaterialCommunityIcons
                  name={i as IconName}
                  size={22}
                  color={selected ? color : theme.colors.onSurfaceVariant}
                />
              </Pressable>
            );
          })}
        </View>

        <Button mode="contained" onPress={save} loading={saving} disabled={saving} style={styles.save} contentStyle={styles.saveContent}>
          Salvar
        </Button>
        {existing && !existing.archived && (
          <Button mode="text" textColor={theme.colors.error} icon="archive-outline" onPress={() => setConfirmRemove(true)}>
            Excluir ou arquivar
          </Button>
        )}
        {existing?.archived && (
          <Button
            mode="outlined"
            icon="archive-arrow-up-outline"
            onPress={async () => {
              await updateCategory(existing.id, { archived: false });
              closeScreen();
            }}>
            Desarquivar
          </Button>
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={confirmRemove} onDismiss={() => setConfirmRemove(false)}>
          <Dialog.Title>Remover categoria?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Se a categoria já tiver lançamentos ou gastos fixos, ela será arquivada: some das opções, mas os
              lançamentos antigos continuam com ela. Se não tiver nenhum, será excluída.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmRemove(false)}>Cancelar</Button>
            <Button textColor={theme.colors.error} onPress={remove}>
              Remover
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, maxWidth: 720, width: '100%', alignSelf: 'center' },
  preview: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  iconCell: { width: 44, height: 44, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  save: { marginTop: 8 },
  saveContent: { paddingVertical: 6 },
});
