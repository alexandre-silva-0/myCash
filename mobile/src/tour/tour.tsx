import { router, usePathname } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';

import { useAuth } from '@/auth/auth-context';
import { useI18n, type Dict } from '@/i18n';
import { useAppTheme } from '@/theme/use-app-theme';

import { isTourPending, setTourPending } from './tour-storage';

/**
 * Tour de boas-vindas: escurece a tela, recorta o item da vez e mostra um balão.
 * Nos passos "tap" o recorte fica livre e a própria pessoa toca no item (que faz o que
 * sempre faz); o tour avança quando a tela muda. Nos passos "info", "Próximo" avança.
 *
 * Os itens são marcados com <TourTarget id="...">, que mede a posição só quando é a vez dele.
 */

export type TourTargetId =
  | 'home-balance'
  | 'home-new-expense'
  | 'form-amount'
  | 'form-repeat'
  | 'tab-transactions'
  | 'tab-reports'
  | 'tab-settings'
  | 'month-switcher'
  | 'settings-preferences';

interface Step {
  title: string;
  text: string;
  target?: TourTargetId;
  /** tap: a pessoa toca no item; o passo termina quando `done(rota)` for verdadeiro. */
  done?: (path: string) => boolean;
  /** Ao avançar de um passo "info". */
  onNext?: () => void;
}

function buildSteps(s: Dict): Step[] {
  const t = s.tour;
  return [
    { title: t.welcomeTitle, text: t.welcomeText },
    { title: t.balanceTitle, text: t.balanceText, target: 'home-balance' },
    { title: t.newExpenseTitle, text: t.newExpenseText, target: 'home-new-expense', done: (p) => p === '/transaction-form' },
    { title: t.amountTitle, text: t.amountText, target: 'form-amount' },
    { title: t.repeatTitle, text: t.repeatText, target: 'form-repeat', onNext: () => router.back() },
    { title: t.transactionsTitle, text: t.transactionsText, target: 'tab-transactions', done: (p) => p === '/transactions' },
    { title: t.monthTitle, text: t.monthText, target: 'month-switcher' },
    { title: t.reportsTabTitle, text: t.reportsTabText, target: 'tab-reports', done: (p) => p === '/reports' },
    { title: t.reportsTitle, text: t.reportsText },
    { title: t.settingsTabTitle, text: t.settingsTabText, target: 'tab-settings', done: (p) => p === '/settings' },
    { title: t.prefsTitle, text: t.prefsText, target: 'settings-preferences' },
    { title: t.doneTitle, text: t.doneText },
  ];
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface TourValue {
  active: boolean;
  target: TourTargetId | null;
  start(): void;
  report(id: TourTargetId, rect: Rect): void;
}

const TourCtx = createContext<TourValue | null>(null);

export function useTour() {
  return useContext(TourCtx);
}

export function TourProvider({ children }: { children: ReactNode }) {
  const { s } = useI18n();
  const { status } = useAuth();
  const path = usePathname();
  const [index, setIndex] = useState<number | null>(null);
  // Posição medida do item, junto com o passo a que ela pertence (troca de passo = sem posição).
  const [measured, setMeasured] = useState<{ step: number; rect: Rect } | null>(null);
  const [lastStatus, setLastStatus] = useState(status);

  const steps = buildSteps(s);
  const step = index === null ? null : steps[index]!;
  const rect = measured && measured.step === index ? measured.rect : null;

  // Saiu da conta: encerra o tour.
  if (status !== lastStatus) {
    setLastStatus(status);
    if (status !== 'signedIn') setIndex(null);
  }

  // Passo "tap": avança quando a pessoa chega à tela certa.
  if (index !== null && step?.done?.(path)) setIndex(index + 1);

  // Primeiro acesso depois de criar a conta (a marca é gravada no cadastro).
  useEffect(() => {
    if (status !== 'signedIn') return;
    let alive = true;
    void isTourPending().then((pending) => {
      if (alive && pending) setIndex((i) => i ?? 0);
    });
    return () => {
      alive = false;
    };
  }, [status]);

  function finish() {
    setIndex(null);
    void setTourPending(false);
  }

  function next() {
    step?.onNext?.();
    if (index === null || index >= steps.length - 1) finish();
    else setIndex(index + 1);
  }

  const value: TourValue = {
    active: step !== null,
    target: step?.target ?? null,
    start() {
      router.navigate('/');
      setIndex(0);
    },
    report(id, r) {
      if (index === null || id !== step?.target) return;
      setMeasured((old) =>
        old && old.step === index && old.rect.x === r.x && old.rect.y === r.y && old.rect.w === r.w && old.rect.h === r.h
          ? old
          : { step: index, rect: r },
      );
    },
  };

  return (
    <TourCtx.Provider value={value}>
      {children}
      {step && index !== null && (
        <TourOverlay
          step={step}
          number={index + 1}
          total={steps.length}
          rect={step.target ? rect : null}
          onNext={next}
          onSkip={finish}
        />
      )}
    </TourCtx.Provider>
  );
}

/**
 * Marca um item que o tour pode destacar. `pad` aumenta o recorte além do próprio item
 * (ex.: o ícone de uma aba, para incluir o rótulo embaixo).
 */
export function TourTarget({
  id,
  children,
  style,
  pad,
}: {
  id: TourTargetId;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  pad?: { x?: number; top?: number; bottom?: number };
}) {
  const tour = useTour();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const mine = tour?.target === id;
  const report = tour?.report;

  useEffect(() => {
    if (!mine || !report) return;
    const measure = () =>
      ref.current?.measureInWindow((x, y, w, h) => {
        if (!w || !h) return; // tela escondida (outra aba): ainda não
        const px = pad?.x ?? 0;
        const top = pad?.top ?? 0;
        report(id, { x: x - px, y: y - top, w: w + px * 2, h: h + top + (pad?.bottom ?? 0) });
      });
    measure();
    // Mede de novo: animação de entrada da tela, rolagem, teclado.
    const timer = setInterval(measure, 300);
    return () => clearInterval(timer);
  }, [mine, report, id, pad?.x, pad?.top, pad?.bottom]);

  return (
    <View ref={ref} collapsable={false} style={style}>
      {children}
    </View>
  );
}

const DIM = 'rgba(0, 0, 0, 0.62)';
const GAP = 6;

function TourOverlay({
  step,
  number,
  total,
  rect,
  onNext,
  onSkip,
}: {
  step: Step;
  number: number;
  total: number;
  rect: Rect | null;
  onNext: () => void;
  onSkip: () => void;
}) {
  const { s } = useI18n();
  const theme = useAppTheme();
  const { width, height } = useWindowDimensions();
  const tap = !!step.done;
  const last = number === total;

  // Recorte com folga em volta do item.
  const hole = rect
    ? {
        x: Math.max(0, rect.x - GAP),
        y: Math.max(0, rect.y - GAP),
        w: Math.min(width, rect.w + GAP * 2),
        h: rect.h + GAP * 2,
      }
    : null;

  // Balão: embaixo do item se ele está na metade de cima da tela, senão em cima.
  const cardWidth = Math.min(width - 32, 380);
  let cardStyle: ViewStyle;
  if (!hole) {
    cardStyle = { top: Math.max(48, height * 0.3), left: (width - cardWidth) / 2 };
  } else {
    const left = Math.min(Math.max(16, hole.x + hole.w / 2 - cardWidth / 2), width - cardWidth - 16);
    cardStyle =
      hole.y + hole.h / 2 < height / 2
        ? { top: Math.min(hole.y + hole.h + 14, height - 220), left }
        : { bottom: Math.min(height - hole.y + 14, height - 220), left };
  }

  // Quatro faixas escuras em volta do recorte; elas seguram os toques fora do item.
  const block = { onStartShouldSetResponder: () => true };
  const shades = hole ? (
    <>
      <View {...block} style={[styles.shade, { top: 0, left: 0, right: 0, height: hole.y }]} />
      <View {...block} style={[styles.shade, { top: hole.y + hole.h, left: 0, right: 0, bottom: 0 }]} />
      <View {...block} style={[styles.shade, { top: hole.y, left: 0, width: hole.x, height: hole.h }]} />
      <View {...block} style={[styles.shade, { top: hole.y, left: hole.x + hole.w, right: 0, height: hole.h }]} />
      {/* Passo "info": o item aparece, mas não recebe toque. */}
      {!tap && <View {...block} style={{ position: 'absolute', top: hole.y, left: hole.x, width: hole.w, height: hole.h }} />}
      <View
        pointerEvents="none"
        style={[styles.ring, { top: hole.y, left: hole.x, width: hole.w, height: hole.h, borderColor: theme.colors.primary }]}
      />
    </>
  ) : (
    <View {...block} style={[styles.shade, StyleSheet.absoluteFill]} />
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {shades}
      <Surface elevation={3} style={[styles.card, cardStyle, { width: cardWidth, backgroundColor: theme.colors.surface }]}>
        <Text variant="labelMedium" style={{ color: theme.colors.primary }}>
          {s.tour.step(number, total)}
        </Text>
        <Text variant="titleMedium" style={styles.title}>
          {step.title}
        </Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          {step.text}
        </Text>
        <View style={styles.actions}>
          {!last && <Button onPress={onSkip}>{s.tour.skip}</Button>}
          <View style={styles.flex} />
          {tap ? (
            <Text variant="labelLarge" style={{ color: theme.colors.primary }}>
              {s.tour.tapHint}
            </Text>
          ) : (
            <Button mode="contained" onPress={onNext}>
              {number === 1 ? s.tour.start : last ? s.tour.finish : s.tour.next}
            </Button>
          )}
        </View>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shade: { position: 'absolute', backgroundColor: DIM },
  ring: { position: 'absolute', borderWidth: 2, borderRadius: 14 },
  card: { position: 'absolute', borderRadius: 20, padding: 20, gap: 6 },
  title: { fontWeight: '700' },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 10, minHeight: 40 },
});
