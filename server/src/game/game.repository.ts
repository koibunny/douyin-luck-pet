import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { RowDataPacket } from 'mysql2/promise';
import { getConnection } from '../lib/db';
import { requireDatabaseInitialization } from '../lib/database-initialization';
import type { ActionInput, GameState } from '../card-data/card-data.types';
import { applyAction } from './game-engine';

interface AccountRow extends RowDataPacket { state_json: GameState | string | null; }
export interface Receipt { success: true; sessionId?: string; }
interface ReceiptRow extends RowDataPacket { result_json: Receipt | string; }
function decode<T>(value: T | string): T { return typeof value === 'string' ? JSON.parse(value) as T : value; }
@Injectable()
export class GameRepository {
  private guard() { requireDatabaseInitialization(['001_create_database.sql', '010_pet_schema.sql']); }
  async read(owner: string): Promise<GameState | null> {
    this.guard();
    const pool = await getConnection();
    const [rows] = await pool.execute<AccountRow[]>('SELECT state_json FROM pet_accounts WHERE owner_hash = ? LIMIT 1', [owner]);
    return rows[0]?.state_json ? decode(rows[0].state_json) : null;
  }
  async apply(owner: string, input: ActionInput, approvedName?: string): Promise<Receipt> {
    if ((input.action === 'rename' || ((input.action === 'adopt' || input.action === 'switch') && input.name !== undefined)) && (approvedName === undefined || input.name !== approvedName)) throw new BadRequestException('名字尚未完成安全检测，请重试');
    this.guard();
    const pool = await getConnection();
    for (let attempt = 0; attempt < 2; attempt++) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        await connection.execute('INSERT IGNORE INTO pet_accounts (owner_hash, state_json) VALUES (?, NULL)', [owner]);
        const [rows] = await connection.execute<AccountRow[]>('SELECT state_json FROM pet_accounts WHERE owner_hash = ? FOR UPDATE', [owner]);
        const [receipts] = await connection.execute<ReceiptRow[]>('SELECT result_json FROM pet_operations WHERE owner_hash = ? AND operation_id = ? LIMIT 1', [owner, input.operationId]);
        if (receipts[0]) { await connection.commit(); return decode(receipts[0].result_json); }
        const current = rows[0]?.state_json ? decode(rows[0].state_json) : null;
        const next = applyAction(current, input, Date.now());
        const receipt: Receipt = { success: true, ...(next.sessionId ? { sessionId: next.sessionId } : {}) };
        await connection.execute('UPDATE pet_accounts SET state_json = ?, revision = revision + 1 WHERE owner_hash = ?', [JSON.stringify(next.state), owner]);
        await connection.execute('INSERT INTO pet_operations (owner_hash, operation_id, action_name, result_json) VALUES (?, ?, ?, ?)', [owner, input.operationId, input.action, JSON.stringify(receipt)]);
        await connection.commit();
        console.log('[pet-store] committed', { action: input.action, operationId: input.operationId });
        return receipt;
      } catch (error) {
        await connection.rollback();
        const code = (error as { code?: string }).code;
        if (code === 'ER_LOCK_DEADLOCK' && attempt === 0) continue;
        throw error;
      } finally { connection.release(); }
    }
    throw new ServiceUnavailableException('存档正在同步，请稍后重试');
  }
}
