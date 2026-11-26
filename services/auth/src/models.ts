import { initOutbox } from '@mycash/shared';
import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
} from 'sequelize';

import { sequelize } from './db.js';

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: string;
  declare name: string;
  declare email: string;
  declare passwordHash: string | null;
  declare googleId: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  toPublic() {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      hasPassword: this.passwordHash !== null,
      hasGoogle: this.googleId !== null,
      createdAt: this.createdAt,
    };
  }
}

User.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    name: { type: DataTypes.STRING(100), allowNull: false },
    email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    passwordHash: { type: DataTypes.STRING(255), allowNull: true },
    googleId: { type: DataTypes.STRING(64), allowNull: true, unique: true },
    createdAt: DataTypes.DATE(3),
    updatedAt: DataTypes.DATE(3),
  },
  { sequelize, tableName: 'users' },
);

export class RefreshToken extends Model<InferAttributes<RefreshToken>, InferCreationAttributes<RefreshToken>> {
  declare id: string;
  declare userId: string;
  declare tokenHash: string;
  declare deviceName: string | null;
  declare expiresAt: Date;
  declare revokedAt: Date | null;
  declare replacedBy: string | null;
  declare createdAt: CreationOptional<Date>;
}

RefreshToken.init(
  {
    id: { type: DataTypes.CHAR(36), primaryKey: true },
    userId: { type: DataTypes.CHAR(36), allowNull: false },
    tokenHash: { type: DataTypes.CHAR(64), allowNull: false },
    deviceName: { type: DataTypes.STRING(100), allowNull: true },
    expiresAt: { type: DataTypes.DATE(3), allowNull: false },
    revokedAt: { type: DataTypes.DATE(3), allowNull: true },
    replacedBy: { type: DataTypes.CHAR(36), allowNull: true },
    createdAt: DataTypes.DATE(3),
  },
  { sequelize, tableName: 'refresh_tokens', updatedAt: false },
);

initOutbox(sequelize);
