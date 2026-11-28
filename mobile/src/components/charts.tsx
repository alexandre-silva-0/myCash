import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { useAppTheme } from '@/theme/use-app-theme';
import { formatMoney } from '@/utils/format';

/**
 * Gráficos simples feitos com Views (funcionam no Android e na web, sem biblioteca).
 * Regras seguidas: marcas finas, ponta arredondada de 4px, 2px de espaço entre
 * barras/segmentos, uma só escala, legenda sempre presente com 2+ séries, valores
 * em cor de texto (a cor só identifica a série), toque/hover mostra os valores.
 */

export interface Series {
  label: string;
  color: string;
}

export interface Column {
  key: string;
  label: string;
  /** Um valor por série (mesma ordem de `series`). */
  values: number[];
}

/** R$ 1,2 mil / R$ 15 mil: rótulo curto para o eixo. */
export function compactMoney(cents: number): string {
  const v = cents / 100;
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (v >= 1_000) return `R$ ${(v / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return `R$ ${Math.round(v)}`;
}

export function Legend({ series }: { series: Series[] }) {
  const theme = useAppTheme();
  return (
    <View style={styles.legend}>
      {series.map((s) => (
        <View key={s.label} style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: s.color }]} />
          <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            {s.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function ColumnChart({
  columns,
  series,
  mode,
  selected,
  onSelect,
  height = 150,
}: {
  columns: Column[];
  series: Series[];
  mode: 'grouped' | 'stacked';
  selected: string | null;
  onSelect: (key: string) => void;
  height?: number;
}) {
  const theme = useAppTheme();
  const totals = columns.map((c) => (mode === 'stacked' ? c.values.reduce((a, b) => a + b, 0) : Math.max(...c.values)));
  const max = Math.max(1, ...totals);
  const scale = (v: number) => (v <= 0 ? 0 : Math.max(2, (v / max) * height));

  return (
    <View>
      <View style={styles.axisRow}>
        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
          {compactMoney(max)}
        </Text>
      </View>
      <View style={[styles.plot, { height }]}>
        {/* Grade discreta: topo e meio */}
        <View style={[styles.grid, { top: 0, backgroundColor: theme.colors.outlineVariant }]} />
        <View style={[styles.grid, { top: height / 2, backgroundColor: theme.colors.outlineVariant }]} />
        <View style={styles.columns}>
          {columns.map((c) => {
            const isSel = c.key === selected;
            return (
              <Pressable
                key={c.key}
                onPress={() => onSelect(c.key)}
                onHoverIn={() => onSelect(c.key)}
                accessibilityRole="button"
                accessibilityLabel={`${c.label}: ${series.map((s, i) => `${s.label} ${formatMoney(c.values[i] ?? 0)}`).join(', ')}`}
                style={[styles.column, isSel && { backgroundColor: theme.colors.primary + '14' }]}>
                {mode === 'grouped' ? (
                  <View style={styles.group}>
                    {c.values.map((v, i) => (
                      <View
                        key={i}
                        style={[styles.bar, { height: scale(v), backgroundColor: series[i]!.color }]}
                      />
                    ))}
                  </View>
                ) : (
                  <View style={styles.stack}>
                    {[...c.values]
                      .map((v, i) => ({ v, i }))
                      .reverse()
                      .filter(({ v }) => v > 0)
                      .map(({ v, i }, idx) => (
                        <View
                          key={i}
                          style={[
                            styles.segment,
                            { height: scale(v), backgroundColor: series[i]!.color },
                            idx === 0 && styles.segmentTop,
                          ]}
                        />
                      ))}
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={[styles.baseline, { backgroundColor: theme.colors.outline }]} />
      <View style={styles.labels}>
        {columns.map((c) => (
          <Text
            key={c.key}
            variant="labelSmall"
            numberOfLines={2}
            style={[
              styles.label,
              { color: c.key === selected ? theme.colors.primary : theme.colors.onSurfaceVariant },
              c.key === selected && styles.bold,
            ]}>
            {c.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Uma barra dividida nas partes de um todo (até ~6 partes; o resto vira "Outras"). */
export function SegmentedBar({ parts, height = 14 }: { parts: { key: string; value: number; color: string }[]; height?: number }) {
  const theme = useAppTheme();
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (total <= 0) return <View style={[styles.segBar, { height, backgroundColor: theme.colors.surfaceVariant }]} />;
  return (
    <View style={[styles.segBar, { height }]}>
      {parts.map((p) => (
        <View key={p.key} style={{ flex: p.value / total, backgroundColor: p.color, minWidth: 3 }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  axisRow: { marginBottom: 4 },
  plot: { position: 'relative' },
  grid: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  columns: { flexDirection: 'row', alignItems: 'flex-end', height: '100%', gap: 2 },
  column: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', borderRadius: 8, paddingTop: 4 },
  group: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { width: 7, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  stack: { width: 14, gap: 2 },
  segment: { width: '100%' },
  segmentTop: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  baseline: { height: 1 },
  labels: { flexDirection: 'row', gap: 2, marginTop: 4 },
  label: { flex: 1, textAlign: 'center' },
  bold: { fontWeight: '700' },
  segBar: { flexDirection: 'row', gap: 2, borderRadius: 7, overflow: 'hidden' },
});
