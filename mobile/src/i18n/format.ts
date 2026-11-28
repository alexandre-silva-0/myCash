import type { LanguageCode } from '@/domain/types';

import type { Dict } from './locales/pt';

/**
 * Formatação por idioma e moeda. Valores continuam guardados em "centavos"
 * (valor × 100) em qualquer moeda; moedas sem centavos (iene, guarani...) só
 * exibem e aceitam números inteiros.
 */
export const CURRENCIES = ['BRL', 'USD', 'EUR', 'GBP', 'ARS', 'MXN', 'CLP', 'COP', 'PEN', 'PYG', 'UYU', 'JPY', 'CHF'] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

const ZERO_DECIMALS = new Set<string>(['CLP', 'COP', 'PYG', 'JPY']);

export const LOCALES: Record<LanguageCode, string> = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };

export function isCurrency(v: unknown): v is CurrencyCode {
  return CURRENCIES.includes(v as CurrencyCode);
}

export function currencyDigits(currency: string): number {
  return ZERO_DECIMALS.has(currency) ? 0 : 2;
}

const capitalize = (s: string, locale: string) => (s ? s[0]!.toLocaleUpperCase(locale) + s.slice(1) : s);
const noDots = (s: string) => s.replace(/\./g, '');
const pad = (n: number) => String(n).padStart(2, '0');

/** Data local "AAAA-MM-DD" -> Date ao meio-dia UTC (sem efeito de fuso na formatação). */
const utcDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d ?? 1, 12));
};

export type DateOrder = 'dmy' | 'mdy';

/**
 * Formato de moeda com o símbolo curto ("¥", "$", "R$") em vez do código ("JPY", "US$").
 * Se o motor de Intl do aparelho não aceitar `narrowSymbol`, usa o símbolo padrão.
 */
function currencyFormat(locale: string, currency: string, digits: number): Intl.NumberFormat {
  const opts = { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits } as const;
  try {
    return new Intl.NumberFormat(locale, { ...opts, currencyDisplay: 'narrowSymbol' });
  } catch {
    return new Intl.NumberFormat(locale, opts);
  }
}

export function makeFormatters(lang: LanguageCode, currency: string, s: Dict) {
  const locale = LOCALES[lang];
  const digits = currencyDigits(currency);
  const money = currencyFormat(locale, currency, digits);
  const money0 = currencyFormat(locale, currency, 0);
  const num1 = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const symbol = money0.format(0).replace(/[\d\s.,  -]/g, '');
  const monthLong = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const monthShort = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
  const dayMonth = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const weekdayDay = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const weekdayDayYear = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const numericDate = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });
  const dateOrder: DateOrder = lang === 'en' ? 'mdy' : 'dmy';

  return {
    locale,
    currency,
    /** Casas decimais da moeda (0 ou 2). */
    digits,
    /** Símbolo da moeda: "R$", "$", "€", "¥"... */
    symbol,
    dateOrder,

    /** Valor em centavos -> "R$ 1.234,56" / "$1,234.56". */
    money: (cents: number) => money.format(cents / 100),

    /** Rótulo curto para eixos de gráfico: "R$ 1,2 mil" / "$1.2k". */
    moneyCompact(cents: number) {
      const v = cents / 100;
      const abs = Math.abs(v);
      if (abs < 1000) return money0.format(Math.round(v));
      const [n, suffix] = abs >= 1_000_000 ? [v / 1_000_000, s.compact.million] : [v / 1000, s.compact.thousand];
      return lang === 'en' ? `${symbol}${num1.format(n)}${suffix}` : `${symbol} ${num1.format(n)} ${suffix}`;
    },

    /** "2026-11" -> "Novembro de 2026" / "November 2026". */
    month: (competence: string) => capitalize(monthLong.format(utcDate(`${competence}-15`)), locale),

    /** Rótulo de coluna: "nov"; janeiro leva o ano numa segunda linha ("jan\n27"). */
    monthShort(month: string) {
      const label = noDots(monthShort.format(utcDate(`${month}-15`))).toLocaleLowerCase(locale);
      return month.endsWith('-01') ? `${label}\n${month.slice(2, 4)}` : label;
    },

    /** Título de grupo: "Hoje", "Ontem", "Sáb, 14 de nov". */
    dayLabel(iso: string, todayIso: string, yesterdayIso: string) {
      if (iso === todayIso) return s.common.today;
      if (iso === yesterdayIso) return s.common.yesterday;
      const fmt = iso.slice(0, 4) === todayIso.slice(0, 4) ? weekdayDay : weekdayDayYear;
      return capitalize(noDots(fmt.format(utcDate(iso))), locale);
    },

    /** "14 nov" / "Nov 14". */
    shortDate: (iso: string) => noDots(dayMonth.format(utcDate(iso))).replace(' de ', ' '),

    /** "28/11/2026" / "11/28/2026". */
    date: (iso: string) => numericDate.format(utcDate(iso)),

    time: (d: Date) => time.format(d),

    /** Minutos -> "12h30" / "12h 30m". */
    hours(minutes: number) {
      const h = Math.floor(minutes / 60);
      const m = minutes % 60;
      if (m === 0) return `${h}h`;
      return lang === 'en' ? `${h}h ${m}m` : `${h}h${pad(m)}`;
    },
  };
}

export type Formatters = ReturnType<typeof makeFormatters>;

/** "12h30", "12:30", "12h", "12,5", "12.5", "12" -> minutos (ou null se inválido). */
export function parseHours(text: string): number | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, '');
  if (!t) return null;
  let m = /^(\d{1,4})(?:h|:)(\d{1,2})m?$/.exec(t);
  if (m) {
    const min = Number(m[2]);
    return min < 60 ? Number(m[1]) * 60 + min : null;
  }
  m = /^(\d{1,4})h?$/.exec(t);
  if (m) return Number(m[1]) * 60;
  m = /^(\d{1,4})[.,](\d{1,2})h?$/.exec(t);
  if (m) return Math.round(Number(`${m[1]}.${m[2]}`) * 60);
  return null;
}

/** Texto de data digitado (dd/mm/aaaa ou mm/dd/aaaa) -> "AAAA-MM-DD" (ou null). */
export function parseDate(text: string, order: DateOrder): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const [d, mo] = order === 'dmy' ? [Number(m[1]), Number(m[2])] : [Number(m[2]), Number(m[1])];
  const y = Number(m[3]);
  const days = new Date(y, mo, 0).getDate();
  if (mo < 1 || mo > 12 || d < 1 || d > days) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

export function toDateText(iso: string, order: DateOrder): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return order === 'dmy' ? `${d}/${m}/${y}` : `${m}/${d}/${y}`;
}

/** Máscara enquanto digita: "28112026" -> "28/11/2026". */
export function maskDate(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}
