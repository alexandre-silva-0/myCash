import { DataTypes, type ModelAttributes } from 'sequelize';
import { z } from 'zod';

/**
 * Tabelas sincronizáveis. Cada uma é descrita uma vez aqui: colunas (Sequelize)
 * e validação do que chega do app (Zod). As colunas de sincronização
 * (id, userId, createdAt, updatedAt, deletedAt, serverVersion...) são comuns e
 * adicionadas em models.ts.
 *
 * `key` é o nome usado no JSON da API e no SQLite do app; `table` é o nome no MySQL.
 */
export interface SyncTable {
  key: string;
  table: string;
  attributes: ModelAttributes;
  schema: z.ZodObject;
  booleans: string[];
}

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês no formato AAAA-MM');
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data no formato AAAA-MM-DD');
const id = z.uuid();
const cents = z.number().int().min(0).max(2_000_000_000);
const color = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const text = (max: number) => z.string().trim().min(1).max(max);

const STR = (n: number) => DataTypes.STRING(n);
const UUID = DataTypes.CHAR(36);
const MONTH = DataTypes.CHAR(7);

export const SYNC_TABLES: SyncTable[] = [
  {
    key: 'categories',
    table: 'categories',
    attributes: {
      name: { type: STR(60), allowNull: false },
      type: { type: DataTypes.ENUM('income', 'expense'), allowNull: false },
      color: { type: STR(9), allowNull: false },
      icon: { type: STR(60), allowNull: false },
      archived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    schema: z.object({
      name: text(60),
      type: z.enum(['income', 'expense']),
      color,
      icon: z.string().max(60),
      archived: z.boolean(),
    }),
    booleans: ['archived'],
  },
  {
    key: 'recurringRules',
    table: 'recurring_rules',
    attributes: {
      type: { type: DataTypes.ENUM('income', 'expense'), allowNull: false },
      description: { type: STR(120), allowNull: false },
      amountCents: { type: DataTypes.INTEGER, allowNull: false },
      categoryId: { type: UUID, allowNull: true },
      dayOfMonth: { type: DataTypes.TINYINT, allowNull: false },
      startMonth: { type: MONTH, allowNull: false },
      endMonth: { type: MONTH, allowNull: true },
      active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    schema: z.object({
      type: z.enum(['income', 'expense']),
      description: text(120),
      amountCents: cents,
      categoryId: id.nullable(),
      dayOfMonth: z.number().int().min(1).max(31),
      startMonth: month,
      endMonth: month.nullable(),
      active: z.boolean(),
    }),
    booleans: ['active'],
  },
  {
    key: 'transactions',
    table: 'transactions',
    attributes: {
      type: { type: DataTypes.ENUM('income', 'expense'), allowNull: false },
      kind: { type: DataTypes.ENUM('fixed', 'variable', 'income'), allowNull: false },
      description: { type: STR(120), allowNull: false },
      amountCents: { type: DataTypes.INTEGER, allowNull: false },
      categoryId: { type: UUID, allowNull: true },
      date: { type: DataTypes.DATEONLY, allowNull: false },
      competenceMonth: { type: MONTH, allowNull: false },
      paid: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      notes: { type: STR(500), allowNull: true },
      recurringId: { type: UUID, allowNull: true },
      installmentGroupId: { type: UUID, allowNull: true },
      installmentNumber: { type: DataTypes.SMALLINT, allowNull: true },
      installmentTotal: { type: DataTypes.SMALLINT, allowNull: true },
      workedMinutes: { type: DataTypes.INTEGER, allowNull: true },
      hourlyRateCents: { type: DataTypes.INTEGER, allowNull: true },
    },
    schema: z.object({
      type: z.enum(['income', 'expense']),
      kind: z.enum(['fixed', 'variable', 'income']),
      description: text(120),
      amountCents: cents,
      categoryId: id.nullable(),
      date: day,
      competenceMonth: month,
      paid: z.boolean(),
      notes: z.string().max(500).nullable(),
      recurringId: id.nullable(),
      installmentGroupId: id.nullable(),
      installmentNumber: z.number().int().min(1).max(999).nullable(),
      installmentTotal: z.number().int().min(1).max(999).nullable(),
      // Receita por hora: minutos trabalhados e valor da hora usado. Opcionais: versões
      // antigas do app não enviam estes campos.
      workedMinutes: z.number().int().min(1).max(1_000_000).nullable().optional(),
      hourlyRateCents: cents.nullable().optional(),
    }),
    booleans: ['paid'],
  },
  {
    // Preferências da conta: um registro por usuário (id derivado do usuário no app).
    key: 'preferences',
    table: 'user_preferences',
    attributes: {
      currency: { type: DataTypes.CHAR(3), allowNull: false },
      language: { type: STR(5), allowNull: true },
      hourlyRateCents: { type: DataTypes.INTEGER, allowNull: true },
      salaryCents: { type: DataTypes.INTEGER, allowNull: true },
      salaryDay: { type: DataTypes.TINYINT, allowNull: true },
      salaryRuleId: { type: UUID, allowNull: true },
      closingDay: { type: DataTypes.TINYINT, allowNull: true },
    },
    schema: z.object({
      currency: z.string().regex(/^[A-Z]{3}$/),
      // null = idioma do aparelho
      language: z.enum(['pt', 'en', 'es']).nullable(),
      hourlyRateCents: cents.nullable(),
      salaryCents: cents.nullable(),
      salaryDay: z.number().int().min(1).max(31).nullable(),
      salaryRuleId: id.nullable(),
      // Dia de fechamento da receita por hora (null = mês do calendário). Opcional:
      // versões antigas do app não enviam.
      closingDay: z.number().int().min(1).max(31).nullable().optional(),
    }),
    booleans: [],
  },
  {
    key: 'budgets',
    table: 'budgets',
    attributes: {
      categoryId: { type: UUID, allowNull: false },
      amountCents: { type: DataTypes.INTEGER, allowNull: false },
      month: { type: MONTH, allowNull: true },
    },
    schema: z.object({ categoryId: id, amountCents: cents, month: month.nullable() }),
    booleans: [],
  },
  {
    key: 'goals',
    table: 'goals',
    attributes: {
      name: { type: STR(80), allowNull: false },
      targetCents: { type: DataTypes.INTEGER, allowNull: false },
      deadline: { type: DataTypes.DATEONLY, allowNull: true },
      color: { type: STR(9), allowNull: false },
    },
    schema: z.object({ name: text(80), targetCents: cents, deadline: day.nullable(), color }),
    booleans: [],
  },
  {
    key: 'goalContributions',
    table: 'goal_contributions',
    attributes: {
      goalId: { type: UUID, allowNull: false },
      // negativo = retirada
      amountCents: { type: DataTypes.INTEGER, allowNull: false },
      date: { type: DataTypes.DATEONLY, allowNull: false },
      note: { type: STR(200), allowNull: true },
    },
    schema: z.object({
      goalId: id,
      amountCents: z.number().int().min(-2_000_000_000).max(2_000_000_000),
      date: day,
      note: z.string().max(200).nullable(),
    }),
    booleans: [],
  },
];

/** Campos comuns que o app envia em todo registro. */
export const syncEnvelope = z.object({
  id,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().nullable(),
});
