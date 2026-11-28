import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, HelperText, Portal, Text, TextInput } from 'react-native-paper';

import { createCategory } from '@/domain/categories';
import { suggestColor, suggestIcon } from '@/domain/category-suggest';
import type { Category, EntryType } from '@/domain/types';
import { useAppTheme } from '@/theme/use-app-theme';

import { CategoryIcon } from './category-icon';
import { CategoryStylePicker } from './category-style-picker';

const DEFAULT_ICON = 'dots-horizontal-circle-outline';

/**
 * Cria uma categoria sem sair do lançamento. Só o nome é obrigatório: o ícone é
 * sugerido pelo nome (ex.: "Academia") e a cor é a próxima livre da paleta.
 */
export function QuickCategoryDialog({
  visible,
  type,
  usedColors,
  initialName = '',
  onDismiss,
  onCreated,
}: {
  visible: boolean;
  type: EntryType;
  usedColors: string[];
  initialName?: string;
  onDismiss: () => void;
  onCreated: (c: Category) => void;
}) {
  const theme = useAppTheme();
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(() => suggestColor(usedColors));
  const [icon, setIcon] = useState(DEFAULT_ICON);
  const [iconTouched, setIconTouched] = useState(false);
  const [showStyle, setShowStyle] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);

  // Ao abrir de novo: começa limpo, com a próxima cor livre.
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName(initialName);
      setColor(suggestColor(usedColors));
      setIcon(suggestIcon(initialName) ?? DEFAULT_ICON);
      setIconTouched(false);
      setShowStyle(false);
      setError(null);
    }
  }

  function changeName(t: string) {
    setName(t);
    setError(null);
    if (!iconTouched) setIcon(suggestIcon(t) ?? DEFAULT_ICON);
  }

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Informe o nome');
      return;
    }
    setSaving(true);
    try {
      const created = await createCategory({ name: trimmed, type, color, icon });
      onCreated(created);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.dialog}>
        <Dialog.Title>Nova categoria de {type === 'income' ? 'receita' : 'despesa'}</Dialog.Title>
        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.nameRow}>
              <CategoryIcon icon={icon} color={color} size={48} />
              <View style={styles.flex}>
                <TextInput
                  mode="outlined"
                  label="Nome"
                  value={name}
                  maxLength={60}
                  autoFocus
                  placeholder={type === 'income' ? 'Ex.: Aluguel recebido' : 'Ex.: Academia'}
                  onChangeText={changeName}
                  onSubmitEditing={save}
                  error={!!error}
                />
              </View>
            </View>
            {error ? <HelperText type="error">{error}</HelperText> : null}
            {showStyle ? (
              <CategoryStylePicker
                compact
                color={color}
                icon={icon}
                onColor={setColor}
                onIcon={(i) => {
                  setIcon(i);
                  setIconTouched(true);
                }}
              />
            ) : (
              <Button mode="text" icon="palette-outline" onPress={() => setShowStyle(true)} style={styles.left}>
                Escolher cor e ícone
              </Button>
            )}
            {!showStyle && (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                O ícone é sugerido pelo nome. Dá para mudar depois em Ajustes › Categorias.
              </Text>
            )}
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Cancelar</Button>
          <Button mode="contained" onPress={save} loading={saving} disabled={saving}>
            Criar
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: { maxWidth: 520, width: '92%', alignSelf: 'center', maxHeight: '90%' },
  scrollArea: { paddingHorizontal: 0 },
  content: { paddingHorizontal: 24, paddingVertical: 12, gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  left: { alignSelf: 'flex-start' },
});
