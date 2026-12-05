import type { Db } from "./db";

/** Игрок (или его соперник) сейчас в режиме «Пять минут»: рынок, обмен и обычные дуэли закрыты. */
export function activeGauntletOf(db: Db, userId: string): string | null {
  const row = db.one<{ id: string }>(
    "SELECT id FROM gauntlets WHERE status = 'active' AND (challenger = ? OR opponent = ?) LIMIT 1",
    userId,
    userId,
  );
  return row ? String(row.id) : null;
}

/** Режим идёт между этими двумя игроками: профиль соперника и его данные скрыты. */
export function activeGauntletBetween(db: Db, viewerId: string, targetId: string): boolean {
  const row = db.one<{ id: string }>(
    "SELECT id FROM gauntlets WHERE status = 'active' AND ((challenger = ? AND opponent = ?) OR (challenger = ? AND opponent = ?)) LIMIT 1",
    viewerId,
    targetId,
    targetId,
    viewerId,
  );
  return !!row;
}

export const GAUNTLET_LOCK_MESSAGE = "В режиме «Пять минут» рынок, обмен и обычные дуэли недоступны";
