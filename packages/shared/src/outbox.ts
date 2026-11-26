import {
  DataTypes,
  Model,
  Op,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
  type Transaction,
} from 'sequelize';

import type { EventBus } from './event-bus.js';
import type { EventName, EventPayloads } from './events.js';
import type { Logger } from './logger.js';
import type { Migration } from './migrations.js';

/**
 * Padrão outbox: o evento é gravado na mesma transação da mudança de dados
 * e um relay publica no RabbitMQ depois. Assim nenhum evento se perde se o
 * RabbitMQ estiver fora do ar no momento da operação.
 */
export class OutboxEvent extends Model<InferAttributes<OutboxEvent>, InferCreationAttributes<OutboxEvent>> {
  declare id: CreationOptional<number>;
  declare event: EventName;
  declare payload: unknown;
  declare attempts: CreationOptional<number>;
  declare publishedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
}

export function initOutbox(sequelize: Sequelize): void {
  OutboxEvent.init(
    {
      id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
      event: { type: DataTypes.STRING(100), allowNull: false },
      payload: { type: DataTypes.JSON, allowNull: false },
      attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      publishedAt: { type: DataTypes.DATE(3), allowNull: true },
      createdAt: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'outbox_events', updatedAt: false },
  );
}

export const outboxMigration: Migration = {
  name: '000-outbox-events',
  up: async ({ context: qi }) => {
    await qi.createTable('outbox_events', {
      id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
      event: { type: DataTypes.STRING(100), allowNull: false },
      payload: { type: DataTypes.JSON, allowNull: false },
      attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      published_at: { type: DataTypes.DATE(3), allowNull: true },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
    });
    await qi.addIndex('outbox_events', ['published_at', 'id']);
  },
  down: async ({ context: qi }) => qi.dropTable('outbox_events'),
};

export async function enqueueEvent<E extends EventName>(
  event: E,
  payload: EventPayloads[E],
  transaction: Transaction,
): Promise<void> {
  await OutboxEvent.create({ event, payload, publishedAt: null }, { transaction });
}

/** Publica periodicamente os eventos pendentes, em ordem. */
export function startOutboxRelay(bus: EventBus, log: Logger, intervalMs = 2000): () => void {
  let running = false;
  const tick = async () => {
    if (running || !bus.connected) return;
    running = true;
    try {
      const pending = await OutboxEvent.findAll({
        where: { publishedAt: { [Op.is]: null } },
        order: [['id', 'ASC']],
        limit: 50,
      });
      for (const row of pending) {
        try {
          await bus.publish(row.event, row.payload as never);
          await row.update({ publishedAt: new Date(), attempts: row.attempts + 1 });
        } catch (err) {
          await row.update({ attempts: row.attempts + 1 });
          log.warn(`falha ao publicar ${row.event} #${row.id}: ${(err as Error).message}`);
          break; // mantém a ordem: tenta de novo no próximo ciclo
        }
      }
    } catch {
      // banco fora do ar: tenta no próximo ciclo
    } finally {
      running = false;
    }
  };
  const timer = setInterval(() => void tick(), intervalMs);
  return () => clearInterval(timer);
}
