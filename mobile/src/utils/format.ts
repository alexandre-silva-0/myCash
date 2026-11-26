const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Valores são guardados em centavos (inteiro). */
export function formatMoney(cents: number): string {
  return brl.format(cents / 100);
}

export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

/** "2026-11" -> "Novembro de 2026" */
export function formatMonth(competence: string): string {
  const [y, m] = competence.split('-').map(Number);
  return `${MONTHS[m - 1]} de ${y}`;
}
