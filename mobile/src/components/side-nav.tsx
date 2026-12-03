import { router, type Tabs } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Avatar, Button, FAB, Text } from 'react-native-paper';

import { useAuth } from '@/auth/auth-context';
import { useI18n } from '@/i18n';
import { TourTarget, type TourTargetId } from '@/tour/tour';
import { useAppTheme } from '@/theme/use-app-theme';

import { BrandMark } from './brand-mark';
import { SyncIndicator } from './sync-indicator';

/** Abas que o tour de boas-vindas destaca. */
const TOUR_TABS: Record<string, TourTargetId> = {
  transactions: 'tab-transactions',
  reports: 'tab-reports',
  settings: 'tab-settings',
};

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

/**
 * Navegação lateral para tablet e computador (no lugar da barra de abas de baixo).
 * `compact` = trilho estreito só com ícones e rótulos pequenos.
 */
export function SideNav({ state, descriptors, emitter, navigateToTab, insets, compact }: TabBarProps & { compact: boolean }) {
  const theme = useAppTheme();
  const { user } = useAuth();
  const { s } = useI18n();
  const newEntry = () => router.push('/transaction-form');

  return (
    <View
      style={[
        compact ? styles.rail : styles.sidebar,
        {
          backgroundColor: theme.colors.surface,
          borderRightColor: theme.colors.outlineVariant,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 12,
        },
      ]}>
      {/* Marca */}
      <View style={[styles.brand, compact && styles.center]}>
        <BrandMark size={compact ? 40 : 36} />
        {!compact && (
          <Text variant="titleLarge" style={styles.brandName}>
            MyCash
          </Text>
        )}
      </View>

      {/* Novo lançamento */}
      {compact ? (
        <FAB
          icon="plus"
          size="small"
          color={theme.colors.onPrimary}
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          onPress={newEntry}
          accessibilityLabel={s.tabs.newEntry}
        />
      ) : (
        <Button mode="contained" icon="plus" onPress={newEntry} contentStyle={styles.newBtn} style={styles.newBtnWrap}>
          {s.tabs.newEntry}
        </Button>
      )}

      {/* Abas */}
      <View role="tablist" style={styles.items}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key]!;
          const label = typeof options.title === 'string' ? options.title : route.name;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          const item = (
            <NavItem
              key={route.key}
              label={label}
              focused={focused}
              compact={compact}
              onPress={onPress}
              renderIcon={(color) => options.tabBarIcon?.({ focused, color, size: 22 })}
            />
          );
          const tour = TOUR_TABS[route.name];
          return tour ? (
            <TourTarget key={route.key} id={tour}>
              {item}
            </TourTarget>
          ) : (
            item
          );
        })}
      </View>

      <View style={styles.flex} />

      {/* Rodapé: sincronização e conta */}
      <View style={[styles.footer, compact && styles.footerCompact, { borderTopColor: theme.colors.outlineVariant }]}>
        <SyncIndicator />
        {user && (
          <Pressable
            onPress={() => router.navigate('/settings')}
            accessibilityRole="button"
            accessibilityLabel={s.tabs.accountA11y(user.name)}
            style={[styles.user, compact && styles.center]}>
            <Avatar.Text size={32} label={initials(user.name)} />
            {!compact && (
              <View style={styles.flex}>
                <Text variant="labelLarge" numberOfLines={1}>
                  {user.name}
                </Text>
                <Text variant="labelSmall" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
                  {user.email}
                </Text>
              </View>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}

function NavItem({
  label,
  focused,
  compact,
  onPress,
  renderIcon,
}: {
  label: string;
  focused: boolean;
  compact: boolean;
  onPress: () => void;
  renderIcon: (color: string) => ReactNode;
}) {
  const theme = useAppTheme();
  const [hover, setHover] = useState(false);
  const color = focused ? theme.colors.onPrimaryContainer : theme.colors.onSurfaceVariant;
  const bg = focused ? theme.colors.primaryContainer : hover ? theme.colors.surfaceVariant : 'transparent';

  return (
    <Pressable
      role="tab"
      aria-selected={focused}
      accessibilityLabel={label}
      onPress={onPress}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={compact ? styles.railItem : [styles.item, { backgroundColor: bg }]}>
      {compact ? (
        <>
          <View style={[styles.railPill, { backgroundColor: bg }]}>{renderIcon(color)}</View>
          <Text
            variant="labelSmall"
            numberOfLines={1}
            style={[styles.railLabel, { color: focused ? theme.colors.onSurface : theme.colors.onSurfaceVariant }, focused && styles.bold]}>
            {label}
          </Text>
        </>
      ) : (
        <>
          {renderIcon(color)}
          <Text variant="labelLarge" style={[{ color }, focused && styles.bold]}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { justifyContent: 'center', alignSelf: 'center' },
  bold: { fontWeight: '700' },
  sidebar: { width: 248, borderRightWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, gap: 8 },
  rail: { width: 88, borderRightWidth: StyleSheet.hairlineWidth, alignItems: 'center', gap: 8 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, marginBottom: 12 },
  brandName: { fontWeight: '800', letterSpacing: -0.3 },
  newBtnWrap: { marginBottom: 12 },
  newBtn: { paddingVertical: 4 },
  fab: { marginBottom: 12 },
  items: { gap: 4, alignSelf: 'stretch' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11 },
  railItem: { alignItems: 'center', gap: 4, paddingVertical: 6 },
  railPill: { width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  railLabel: { maxWidth: 80 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 6, alignSelf: 'stretch' },
  footerCompact: { alignItems: 'center' },
  user: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, paddingVertical: 6, borderRadius: 12 },
});
