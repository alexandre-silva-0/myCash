import { DataTypes, type ModelStatic, type Model } from 'sequelize';

import { sequelize } from '../db.js';
import { SYNC_TABLES, type SyncTable } from './tables.js';

export type SyncModel = ModelStatic<Model>;

function defineSyncModel(t: SyncTable): SyncModel {
  return sequelize.define(
    t.key,
    {
      id: { type: DataTypes.CHAR(36), primaryKey: true },
      userId: { type: DataTypes.CHAR(36), allowNull: false },
      ...t.attributes,
      createdAt: { type: DataTypes.DATE(3), allowNull: false },
      updatedAt: { type: DataTypes.DATE(3), allowNull: false },
      deletedAt: { type: DataTypes.DATE(3), allowNull: true },
      serverUpdatedAt: { type: DataTypes.DATE(3), allowNull: false },
      serverVersion: { type: DataTypes.BIGINT, allowNull: false },
    },
    { tableName: t.table, timestamps: false },
  );
}

export const syncModels: Record<string, SyncModel> = Object.fromEntries(
  SYNC_TABLES.map((t) => [t.key, defineSyncModel(t)]),
);

export const Categories = syncModels.categories!;
