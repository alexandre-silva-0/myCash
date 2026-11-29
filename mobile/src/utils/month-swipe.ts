import { useMemo, useState } from 'react';
import { Animated, PanResponder, Platform, type PanResponderGestureState } from 'react-native';

import { addMonths } from '@/utils/dates';

const native = Platform.OS !== 'web';

/**
 * Na web, soltar o mouse depois de arrastar ainda gera um "click" no item embaixo
 * (abriria o lançamento). Engole esse click logo após o arrasto.
 */
function swallowNextClick() {
  if (native || typeof window === 'undefined') return;
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 400);
}

/** Distância (px) ou velocidade a partir da qual o arrasto troca o mês. */
const DISTANCE = 60;
const VELOCITY = 0.5;

/**
 * Arrastar para a esquerda vai para o mês seguinte; para a direita, o anterior.
 * Funciona por cima da lista: o arrasto só é "tomado" da rolagem quando é
 * claramente horizontal, então a rolagem vertical continua normal.
 *
 * Devolve `handlers` (espalhar na View que envolve a tela) e `style`
 * (o conteúdo acompanha o dedo e entra pelo lado certo ao trocar de mês).
 */
export function useMonthSwipe(setMonth: (update: (m: string) => string) => void) {
  const [dragX] = useState(() => new Animated.Value(0));

  const responder = useMemo(() => {
    const horizontal = (_: unknown, g: PanResponderGestureState) =>
      Math.abs(g.dx) > 16 && Math.abs(g.dx) > Math.abs(g.dy) * 2;
    const settle = () => Animated.spring(dragX, { toValue: 0, useNativeDriver: native, bounciness: 0, speed: 18 }).start();

    return PanResponder.create({
      // "Capture": o pai decide antes da lista, que senão ficaria com o toque.
      onMoveShouldSetPanResponderCapture: horizontal,
      onMoveShouldSetPanResponder: horizontal,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => dragX.setValue(g.dx * 0.35),
      onPanResponderRelease: (_, g) => {
        swallowNextClick();
        const next = g.dx < -DISTANCE || (g.dx < 0 && g.vx < -VELOCITY);
        const prev = g.dx > DISTANCE || (g.dx > 0 && g.vx > VELOCITY);
        if (next || prev) {
          const dir = next ? 1 : -1;
          setMonth((m) => addMonths(m, dir));
          // O mês novo entra pelo lado oposto ao do arrasto.
          dragX.setValue(dir * 48);
        }
        settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [dragX, setMonth]);

  const style = {
    transform: [{ translateX: dragX }],
    opacity: dragX.interpolate({ inputRange: [-80, 0, 80], outputRange: [0.55, 1, 0.55], extrapolate: 'clamp' }),
  };

  return { handlers: responder.panHandlers, style };
}
