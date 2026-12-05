import { GEAR_BASES } from "../game/content";
import type { DuelDetail } from "./protocol";
import type { GauntletReveal, GauntletView } from "./protocol";

/**
 * Режим «Пять минут» на клиенте: перевод вида режима в формат арены дуэли и подписи.
 * Арена дуэли принимает DuelDetail; состояние боя то же, что у обычной дуэли.
 */
export function duelDetailOf(view: GauntletView): DuelDetail | null {
  const duel = view.duel;
  if (!duel) return null;
  const winnerSide = duel.winner;
  const challengerId = duel.a.userId;
  const opponentId = duel.b.userId;
  const winnerId = winnerSide === "a" ? challengerId : winnerSide === "b" ? opponentId : null;
  return {
    id: view.id,
    challengerId,
    challengerName: duel.a.name,
    opponentId,
    opponentName: duel.b.name,
    challengerPortrait: null,
    opponentPortrait: view.opponent.portrait,
    status: winnerSide ? "finished" : "active",
    winner: winnerId,
    yourSide: view.yourSide,
    turn: duel.turn === "a" ? challengerId : opponentId,
    round: duel.round,
    deadline: duel.deadline,
    createdAt: 0,
    updatedAt: 0,
    state: duel,
  };
}

const STAGE_LABEL: Record<GauntletView["stage"], string> = {
  prep: "Прокачка",
  reserve: "Запасная минута",
  duel: "Дуэль",
  done: "Режим окончен",
};

export function stageLabel(view: Pick<GauntletView, "stage" | "status">): string {
  if (view.status === "finished") return "Режим окончен";
  return STAGE_LABEL[view.stage];
}

/** Время m:ss. Отрицательное и пустое — 0:00. */
export function clock(ms: number | null | undefined): string {
  const total = Math.max(0, Math.ceil((ms ?? 0) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Подпись предмета из снимка: опознанный — по базе, неопознанный — название из снимка. */
export function gearLabel(entry: { identified: boolean; item: Record<string, unknown> }): string {
  if (entry.identified) {
    const baseId = String(entry.item.baseId ?? "");
    return GEAR_BASES[baseId]?.name ?? baseId;
  }
  return String(entry.item.name ?? "предмет");
}

/** Снимок соперника в виде строк: характеристики, таланты, снаряжение. */
export function revealRows(reveal: GauntletReveal): { label: string; value: string }[] {
  const ranks = Object.values(reveal.skillRanks).filter((r) => r > 0).length;
  const equipped = Object.entries(reveal.equip)
    .filter((entry): entry is [string, { identified: boolean; item: Record<string, unknown> }] => entry[1] !== null)
    .map(([, entry]) => gearLabel(entry));
  return [
    { label: "Уровень", value: String(reveal.level) },
    { label: "Архетип", value: reveal.archetype ?? "не выбран" },
    { label: "СИЛ / ЛОВ / ИНТ", value: `${reveal.stats.str} / ${reveal.stats.agi} / ${reveal.stats.int}` },
    { label: "Навыки", value: ranks > 0 ? `открыто веток: ${ranks}` : "нет" },
    { label: "Снаряжение", value: equipped.length > 0 ? equipped.join(", ") : "ничего не надето" },
  ];
}
