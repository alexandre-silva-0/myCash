/** Idiomas do app (o nome das categorias padrão segue o idioma de quem cria a conta). */
export type Language = 'pt' | 'en' | 'es';

export const LANGUAGES: Language[] = ['pt', 'en', 'es'];

export function parseLanguage(v: unknown): Language {
  return LANGUAGES.includes(v as Language) ? (v as Language) : 'pt';
}

type Def = { name: Record<Language, string>; type: 'income' | 'expense'; color: string; icon: string };

/** Categorias criadas para todo usuário novo. Ícones: MaterialCommunityIcons. */
const DEFS: Def[] = [
  { name: { pt: 'Moradia', en: 'Housing', es: 'Vivienda' }, type: 'expense', color: '#6366F1', icon: 'home-outline' },
  { name: { pt: 'Alimentação', en: 'Food', es: 'Alimentación' }, type: 'expense', color: '#F97316', icon: 'food-outline' },
  { name: { pt: 'Transporte', en: 'Transport', es: 'Transporte' }, type: 'expense', color: '#0EA5E9', icon: 'car-outline' },
  { name: { pt: 'Saúde', en: 'Health', es: 'Salud' }, type: 'expense', color: '#EF4444', icon: 'heart-pulse' },
  { name: { pt: 'Lazer', en: 'Leisure', es: 'Ocio' }, type: 'expense', color: '#A855F7', icon: 'gamepad-variant-outline' },
  { name: { pt: 'Educação', en: 'Education', es: 'Educación' }, type: 'expense', color: '#14B8A6', icon: 'school-outline' },
  { name: { pt: 'Assinaturas', en: 'Subscriptions', es: 'Suscripciones' }, type: 'expense', color: '#EC4899', icon: 'repeat' },
  { name: { pt: 'Outros', en: 'Other', es: 'Otros' }, type: 'expense', color: '#64748B', icon: 'dots-horizontal' },
  { name: { pt: 'Salário', en: 'Salary', es: 'Salario' }, type: 'income', color: '#16A34A', icon: 'cash' },
  { name: { pt: 'Freelance', en: 'Freelance', es: 'Freelance' }, type: 'income', color: '#22C55E', icon: 'briefcase-outline' },
  { name: { pt: 'Outros', en: 'Other', es: 'Otros' }, type: 'income', color: '#84CC16', icon: 'dots-horizontal' },
];

export function defaultCategories(lang: Language) {
  return DEFS.map((d) => ({ name: d.name[lang], type: d.type, color: d.color, icon: d.icon }));
}
