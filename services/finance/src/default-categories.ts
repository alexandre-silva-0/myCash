/** Categorias criadas para todo usuário novo. Ícones: MaterialCommunityIcons. */
export const DEFAULT_CATEGORIES: Array<{ name: string; type: 'income' | 'expense'; color: string; icon: string }> = [
  { name: 'Moradia', type: 'expense', color: '#6366F1', icon: 'home-outline' },
  { name: 'Alimentação', type: 'expense', color: '#F97316', icon: 'food-outline' },
  { name: 'Transporte', type: 'expense', color: '#0EA5E9', icon: 'car-outline' },
  { name: 'Saúde', type: 'expense', color: '#EF4444', icon: 'heart-pulse' },
  { name: 'Lazer', type: 'expense', color: '#A855F7', icon: 'gamepad-variant-outline' },
  { name: 'Educação', type: 'expense', color: '#14B8A6', icon: 'school-outline' },
  { name: 'Assinaturas', type: 'expense', color: '#EC4899', icon: 'repeat' },
  { name: 'Outros', type: 'expense', color: '#64748B', icon: 'dots-horizontal' },
  { name: 'Salário', type: 'income', color: '#16A34A', icon: 'cash' },
  { name: 'Freelance', type: 'income', color: '#22C55E', icon: 'briefcase-outline' },
  { name: 'Outros', type: 'income', color: '#84CC16', icon: 'dots-horizontal' },
];
