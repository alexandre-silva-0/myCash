import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { useI18n } from '@/i18n';
import { CATEGORY_COLORS, CATEGORY_ICON_GROUPS } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Escolha de cor e de ícone para uma categoria. */
export function CategoryStylePicker({
  color,
  icon,
  onColor,
  onIcon,
  compact,
}: {
  color: string;
  icon: string;
  onColor: (c: string) => void;
  onIcon: (i: string) => void;
  compact?: boolean;
}) {
  const theme = useAppTheme();
  const { s } = useI18n();
  const cell = compact ? 38 : 44;
  // A cor atual aparece mesmo se não estiver na lista (categorias antigas ou padrão do servidor).
  const known = CATEGORY_COLORS.some((c) => c.toLowerCase() === color.toLowerCase());
  const colors = known || !color ? CATEGORY_COLORS : [color, ...CATEGORY_COLORS];
  return (
    <View style={styles.gap}>
      <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
        {s.categories.color}
      </Text>
      <View style={styles.wrap}>
        {colors.map((c) => (
          <Pressable
            key={c}
            onPress={() => onColor(c)}
            accessibilityLabel={s.categories.colorA11y(c)}
            accessibilityState={{ selected: c === color }}
            style={[
              styles.swatch,
              compact && styles.swatchCompact,
              { backgroundColor: c, borderColor: c === color ? theme.colors.onSurface : 'transparent' },
            ]}>
            {c === color && <MaterialCommunityIcons name="check" size={16} color="#FFFFFF" />}
          </Pressable>
        ))}
      </View>

      {CATEGORY_ICON_GROUPS.map((g) => (
        <View key={g.key} style={styles.gapSmall}>
          <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            {s.categories.iconGroups[g.key]}
          </Text>
          <View style={styles.wrap}>
            {g.icons.map((i) => {
              const selected = i === icon;
              return (
                <Pressable
                  key={i}
                  onPress={() => onIcon(i)}
                  accessibilityLabel={s.categories.iconA11y(i)}
                  accessibilityState={{ selected }}
                  style={[
                    styles.iconCell,
                    {
                      width: cell,
                      height: cell,
                      backgroundColor: selected ? color + '26' : theme.colors.surface,
                      borderColor: selected ? color : theme.colors.outlineVariant,
                    },
                  ]}>
                  <MaterialCommunityIcons
                    name={i as IconName}
                    size={compact ? 20 : 22}
                    color={selected ? color : theme.colors.onSurfaceVariant}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 12 },
  gapSmall: { gap: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  swatchCompact: { width: 32, height: 32, borderRadius: 16 },
  iconCell: { borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
