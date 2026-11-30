import pg from 'pg';
import type { Logger } from './logger.ts';

type Row = Record<string, unknown>;

export type Queries = {
  query(text: string, params?: unknown[]): Promise<pg.QueryResult>;
  one<T extends Row>(text: string, params?: unknown[]): Promise<T | null>;
  many<T extends Row>(text: string, params?: unknown[]): Promise<T[]>;
};

export type Db = Queries & {
  transaction<T>(work: (tx: Queries) => Promise<T>): Promise<T>;
  end(): Promise<void>;
};

function queries(client: pg.Pool | pg.PoolClient): Queries {
  return {
    query: (text, params) => client.query(text, params),
    async one<T extends Row>(text: string, params?: unknown[]) {
      const { rows } = await client.query<T>(text, params);
      if (rows.length > 1) throw new Error(`Expected at most one row, got ${rows.length}`);
      return rows[0] ?? null;
    },
    async many<T extends Row>(text: string, params?: unknown[]) {
      const { rows } = await client.query<T>(text, params);
      return rows;
    },
  };
}

export function createDb(connectionString: string, logger: Logger): Db {
  const pool = new pg.Pool({ connectionString });
  pool.on('error', (error) => logger.error('Idle database client failed', { error: error.message }));

  return {
    ...queries(pool),
    async transaction(work) {
      const client = await pool.connect();
      const onError = (error: Error) => logger.error('Database client failed', { error: error.message });
      client.on('error', onError);
      let broken: Error | undefined;
      try {
        await client.query('BEGIN');
        const result = await work(queries(client));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          broken = rollbackError instanceof Error ? rollbackError : new Error(String(rollbackError));
          logger.error('Rollback failed', { error: broken.message });
        }
        throw error;
      } finally {
        client.off('error', onError);
        client.release(broken);
      }
    },
    end: () => pool.end(),
  };
}
