import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { useTheme } from 'react-native-paper';

import { SideNav } from '@/components/side-nav';
import { SyncIndicator } from '@/components/sync-indicator';
import { useI18n } from '@/i18n';
import { TourTarget, type TourTargetId } from '@/tour/tour';
import { useLayout } from '@/utils/layout';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * Ícone da aba. A barra de abas chama `tabBarIcon` como função comum, não como componente:
 * nada de hooks aqui dentro, senão eles contam como hooks de quem chama (NavItem/TabBarIcon)
 * e somem quando o React Compiler reaproveita o ícone já pronto (erro #300, tela branca).
 *
 * `tour`: no celular, o ícone da aba é o que o tour destaca (com folga para pegar o rótulo);
 * no menu lateral quem marca o item é o SideNav, então lá não se passa `tour`.
 */
function icon(name: IconName, focusedName: IconName = name, tour?: TourTargetId) {
  function TabIcon({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
    const glyph = <MaterialCommunityIcons name={focused ? focusedName : name} color={color as string} size={size} />;
    if (!tour) return glyph;
    return (
      <TourTarget id={tour} pad={{ x: 26, top: 4, bottom: 20 }}>
        {glyph}
      </TourTarget>
    );
  }
  return TabIcon;
}

export default function TabsLayout() {
  const theme = useTheme();
  const { nav, wide } = useLayout();
  const { s } = useI18n();
  const tour = (id: TourTargetId) => (wide ? undefined : id);

  return (
    <Tabs
      // Tablet e computador: menu lateral; celular: barra de abas embaixo.
      tabBar={wide ? (props) => <SideNav {...props} compact={nav === 'rail'} /> : undefined}
      screenOptions={{
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
        tabBarStyle: { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.outlineVariant },
        tabBarLabelStyle: { fontWeight: '600' },
        headerStyle: { backgroundColor: theme.colors.background },
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '700' },
        headerTintColor: theme.colors.onSurface,
        // No menu lateral a sincronização já aparece no rodapé.
        headerRight: wide ? undefined : () => <SyncIndicator />,
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: s.tabs.home, headerTitle: wide ? s.tabs.home : 'MyCash', tabBarIcon: icon('home-variant-outline', 'home-variant') }}
      />
      <Tabs.Screen name="transactions" options={{ title: s.tabs.transactions, tabBarIcon: icon('format-list-bulleted', undefined, tour('tab-transactions')) }} />
      <Tabs.Screen name="reports" options={{ title: s.tabs.reports, tabBarIcon: icon('chart-donut', undefined, tour('tab-reports')) }} />
      <Tabs.Screen name="settings" options={{ title: s.tabs.settings, tabBarIcon: icon('cog-outline', 'cog', tour('tab-settings')) }} />
    </Tabs>
  );
}
