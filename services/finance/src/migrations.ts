import type { Migration } from '@mycash/shared';
import { DataTypes } from 'sequelize';

/** Colunas comuns a toda tabela sincronizável. */
const syncColumns = {
  created_at: { type: DataTypes.DATE(3), allowNull: false },
  updated_at: { type: DataTypes.DATE(3), allowNull: false },
  server_updated_at: { type: DataTypes.DATE(3), allowNull: false },
  deleted_at: { type: DataTypes.DATE(3), allowNull: true },
};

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
        ...syncColumns,
      });
      await qi.addIndex('categories', ['user_id', 'server_updated_at']);
    },
    down: async ({ context: qi }) => qi.dropTable('categories'),
  },
];
