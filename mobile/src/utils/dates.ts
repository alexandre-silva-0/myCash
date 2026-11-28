/**
 * Datas locais como texto: dia "AAAA-MM-DD" e mês de competência "AAAA-MM".
 * Sem fuso horário: o que o usuário vê é o que é gravado.
 */

const pad = (n: number) => String(n).padStart(2, '0');

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function currentMonth(): string {
  return todayIso().slice(0, 7);
}

export function monthOf(isoDate: string): string {
  return isoDate.slice(0, 7);
}

/** "2026-11" + 3 -> "2027-02" */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

/** Dia do mês ajustado ao tamanho do mês (dia 31 em fevereiro vira 28/29). */
export function dateInMonth(month: string, day: number): string {
  return `${month}-${pad(Math.min(day, daysInMonth(month)))}`;
}

export function dayOf(isoDate: string): number {
  return Number(isoDate.slice(8, 10));
}

/** "28/11/2026" -> "2026-11-28" (ou null se inválida). */
export function parseBrDate(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(`${y}-${pad(mo)}`)) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

export function toBrDate(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** Máscara enquanto digita: "28112026" -> "28/11/2026". */
export function maskBrDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** Título de grupo na lista: "Hoje", "Ontem", "sex, 28 de nov". */
export function dayLabel(isoDate: string): string {
  const today = todayIso();
  if (isoDate === today) return 'Hoje';
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (isoDate === toIsoDate(y)) return 'Ontem';
  const [yy, mm, dd] = isoDate.split('-').map(Number);
  const d = new Date(yy, mm - 1, dd);
  const weekday = WEEKDAYS[d.getDay()]!;
  const label = `${weekday[0]!.toUpperCase()}${weekday.slice(1)}, ${dd} de ${MONTHS_SHORT[mm - 1]}`;
  return yy === new Date().getFullYear() ? label : `${label} de ${yy}`;
}

/** "2026-11" -> "nov"; janeiro leva o ano numa segunda linha ("jan" + "27") para marcar a virada. */
export function monthShortLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `jan\n${String(y).slice(2)}` : MONTHS_SHORT[m - 1]!;
}

/** "2026-11-28" -> "28 nov" */
export function shortDate(isoDate: string): string {
  const [, mm, dd] = isoDate.split('-').map(Number);
  return `${dd} ${MONTHS_SHORT[mm - 1]}`;
}
