import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, HelperText, Portal, SegmentedButtons, Text, TextInput } from 'react-native-paper';

import { CategoryIcon } from '@/components/category-icon';
import { CategoryStylePicker } from '@/components/category-style-picker';
import { createCategory, removeCategory, updateCategory } from '@/domain/categories';
import { suggestIcon } from '@/domain/category-suggest';
import type { Category, EntryType } from '@/domain/types';
import { getRecord } from '@/db/repository';
import { useI18n } from '@/i18n';
import { CATEGORY_COLORS } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { closeScreen } from '@/utils/navigation';

export default function CategoryFormScreen() {
  const theme = useAppTheme();
  const { s } = useI18n();
  const params = useLocalSearchParams<{ id?: string; type?: EntryType }>();
  const [existing, setExisting] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<EntryType>(params.type ?? 'expense');
  const [color, setColor] = useState(CATEGORY_COLORS[0]!);
  const [icon, setIcon] = useState('dots-horizontal-circle-outline');
  const [iconTouched, setIconTouched] = useState(false);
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
      setIconTouched(true);
    });
  }, [params.id]);

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(s.common.enterName);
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
      <Stack.Screen options={{ title: existing ? s.categories.edit : s.categories.new }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.preview}>
          <CategoryIcon icon={icon} color={color} size={72} />
          <Text variant="titleMedium">{name.trim() || s.categories.new}</Text>
        </View>

        <SegmentedButtons
          value={type}
          onValueChange={(v) => setType(v as EntryType)}
          buttons={[
            { value: 'expense', label: s.common.expense, icon: 'arrow-down' },
            { value: 'income', label: s.common.income, icon: 'arrow-up' },
          ]}
        />

        <View>
          <TextInput
            mode="outlined"
            label={s.common.name}
            value={name}
            maxLength={60}
            onChangeText={(t) => {
              setName(t);
              setError(null);
              if (!iconTouched) setIcon(suggestIcon(t) ?? 'dots-horizontal-circle-outline');
            }}
            error={!!error}
          />
          <HelperText type="error" visible={!!error}>
            {error}
          </HelperText>
        </View>

        <CategoryStylePicker
          color={color}
          icon={icon}
          onColor={setColor}
          onIcon={(i) => {
            setIcon(i);
            setIconTouched(true);
          }}
        />

        <Button mode="contained" onPress={save} loading={saving} disabled={saving} style={styles.save} contentStyle={styles.saveContent}>
          {s.common.save}
        </Button>
        {existing && !existing.archived && (
          <Button mode="text" textColor={theme.colors.error} icon="archive-outline" onPress={() => setConfirmRemove(true)}>
            {s.categories.removeOrArchive}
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
            {s.categories.unarchive}
          </Button>
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={confirmRemove} onDismiss={() => setConfirmRemove(false)}>
          <Dialog.Title>{s.categories.removeTitle}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              {s.categories.removeText}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmRemove(false)}>{s.common.cancel}</Button>
            <Button textColor={theme.colors.error} onPress={remove}>
              {s.common.remove}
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
  save: { marginTop: 8 },
  saveContent: { paddingVertical: 6 },
});
