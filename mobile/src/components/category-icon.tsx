import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAppTheme } from '@/theme/use-app-theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Círculo colorido com o ícone da categoria. */
export function CategoryIcon({ icon, color, size = 40 }: { icon?: string | null; color?: string | null; size?: number }) {
  const theme = useAppTheme();
  const c = color ?? theme.colors.outline;
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2.6, backgroundColor: c + (theme.dark ? '33' : '1F') },
      ]}>
      <MaterialCommunityIcons
        name={(icon ?? 'help-circle-outline') as IconName}
        size={size * 0.55}
        color={theme.dark ? lighten(c) : c}
      />
    </View>
  );
}

/** Clareia a cor no tema escuro para manter contraste. */
function lighten(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(v + (255 - v) * 0.25);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
});
