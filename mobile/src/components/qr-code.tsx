import { create } from 'qrcode';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * QR code desenhado com Views (sem SVG nem canvas). Sempre preto no branco, com margem
 * branca, para qualquer câmera ler, inclusive no tema escuro.
 */
export function QrCode({ value, size = 168, label }: { value: string; size?: number; label?: string }) {
  const { count, rows } = useMemo(() => {
    const { modules } = create(value, { errorCorrectionLevel: 'M' });
    const n = modules.size;
    const r: boolean[][] = [];
    for (let y = 0; y < n; y++) {
      const row: boolean[] = [];
      for (let x = 0; x < n; x++) row.push(modules.get(y, x) === 1);
      r.push(row);
    }
    return { count: n, rows: r };
  }, [value]);

  const quiet = 3; // margem em módulos
  const cell = Math.floor(size / (count + quiet * 2));
  const pad = cell * quiet;

  return (
    <View
      style={[styles.box, { padding: pad, width: cell * count + pad * 2 }]}
      accessibilityRole="image"
      accessibilityLabel={label ?? value}>
      {rows.map((row, y) => (
        <View key={y} style={styles.row}>
          {row.map((on, x) => (
            <View key={x} style={{ width: cell, height: cell, backgroundColor: on ? '#000000' : '#FFFFFF' }} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#FFFFFF', borderRadius: 12 },
  row: { flexDirection: 'row' },
});
