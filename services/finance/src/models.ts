import { DataTypes, Model, type InferAttributes, type InferCreationAttributes } from 'sequelize';

import { sequelize } from './db.js';

/**
 * Colunas de sincronização (ver SPEC): updatedAt = hora da alteração no aparelho,
 * serverUpdatedAt = hora em que o servidor gravou, deletedAt = exclusão lógica.
 */
export class Category extends Model<InferAttributes<Category>, InferCreationAttributes<Category>> {
  declare id: string;
  declare userId: string;
  declare name: string;
  declare type: 'income' | 'expense';
  declare color: string;
  declare icon: string;
  declare archived: boolean;
  declare createdAt: Date;
  declare updatedAt: Date;
  declare serverUpdatedAt: Date;
  declare deletedAt: Date | null;
}

Category.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    userId: { type: DataTypes.CHAR(36), allowNull: false },
    name: { type: DataTypes.STRING(60), allowNull: false },
    type: { type: DataTypes.ENUM('income', 'expense'), allowNull: false },
    color: { type: DataTypes.STRING(9), allowNull: false },
    icon: { type: DataTypes.STRING(60), allowNull: false },
    archived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    createdAt: { type: DataTypes.DATE(3), allowNull: false },
    updatedAt: { type: DataTypes.DATE(3), allowNull: false },
    serverUpdatedAt: { type: DataTypes.DATE(3), allowNull: false },
    deletedAt: { type: DataTypes.DATE(3), allowNull: true },
  },
  { sequelize, tableName: 'categories', timestamps: false },
);
