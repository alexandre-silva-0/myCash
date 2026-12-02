import type { Migration } from '@mycash/shared';
import { DataTypes } from 'sequelize';

/** Colunas comuns a toda tabela sincronizável. */
const syncColumns = () => ({
  created_at: { type: DataTypes.DATE(3), allowNull: false },
  updated_at: { type: DataTypes.DATE(3), allowNull: false },
  deleted_at: { type: DataTypes.DATE(3), allowNull: true },
  server_updated_at: { type: DataTypes.DATE(3), allowNull: false },
  server_version: { type: DataTypes.BIGINT, allowNull: false },
});

const base = () => ({
  id: { type: DataTypes.CHAR(36), primaryKey: true },
  user_id: { type: DataTypes.CHAR(36), allowNull: false },
});

export const migrations: Migration[] = [
  {
    name: '001-categories',
    up: async ({ context: qi }) => {
      await qi.createTable('categories', {
        id: { type: DataTypes.CHAR(36), primaryKey: true },
        user_id: { type: DataTypes.CHAR(36), allowNull: false },
        name: { type: DataTypes.STRING(60), allowNull: false },
        type: { type: DataTypes.ENUM('income', 'expense'), allowNull: false },
        color: { type: DataTypes.STRING(9), allowNull: false },
        icon: { type: DataTypes.STRING(60), allowNull: false },
        archived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        created_at: { type: DataTypes.DATE(3), allowNull: false },
        updated_at: { type: DataTypes.DATE(3), allowNull: false },
        server_updated_at: { type: DataTypes.DATE(3), allowNull: false },
        deleted_at: { type: DataTypes.DATE(3), allowNull: true },
      });
      await qi.addIndex('categories', ['user_id', 'server_updated_at']);
    },
    down: async ({ context: qi }) => qi.dropTable('categories'),
  },
  {
    name: '002-sync-versions',
    up: async ({ context: qi }) => {
      await qi.createTable('user_sync_state', {
        user_id: { type: DataTypes.CHAR(36), primaryKey: true },
        version: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      });
      await qi.addColumn('categories', 'server_version', { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 });
      await qi.removeIndex('categories', ['user_id', 'server_updated_at']);
      await qi.addIndex('categories', ['user_id', 'server_version']);
    },
    down: async ({ context: qi }) => {
      await qi.removeIndex('categories', ['user_id', 'server_version']);
      await qi.removeColumn('categories', 'server_version');
      await qi.dropTable('user_sync_state');
    },
  },
  {
    name: '003-finance-tables',
    up: async ({ context: qi }) => {
      await qi.createTable('recurring_rules', {
        ...base(),
        type: { type: DataTypes.ENUM('income', 'expense'), allowNull: false },
        description: { type: DataTypes.STRING(120), allowNull: false },
        amount_cents: { type: DataTypes.INTEGER, allowNull: false },
        category_id: { type: DataTypes.CHAR(36), allowNull: true },
        day_of_month: { type: DataTypes.TINYINT, allowNull: false },
        start_month: { type: DataTypes.CHAR(7), allowNull: false },
        end_month: { type: DataTypes.CHAR(7), allowNull: true },
        active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        ...syncColumns(),
      });

      await qi.createTable('transactions', {
        ...base(),
        type: { type: DataTypes.ENUM('income', 'expense'), allowNull: false },
        kind: { type: DataTypes.ENUM('fixed', 'variable', 'income'), allowNull: false },
        description: { type: DataTypes.STRING(120), allowNull: false },
        amount_cents: { type: DataTypes.INTEGER, allowNull: false },
        category_id: { type: DataTypes.CHAR(36), allowNull: true },
        date: { type: DataTypes.DATEONLY, allowNull: false },
        competence_month: { type: DataTypes.CHAR(7), allowNull: false },
        paid: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        notes: { type: DataTypes.STRING(500), allowNull: true },
        recurring_id: { type: DataTypes.CHAR(36), allowNull: true },
        installment_group_id: { type: DataTypes.CHAR(36), allowNull: true },
        installment_number: { type: DataTypes.SMALLINT, allowNull: true },
        installment_total: { type: DataTypes.SMALLINT, allowNull: true },
        ...syncColumns(),
      });
      await qi.addIndex('transactions', ['user_id', 'recurring_id', 'competence_month'], {
        unique: true,
        name: 'transactions_recurring_month_unique',
      });
      await qi.addIndex('transactions', ['user_id', 'competence_month']);

      await qi.createTable('budgets', {
        ...base(),
        category_id: { type: DataTypes.CHAR(36), allowNull: false },
        amount_cents: { type: DataTypes.INTEGER, allowNull: false },
        month: { type: DataTypes.CHAR(7), allowNull: true },
        ...syncColumns(),
      });

      await qi.createTable('goals', {
        ...base(),
        name: { type: DataTypes.STRING(80), allowNull: false },
        target_cents: { type: DataTypes.INTEGER, allowNull: false },
        deadline: { type: DataTypes.DATEONLY, allowNull: true },
        color: { type: DataTypes.STRING(9), allowNull: false },
        ...syncColumns(),
      });

      await qi.createTable('goal_contributions', {
        ...base(),
        goal_id: { type: DataTypes.CHAR(36), allowNull: false },
        amount_cents: { type: DataTypes.INTEGER, allowNull: false },
        date: { type: DataTypes.DATEONLY, allowNull: false },
        note: { type: DataTypes.STRING(200), allowNull: true },
        ...syncColumns(),
      });

      for (const t of ['recurring_rules', 'transactions', 'budgets', 'goals', 'goal_contributions']) {
        await qi.addIndex(t, ['user_id', 'server_version']);
      }
    },
    down: async ({ context: qi }) => {
      for (const t of ['goal_contributions', 'goals', 'budgets', 'transactions', 'recurring_rules']) {
        await qi.dropTable(t);
      }
    },
  },
  {
    // Contas excluídas: impede que um token ainda válido recrie dados depois da exclusão.
    name: '004-deleted-users',
    up: async ({ context: qi }) => {
      await qi.createTable('deleted_users', {
        user_id: { type: DataTypes.CHAR(36), primaryKey: true },
        deleted_at: { type: DataTypes.DATE(3), allowNull: false },
      });
    },
    down: async ({ context: qi }) => qi.dropTable('deleted_users'),
  },
  {
    // Receita por hora e preferências da conta (moeda, idioma, valor da hora, salário).
    name: '005-preferences-hourly',
    up: async ({ context: qi }) => {
      await qi.addColumn('transactions', 'worked_minutes', { type: DataTypes.INTEGER, allowNull: true });
      await qi.addColumn('transactions', 'hourly_rate_cents', { type: DataTypes.INTEGER, allowNull: true });
      await qi.createTable('user_preferences', {
        ...base(),
        currency: { type: DataTypes.CHAR(3), allowNull: false },
        language: { type: DataTypes.STRING(5), allowNull: true },
        hourly_rate_cents: { type: DataTypes.INTEGER, allowNull: true },
        salary_cents: { type: DataTypes.INTEGER, allowNull: true },
        salary_day: { type: DataTypes.TINYINT, allowNull: true },
        salary_rule_id: { type: DataTypes.CHAR(36), allowNull: true },
        ...syncColumns(),
      });
      await qi.addIndex('user_preferences', ['user_id', 'server_version']);
    },
    down: async ({ context: qi }) => {
      await qi.dropTable('user_preferences');
      await qi.removeColumn('transactions', 'hourly_rate_cents');
      await qi.removeColumn('transactions', 'worked_minutes');
    },
  },
  {
    // Dia de fechamento da receita por hora: depois dele, o lançamento conta para o mês seguinte.
    name: '006-preferences-closing-day',
    up: async ({ context: qi }) => {
      await qi.addColumn('user_preferences', 'closing_day', { type: DataTypes.TINYINT, allowNull: true });
    },
    down: async ({ context: qi }) => qi.removeColumn('user_preferences', 'closing_day'),
  },
];
