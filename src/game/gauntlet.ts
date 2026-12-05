/**
 * Режим «Пять минут»: два игрока начинают с нуля, прокачиваются по таймеру и дерутся по три раза.
 *
 * Порядок: прокачка (5 мин) → запасная минута на каждого (можно закупиться, пока не нажал «Готов») →
 * дуэль → прокачка (5 мин) → запасная минута → дуэль → прокачка (5 мин) → решающая дуэль.
 * Призы: победитель первой дуэли — 500 золота, второй — 1000 (золото только в режиме).
 * Победитель последней дуэли выигрывает режим.
 *
 * Модуль чистый: время передаётся аргументом, сервер вызывает `advanceGauntlet` на каждом запросе.
 */

export const GAUNTLET_PREP_MS = 5 * 60_000;
export const GAUNTLET_RESERVE_MS = 60_000;
export const GAUNTLET_DUELS = 3;
/** Золото за победу в дуэли с номером (с 0). Решающая дуэль приза не даёт: её победитель выигрывает режим. */
export const GAUNTLET_PRIZES = [500, 1000, 0] as const;

/** Длительности этапов. Сервер может уменьшить их для проверок (SUMRAK_GAUNTLET_SCALE); в игре — боевые значения. */
export interface GauntletTiming {
  prepMs: number;
  reserveMs: number;
}
export const GAUNTLET_TIMING: GauntletTiming = { prepMs: GAUNTLET_PREP_MS, reserveMs: GAUNTLET_RESERVE_MS };

export type GauntletSide = "a" | "b";
export type GauntletStatus = "pending" | "active" | "finished" | "declined" | "cancelled";
/** prep — прокачка; reserve — запасная минута перед дуэлью; duel — идёт дуэль; done — режим окончен. */
export type GauntletStage = "prep" | "reserve" | "duel" | "done";

export interface GauntletState {
  id: string;
  /** Сторона a — вызывающий, b — принявший. */
  status: GauntletStatus;
  stage: GauntletStage;
  /** Номер текущей или следующей дуэли с нуля: 0, 1, 2. */
  duelIndex: number;
  /** Конец текущего этапа по времени сервера (для prep и reserve); 0 — не задан. */
  stageEndsAt: number;
  /** Подтверждение готовности в запасной минуте: после него игрок ждёт и не может менять героя. */
  ready: Record<GauntletSide, boolean>;
  /** Победы в дуэлях. */
  wins: Record<GauntletSide, number>;
  /** Золото, полученное за призы. */
  prizes: Record<GauntletSide, number>;
  winner: GauntletSide | null;
}

export function newGauntlet(id: string): GauntletState {
  return {
    id,
    status: "pending",
    stage: "prep",
    duelIndex: 0,
    stageEndsAt: 0,
    ready: { a: false, b: false },
    wins: { a: 0, b: 0 },
    prizes: { a: 0, b: 0 },
    winner: null,
  };
}

/** Принять вызов: режим стартует, у обоих начинается первая прокачка. */
export function startGauntlet(state: GauntletState, now: number, timing: GauntletTiming = GAUNTLET_TIMING): GauntletState {
  if (state.status !== "pending") throw new Error("Вызов уже неактуален");
  return { ...state, status: "active", stage: "prep", duelIndex: 0, stageEndsAt: now + timing.prepMs };
}

/**
 * Перевод по времени: прокачка → запасная минута → дуэль. Несколько переходов подряд, если сервер долго молчал.
 * Возвращает состояние и флаг `duelDue`: этап дуэли наступил и её нужно создать.
 */
export function advanceGauntlet(
  state: GauntletState,
  now: number,
  timing: GauntletTiming = GAUNTLET_TIMING,
): { state: GauntletState; duelDue: boolean } {
  let s = state;
  let duelDue = false;
  /* Этапы прокачки и запасной минуты идут строго по расписанию: конец прошлого этапа — начало следующего. */
  for (let guard = 0; guard < 10 && s.status === "active" && s.stageEndsAt > 0 && now >= s.stageEndsAt; guard++) {
    if (s.stage === "prep") {
      s = { ...s, stage: "reserve", stageEndsAt: s.stageEndsAt + timing.reserveMs, ready: { a: false, b: false } };
    } else if (s.stage === "reserve") {
      /* Не успел подтвердить: дуэль начинается сама. */
      s = { ...s, stage: "duel", stageEndsAt: 0 };
      duelDue = true;
    } else {
      break;
    }
  }
  if (s.status === "active" && s.stage === "reserve" && s.ready.a && s.ready.b) {
    s = { ...s, stage: "duel", stageEndsAt: 0 };
    duelDue = true;
  }
  return { state: s, duelDue };
}

/** Игрок нажал «Готов» в запасной минуте. Когда готовы оба — дуэль начинается сразу. */
export function confirmReady(
  state: GauntletState,
  side: GauntletSide,
  now: number,
  timing: GauntletTiming = GAUNTLET_TIMING,
): { state: GauntletState; duelDue: boolean } {
  if (state.status !== "active") throw new Error("Режим не идёт");
  if (state.stage !== "reserve") throw new Error("Подтвердить готовность можно только в запасной минуте");
  if (state.ready[side]) throw new Error("Вы уже подтвердили готовность");
  const next = { ...state, ready: { ...state.ready, [side]: true } };
  return advanceGauntlet(next, now, timing);
}

/** Окончание дуэли: победа в призе, переход к следующей прокачке или к концу режима. */
export function finishDuel(state: GauntletState, winner: GauntletSide, now: number, timing: GauntletTiming = GAUNTLET_TIMING): GauntletState {
  if (state.stage !== "duel") throw new Error("Дуэли сейчас нет");
  const index = state.duelIndex;
  const prize = GAUNTLET_PRIZES[index] ?? 0;
  const wins = { ...state.wins, [winner]: state.wins[winner] + 1 };
  const prizes = { ...state.prizes, [winner]: state.prizes[winner] + prize };
  const duelIndex = index + 1;
  if (duelIndex >= GAUNTLET_DUELS) {
    return { ...state, stage: "done", status: "finished", duelIndex, wins, prizes, winner, stageEndsAt: 0 };
  }
  return {
    ...state,
    stage: "prep",
    duelIndex,
    wins,
    prizes,
    ready: { a: false, b: false },
    stageEndsAt: now + timing.prepMs,
  };
}

/**
 * Сдача режима: игрок сразу проигрывает весь режим, на любом этапе. Соперник становится победителем.
 * Накопленные призы и победы не сгорают: это история режима, сдача её не отменяет.
 */
export function forfeitGauntlet(state: GauntletState, side: GauntletSide): GauntletState {
  if (state.status !== "active") throw new Error("Режим уже не идёт");
  const winner: GauntletSide = side === "a" ? "b" : "a";
  return { ...state, status: "finished", stage: "done", stageEndsAt: 0, winner, ready: { a: false, b: false } };
}

/** Ограничения на изменение героя: прокачка и запасная минута до «Готов», во время дуэли и после режима — нельзя. */
export function heroEditable(state: GauntletState, side: GauntletSide): boolean {
  if (state.status !== "active") return false;
  if (state.stage === "prep") return true;
  return state.stage === "reserve" && !state.ready[side];
}

/** Рынок и обмен закрыты для участников, пока режим идёт. */
export function gauntletBlocksTrade(state: GauntletState): boolean {
  return state.status === "active";
}

/** Сколько миллисекунд осталось до конца текущего этапа; null — этап без таймера (дуэль). */
export function gauntletTimeLeft(state: GauntletState, now: number): number | null {
  if (state.stage !== "prep" && state.stage !== "reserve") return null;
  return Math.max(0, state.stageEndsAt - now);
}
