import { randomUUID } from "node:crypto";
import type { Db, StoredProfile } from "./db";
import { readProfile } from "./db";
import { HttpError, field, text, type Ctx } from "./http";
import { requireUser, profileGear } from "./api";
import { activeGauntletOf } from "./gauntletGuard";
import { notify } from "./notify";
import { publish } from "./events";
import { portraitVersion } from "./portrait";
import { sanitizePlayer, sanitizeRun } from "./save";
import { derived } from "../src/game/battle";
import { createDuel, duelAction, duelActionError, duelTimeout, normalizeDuel, type DuelAction, type DuelState } from "../src/game/duel";
import {
  GAUNTLET_DUELS,
  GAUNTLET_PRIZES,
  GAUNTLET_TIMING,
  type GauntletTiming,
  advanceGauntlet,
  confirmReady,
  finishDuel,
  forfeitGauntlet,
  gauntletTimeLeft,
  heroEditable,
  newGauntlet,
  startGauntlet,
  type GauntletSide,
  type GauntletState,
} from "../src/game/gauntlet";
import { PlayerFactory } from "../src/model/PlayerFactory";
import type { Player, Run } from "../src/game/types";

type Row = Record<string, unknown>;

/** Герой режима: отдельно от основного профиля. Золото в режиме — только у героя режима. */
interface Hero {
  player: Player;
  run: Run | null;
}

/** Публичный вид героя для соперника: то, что видно после дуэли (снаряжение, таланты, характеристики). */
interface HeroReveal {
  name: string;
  level: number;
  archetype: string | null;
  stats: { str: number; agi: number; int: number };
  skillRanks: Record<string, number>;
  equip: Record<string, unknown>;
}

interface Reveals {
  a: HeroReveal | null;
  b: HeroReveal | null;
}

/** Всё состояние режима после продвижения по времени. */
interface Live {
  id: string;
  challenger: string;
  opponent: string;
  state: GauntletState;
  duel: DuelState | null;
  reveals: Reveals;
  heroes: Record<GauntletSide, Hero | null>;
}

const MAX_LIST = 20;

/**
 * Длительности режима. SUMRAK_GAUNTLET_SCALE уменьшает их для интеграционных проверок (например 0.01 — 4,2 с вместо 7 мин);
 * в игре переменная не задаётся, и действуют боевые значения.
 */
function timingOf(): GauntletTiming {
  const scale = Number(process.env.SUMRAK_GAUNTLET_SCALE);
  if (!Number.isFinite(scale) || scale <= 0 || scale === 1) return GAUNTLET_TIMING;
  return {
    prepMs: Math.max(50, Math.round(GAUNTLET_TIMING.prepMs * scale)),
    reserveMs: Math.max(50, Math.round(GAUNTLET_TIMING.reserveMs * scale)),
  };
}
const TIMING = timingOf();

function sideOf(challenger: string, userId: string): GauntletSide {
  return challenger === userId ? "a" : "b";
}

function loadRow(db: Db, id: string): Row {
  const row = db.one<Row>("SELECT * FROM gauntlets WHERE id = ?", id);
  if (!row) throw new HttpError(404, "Режим не найден");
  return row;
}

function heroRow(db: Db, id: string, userId: string): Hero | null {
  const row = db.one<Row>("SELECT player, run FROM gauntlet_heroes WHERE gauntlet_id = ? AND user_id = ?", id, userId);
  if (!row) return null;
  return {
    player: JSON.parse(String(row.player)) as Player,
    run: row.run ? (JSON.parse(String(row.run)) as Run) : null,
  };
}

function writeHero(db: Db, id: string, userId: string, hero: Hero): void {
  db.run(
    "INSERT INTO gauntlet_heroes (gauntlet_id, user_id, player, run) VALUES (?, ?, ?, ?) ON CONFLICT(gauntlet_id, user_id) DO UPDATE SET player = excluded.player, run = excluded.run",
    id,
    userId,
    JSON.stringify(hero.player),
    hero.run ? JSON.stringify(hero.run) : null,
  );
}

function heroRevealOf(player: Player): HeroReveal {
  const equip: Record<string, unknown> = {};
  for (const [slot, uid] of Object.entries(player.equip ?? {})) {
    const item = typeof uid === "string" ? (player.armory ?? []).find((g) => g.uid === uid) : undefined;
    equip[slot] = item ? profileGear(item) : null;
  }
  return {
    name: player.name,
    level: player.level,
    archetype: player.archetype ?? null,
    stats: { str: player.stats?.str ?? 0, agi: player.stats?.agi ?? 0, int: player.stats?.int ?? 0 },
    skillRanks: { ...(player.skillRanks ?? {}) },
    equip,
  };
}

/** Занят ли игрок: режим, ожидающий вызов в режим, обычная дуэль или вызов на неё. */
function busyReason(db: Db, userId: string, exceptId = ""): string | null {
  if (activeGauntletOf(db, userId)) return "Игрок уже в режиме «Пять минут»";
  /* exceptId — вызов, который сейчас принимают: он сам ещё в статусе pending и не считается занятостью. */
  const pending = db.one<Row>(
    "SELECT id FROM gauntlets WHERE status = 'pending' AND id != ? AND (challenger = ? OR opponent = ?) LIMIT 1",
    exceptId,
    userId,
    userId,
  );
  if (pending) return "У игрока уже есть вызов в режим";
  const duel = db.one<Row>(
    "SELECT id FROM duels WHERE status IN ('pending', 'active') AND (challenger = ? OR opponent = ?) LIMIT 1",
    userId,
    userId,
  );
  if (duel) return "Игрок уже в дуэли или ждёт ответа на вызов";
  return null;
}

function loadLive(db: Db, row: Row): Live {
  const id = String(row.id);
  const challenger = String(row.challenger);
  const opponent = String(row.opponent);
  const heroes: Record<GauntletSide, Hero | null> = {
    a: heroRow(db, id, challenger),
    b: heroRow(db, id, opponent),
  };
  return {
    id,
    challenger,
    opponent,
    state: JSON.parse(String(row.state)) as GauntletState,
    duel: row.duel ? normalizeDuel(JSON.parse(String(row.duel)) as DuelState) : null,
    reveals: JSON.parse(String(row.reveals)) as Reveals,
    heroes,
  };
}

/**
 * Ленивое продвижение режима по времени сервера: прокачка → запасная минута → дуэль, окончание дуэли
 * (приз, восстановление здоровья к следующей прокачке) и конец режима. Как в дуэлях, проверка идёт на каждом запросе.
 */
/** Создаёт дуэль на снимках героев. Возвращает false, если кого-то нет (тогда попробуем на следующем тике). */
function openDuel(live: Live, now: number): boolean {
  const a = live.heroes.a;
  const b = live.heroes.b;
  if (!a || !b) return false;
  live.duel = createDuel(
    randomUUID(),
    { userId: live.challenger, player: a.player },
    { userId: live.opponent, player: b.player },
    now,
  );
  /* В дуэли герой не бегает по карте: поход закрывается, здоровье дуэли — полное. */
  live.heroes.a = { ...a, run: null };
  live.heroes.b = { ...b, run: null };
  live.reveals = { a: heroRevealOf(a.player), b: heroRevealOf(b.player) };
  return true;
}

function tick(db: Db, row: Row): Live {
  const live = loadLive(db, row);
  const before = JSON.stringify([live.state, live.duel, live.reveals, live.heroes]);
  const now = Date.now();

  if (live.state.status === "active") {
    for (let guard = 0; guard < 20; guard++) {
      const { state, duel } = live;
      if (state.stage === "duel" && duel && !duel.winner) {
        const timed = duelTimeout(duel, now);
        if (timed.seq !== duel.seq) live.duel = timed;
      }
      /* Этап дуэли без самой дуэли (например, после «Готов» обоих): создаём её здесь. */
      if (state.stage === "duel" && !live.duel) {
        if (!openDuel(live, now)) break;
        continue;
      }
      if (state.stage === "duel" && live.duel?.winner) {
        const winner = live.duel.winner;
        const before2 = state.prizes[winner];
        const next = finishDuel(state, winner, now, TIMING);
        const prize = next.prizes[winner] - before2;
        const heroWinner = live.heroes[winner];
        if (heroWinner && prize > 0) heroWinner.player = { ...heroWinner.player, gold: heroWinner.player.gold + prize };
        if (next.status === "active") {
          /* Перед новой прокачкой герой лечится до полного здоровья. */
          for (const side of ["a", "b"] as const) {
            const hero = live.heroes[side];
            if (hero) hero.player = { ...hero.player, hp: derived(hero.player).maxHp };
          }
        }
        live.state = next;
        notifyDuelResult(db, live, winner, next);
        continue;
      }
      const adv = advanceGauntlet(state, now, TIMING);
      live.state = adv.state;
      if (adv.duelDue) {
        if (!openDuel(live, now)) break;
        continue;
      }
      break;
    }
  }

  const after = JSON.stringify([live.state, live.duel, live.reveals, live.heroes]);
  if (after !== before) {
    const ts = Date.now();
    db.run(
      "UPDATE gauntlets SET status = ?, state = ?, duel = ?, reveals = ?, updated_at = ? WHERE id = ?",
      live.state.status,
      JSON.stringify(live.state),
      live.duel ? JSON.stringify(live.duel) : null,
      JSON.stringify(live.reveals),
      ts,
      live.id,
    );
    for (const side of ["a", "b"] as const) {
      const hero = live.heroes[side];
      if (hero) writeHero(db, live.id, side === "a" ? live.challenger : live.opponent, hero);
    }
    publish([live.challenger, live.opponent], "gauntlet");
  }
  return live;
}

function notifyDuelResult(db: Db, live: Live, winner: GauntletSide, next: GauntletState): void {
  const winnerId = winner === "a" ? live.challenger : live.opponent;
  const loserId = winner === "a" ? live.opponent : live.challenger;
  const winnerName = live.heroes[winner]?.player.name ?? "Соперник";
  const loserSide: GauntletSide = winner === "a" ? "b" : "a";
  const loserName = live.heroes[loserSide]?.player.name ?? "Соперник";
  const index = next.duelIndex - 1;
  const prize = GAUNTLET_PRIZES[index] ?? 0;
  const prizeText = prize > 0 ? ` +${prize} золота` : "";
  notify(db, winnerId, "gauntlet", live.id, `Дуэль ${index + 1}: победа над ${loserName}${prizeText}`);
  notify(db, loserId, "gauntlet", live.id, `Дуэль ${index + 1}: поражение от ${winnerName}`);
  if (next.status === "finished") {
    notify(db, winnerId, "gauntlet", live.id, "Режим «Пять минут» окончен: вы победили");
    notify(db, loserId, "gauntlet", live.id, "Режим «Пять минут» окончен");
  }
}

function viewOf(db: Db, live: Live, viewerId: string) {
  const side = sideOf(live.challenger, viewerId);
  const other: GauntletSide = side === "a" ? "b" : "a";
  const me = live.heroes[side];
  const oppId = side === "a" ? live.opponent : live.challenger;
  const opp = readProfile(db, oppId);
  const now = Date.now();
  const showDuel = live.duel && (live.state.stage === "duel" || live.state.stage === "done");
  return {
    id: live.id,
    status: live.state.status,
    stage: live.state.stage,
    duelIndex: live.state.duelIndex,
    duelsTotal: GAUNTLET_DUELS,
    stageEndsAt: live.state.stageEndsAt,
    serverNow: now,
    timeLeft: gauntletTimeLeft(live.state, now),
    yourSide: side,
    ready: live.state.ready[side],
    canEdit: heroEditable(live.state, side),
    wins: live.state.wins,
    prizes: live.state.prizes,
    winner: live.state.winner,
    you: me ? { name: me.player.name, hero: me.player, run: me.run } : null,
    opponent: {
      id: oppId,
      name: opp?.player.name ?? "Соперник",
      portrait: portraitVersion(db, oppId),
      ready: live.state.stage === "reserve" ? live.state.ready[other] : false,
      /* Соперник виден после дуэли: снаряжение, таланты и характеристики — как были в бою. Во время боя — нет. */
      reveal: live.state.stage === "duel" ? null : live.reveals[other],
    },
    prizeTable: GAUNTLET_PRIZES.slice(0, GAUNTLET_DUELS),
    duel: showDuel ? live.duel : null,
  };
}

function listGauntlets(db: Db, userId: string) {
  const rows = db.all<Row>(
    "SELECT * FROM gauntlets WHERE challenger = ? OR opponent = ? ORDER BY updated_at DESC LIMIT ?",
    userId,
    userId,
    MAX_LIST,
  );
  return { gauntlets: rows.map((row) => viewOf(db, tick(db, row), userId)) };
}

function ensureParticipant(row: Row, userId: string): void {
  if (String(row.challenger) !== userId && String(row.opponent) !== userId) throw new HttpError(403, "Это не ваш режим");
}

function createInvite(ctx: Ctx, db: Db, userId: string) {
  const opponent = text(ctx.body, "opponent", 64);
  if (!opponent || opponent === userId) throw new HttpError(400, "Выберите другого игрока");
  const target = readProfile(db, opponent);
  if (!target) throw new HttpError(404, "Игрок не найден");
  if (busyReason(db, userId)) throw new HttpError(409, busyReason(db, userId) ?? "Вы уже заняты");
  if (busyReason(db, opponent)) throw new HttpError(409, busyReason(db, opponent) ?? "Соперник занят");
  const id = randomUUID();
  const now = Date.now();
  const state = newGauntlet(id);
  db.run(
    "INSERT INTO gauntlets (id, challenger, opponent, status, state, duel, reveals, created_at, updated_at) VALUES (?, ?, ?, 'pending', ?, NULL, ?, ?, ?)",
    id,
    userId,
    opponent,
    JSON.stringify(state),
    JSON.stringify({ a: null, b: null }),
    now,
    now,
  );
  const me = readProfile(db, userId);
  notify(db, opponent, "gauntlet", id, `${me?.player.name ?? "Игрок"} вызывает вас в режим «Пять минут»`);
  publish([userId, opponent], "gauntlet");
  return { ok: true, id };
}

function acceptInvite(db: Db, row: Row, userId: string) {
  if (String(row.status) !== "pending") throw new HttpError(409, "Вызов уже неактуален");
  if (String(row.opponent) !== userId) throw new HttpError(403, "Принять вызов может только соперник");
  const challenger = String(row.challenger);
  const id = String(row.id);
  if (busyReason(db, challenger, id) || busyReason(db, userId, id)) {
    throw new HttpError(409, "Кто-то из игроков уже занят");
  }
  const now = Date.now();
  const state = startGauntlet(JSON.parse(String(row.state)) as GauntletState, now, TIMING);
  const a = readProfile(db, challenger) as StoredProfile;
  const b = readProfile(db, userId) as StoredProfile;
  /* С самого начала: новый герой с именем игрока, без снаряжения основного аккаунта и без золота основного счёта. */
  const fresh = (profile: StoredProfile): Hero => ({
    player: { ...PlayerFactory.createInitial(), name: profile.player.name },
    run: null,
  });
  writeHero(db, id, challenger, fresh(a));
  writeHero(db, id, userId, fresh(b));
  db.run(
    "UPDATE gauntlets SET status = 'active', state = ?, updated_at = ? WHERE id = ?",
    JSON.stringify(state),
    now,
    id,
  );
  notify(db, challenger, "gauntlet", id, `${b.player.name} принял(а) вызов в режим «Пять минут»`);
  publish([challenger, userId], "gauntlet");
  return { ok: true, id };
}

function setStatus(db: Db, row: Row, status: "declined" | "cancelled", userId: string, expected: string, who: "challenger" | "opponent") {
  if (String(row.status) !== "pending") throw new HttpError(409, "Вызов уже неактуален");
  if (String(row[who]) !== userId) throw new HttpError(403, expected);
  const state = { ...(JSON.parse(String(row.state)) as GauntletState), status };
  db.run("UPDATE gauntlets SET status = ?, state = ?, updated_at = ? WHERE id = ?", status, JSON.stringify(state), Date.now(), String(row.id));
  const other = who === "challenger" ? String(row.opponent) : String(row.challenger);
  publish([String(row.challenger), String(row.opponent)], "gauntlet");
  return { ok: true, id: String(row.id), other };
}

function saveHero(ctx: Ctx, db: Db, row: Row, userId: string) {
  const live = tick(db, loadRow(db, String(row.id)));
  if (live.state.status !== "active") throw new HttpError(409, "Режим уже не идёт");
  const side = sideOf(live.challenger, userId);
  if (!heroEditable(live.state, side)) {
    throw new HttpError(409, "Герой сейчас нельзя менять: вы подтвердили готовность или идёт дуэль");
  }
  const player = sanitizePlayer(field<Player>(ctx.body, "player"), 1);
  const runRaw = field<unknown>(ctx.body, "run");
  const run = runRaw === undefined || runRaw === null ? null : sanitizeRun(runRaw);
  writeHero(db, String(row.id), userId, { player, run });
  publish([live.challenger, live.opponent], "gauntlet");
  return viewOf(db, tick(db, loadRow(db, String(row.id))), userId);
}

function readyUp(db: Db, row: Row, userId: string) {
  const live = tick(db, row);
  if (live.state.status !== "active") throw new HttpError(409, "Режим уже не идёт");
  const side = sideOf(live.challenger, userId);
  try {
    /* Проверка правил; сам переход в дуэль делает tick, он же проверяет оба «Готов». */
    confirmReady(live.state, side, Date.now(), TIMING);
  } catch (error) {
    throw new HttpError(409, error instanceof Error ? error.message : "Нельзя подтвердить готовность");
  }
  const next: GauntletState = { ...live.state, ready: { ...live.state.ready, [side]: true } };
  db.run("UPDATE gauntlets SET state = ?, updated_at = ? WHERE id = ?", JSON.stringify(next), Date.now(), String(row.id));
  /* Когда оба готовы, tick запускает дуэль в этом же запросе. */
  return viewOf(db, tick(db, loadRow(db, String(row.id))), userId);
}

/**
 * Сдача режима: игрок проигрывает весь режим на любом этапе. Если дуэль ещё шла, её тоже отдаём сопернику.
 * Соперник получает победу в режиме, призы уже пройденных дуэлей остаются за теми, кто их взял.
 */
function forfeitMode(db: Db, row: Row, userId: string) {
  const live = tick(db, loadRow(db, String(row.id)));
  if (live.state.status !== "active") throw new HttpError(409, "Режим уже не идёт");
  const side = sideOf(live.challenger, userId);
  const next = forfeitGauntlet(live.state, side);
  const winner: GauntletSide = side === "a" ? "b" : "a";
  if (live.duel && !live.duel.winner) {
    live.duel = { ...live.duel, winner, deadline: 0, seq: live.duel.seq + 1 };
  }
  const ts = Date.now();
  db.run(
    "UPDATE gauntlets SET status = ?, state = ?, duel = ?, updated_at = ? WHERE id = ?",
    next.status,
    JSON.stringify(next),
    live.duel ? JSON.stringify(live.duel) : null,
    ts,
    live.id,
  );
  const winnerId = winner === "a" ? live.challenger : live.opponent;
  const loserId = side === "a" ? live.challenger : live.opponent;
  const loserName = live.heroes[side]?.player.name ?? "Игрок";
  notify(db, winnerId, "gauntlet", live.id, `${loserName} сдался: режим «Пять минут» за вами`);
  notify(db, loserId, "gauntlet", live.id, "Вы сдались: режим «Пять минут» окончен поражением");
  publish([live.challenger, live.opponent], "gauntlet");
  return viewOf(db, tick(db, loadRow(db, live.id)), userId);
}

function duelMove(ctx: Ctx, db: Db, row: Row, userId: string) {
  const live = tick(db, loadRow(db, String(row.id)));
  if (live.state.status !== "active" || live.state.stage !== "duel" || !live.duel) {
    throw new HttpError(409, "Дуэли сейчас нет");
  }
  const side = sideOf(live.challenger, userId);
  const action = field<DuelAction>(ctx.body, "action");
  if (!action || typeof action.type !== "string") throw new HttpError(400, "Некорректное действие");
  const error = duelActionError(live.duel, side, action);
  if (error) throw new HttpError(400, error);
  const next = duelAction(live.duel, side, action, Date.now());
  db.run("UPDATE gauntlets SET duel = ?, updated_at = ? WHERE id = ?", JSON.stringify(next), Date.now(), String(row.id));
  publish([live.challenger, live.opponent], "gauntlet");
  return viewOf(db, tick(db, loadRow(db, String(row.id))), userId);
}

/** Маршруты режима «Пять минут». Обычные дуэли, рынок и обмен этим не затрагиваются. */
export function handleGauntlets(ctx: Ctx, db: Db, method: string, id: string | null, action: string | null) {
  const user = requireUser(db, ctx);

  if (method === "GET" && !id) return listGauntlets(db, user.id);
  if (method === "POST" && !id) return createInvite(ctx, db, user.id);

  if (!id) throw new HttpError(405, "Метод не поддерживается");
  const row = db.one<Row>("SELECT * FROM gauntlets WHERE id = ?", id);
  if (!row) throw new HttpError(404, "Режим не найден");
  ensureParticipant(row, user.id);

  if (method === "GET") return viewOf(db, tick(db, row), user.id);

  if (method === "POST" && action === "accept") {
    acceptInvite(db, row, user.id);
    return viewOf(db, tick(db, loadRow(db, id)), user.id);
  }
  if (method === "POST" && action === "decline") {
    return setStatus(db, row, "declined", user.id, "Отклонить вызов может только соперник", "opponent");
  }
  if (method === "POST" && action === "cancel") {
    return setStatus(db, row, "cancelled", user.id, "Отозвать вызов может только автор", "challenger");
  }
  if (method === "POST" && action === "ready") return readyUp(db, row, user.id);
  if (method === "POST" && action === "action") return duelMove(ctx, db, row, user.id);
  if (method === "POST" && action === "forfeit") return forfeitMode(db, row, user.id);
  if (method === "PUT" && action === "hero") return saveHero(ctx, db, row, user.id);

  throw new HttpError(405, "Метод не поддерживается");
}
