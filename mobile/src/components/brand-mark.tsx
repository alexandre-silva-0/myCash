import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import { useAppTheme } from '@/theme/use-app-theme';

/** Logo do MyCash: carteira branca sobre tinta, com o círculo cobalto no canto. */
export function BrandMark({ size = 72 }: { size?: number }) {
  const theme = useAppTheme();
  return (
    <View
      style={[
        styles.logo,
        { width: size, height: size, borderRadius: size / 3, backgroundColor: theme.finance.hero },
      ]}>
      <View
        style={[
          styles.dot,
          {
            width: size * 0.9,
            height: size * 0.9,
            borderRadius: size,
            top: -size * 0.4,
            right: -size * 0.34,
            backgroundColor: theme.finance.heroAccent,
          },
        ]}
      />
      <MaterialCommunityIcons name="wallet-outline" size={size * 0.47} color={theme.finance.onHero} />
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  dot: { position: 'absolute', opacity: 0.7 },
});
