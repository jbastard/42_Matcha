import type { Db } from '../src/db.ts';

type Pair = { id: string };

export async function crush(db: Db, sender: Pair, recipient: Pair): Promise<void> {
  await db.query('INSERT INTO crushes (sender_id, recipient_id) VALUES ($1, $2)', [sender.id, recipient.id]);
}

export async function block(db: Db, blocker: Pair, blocked: Pair): Promise<void> {
  await db.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)', [blocker.id, blocked.id]);
}

export async function fakeReport(db: Db, reporter: Pair, target: Pair): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.query('INSERT INTO fake_reports (reporter_id, target_id) VALUES ($1, $2)', [reporter.id, target.id]);
    await tx.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [reporter.id, target.id]);
  });
}
