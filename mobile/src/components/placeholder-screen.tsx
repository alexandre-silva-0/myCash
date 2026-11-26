import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

export function PlaceholderScreen({ title, description }: { title: string; description: string }) {
  return (
    <View style={styles.container}>
      <Text variant="titleLarge">{title}</Text>
      <Text variant="bodyMedium" style={styles.text}>
        {description}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  text: { textAlign: 'center', opacity: 0.7 },
});
