import { outboxMigration, type Migration } from '@mycash/shared';
import { DataTypes } from 'sequelize';

export const migrations: Migration[] = [
  outboxMigration,
  {
    name: '001-users',
    up: async ({ context: qi }) => {
      await qi.createTable('users', {
        id: { type: DataTypes.CHAR(36), primaryKey: true },
        name: { type: DataTypes.STRING(100), allowNull: false },
        email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
        password_hash: { type: DataTypes.STRING(255), allowNull: true },
        google_id: { type: DataTypes.STRING(64), allowNull: true, unique: true },
        created_at: { type: DataTypes.DATE(3), allowNull: false },
        updated_at: { type: DataTypes.DATE(3), allowNull: false },
      });
    },
    down: async ({ context: qi }) => qi.dropTable('users'),
  },
  {
    name: '002-refresh-tokens',
    up: async ({ context: qi }) => {
      await qi.createTable('refresh_tokens', {
        id: { type: DataTypes.CHAR(36), primaryKey: true },
        user_id: {
          type: DataTypes.CHAR(36),
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE',
        },
        token_hash: { type: DataTypes.CHAR(64), allowNull: false },
        device_name: { type: DataTypes.STRING(100), allowNull: true },
        expires_at: { type: DataTypes.DATE(3), allowNull: false },
        revoked_at: { type: DataTypes.DATE(3), allowNull: true },
        replaced_by: { type: DataTypes.CHAR(36), allowNull: true },
        created_at: { type: DataTypes.DATE(3), allowNull: false },
      });
      await qi.addIndex('refresh_tokens', ['user_id']);
    },
    down: async ({ context: qi }) => qi.dropTable('refresh_tokens'),
  },
];
