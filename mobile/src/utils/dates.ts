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

export function yesterdayIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toIsoDate(d);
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

/**
 * Mês de competência com dia de fechamento: até o dia do fechamento conta para o próprio
 * mês; depois dele, para o seguinte. Fechamento dia 5: 05/12 -> dezembro, 06/12 -> janeiro.
 * Sem fechamento (null), é o mês da data.
 */
export function closingMonthOf(isoDate: string, closingDay: number | null): string {
  const month = monthOf(isoDate);
  if (!closingDay) return month;
  return dayOf(isoDate) > Math.min(closingDay, daysInMonth(month)) ? addMonths(month, 1) : month;
}

/** Primeiro e último dia do período de um mês com fechamento: dezembro, dia 5 -> 06/11 a 05/12. */
export function closingPeriod(month: string, closingDay: number): { start: string; end: string } {
  const prev = addMonths(month, -1);
  const prevEnd = Math.min(closingDay, daysInMonth(prev));
  const start = prevEnd >= daysInMonth(prev) ? `${month}-01` : dateInMonth(prev, prevEnd + 1);
  return { start, end: dateInMonth(month, closingDay) };
}
