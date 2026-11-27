import { QueryTypes, type Transaction } from 'sequelize';

import { sequelize } from '../db.js';

/**
 * Contador de versão por usuário. Toda gravação recebe a próxima versão; o app
 * pede "tudo depois da versão X". O SELECT ... FOR UPDATE serializa as escritas
 * do mesmo usuário, então versões nunca são confirmadas fora de ordem — algo que
 * um timestamp do servidor não garante.
 */
export class VersionAllocator {
  private constructor(
    private readonly userId: string,
    private current: number,
    private readonly transaction: Transaction,
  ) {}

  static async lock(userId: string, transaction: Transaction): Promise<VersionAllocator> {
    await sequelize.query(
      'INSERT INTO user_sync_state (user_id, version) VALUES (?, 0) ON DUPLICATE KEY UPDATE user_id = user_id',
      { replacements: [userId], transaction },
    );
    const [row] = await sequelize.query<{ version: number | string }>(
      'SELECT version FROM user_sync_state WHERE user_id = ? FOR UPDATE',
      { replacements: [userId], type: QueryTypes.SELECT, transaction },
    );
    return new VersionAllocator(userId, Number(row?.version ?? 0), transaction);
  }

  get value(): number {
    return this.current;
  }

  next(): number {
    this.current += 1;
    return this.current;
  }

  async save(): Promise<void> {
    await sequelize.query('UPDATE user_sync_state SET version = ? WHERE user_id = ?', {
      replacements: [this.current, this.userId],
      transaction: this.transaction,
    });
  }
}

export async function currentVersion(userId: string): Promise<number> {
  const [row] = await sequelize.query<{ version: number | string }>(
    'SELECT version FROM user_sync_state WHERE user_id = ?',
    { replacements: [userId], type: QueryTypes.SELECT },
  );
  return Number(row?.version ?? 0);
}
