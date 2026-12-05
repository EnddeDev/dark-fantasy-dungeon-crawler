const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(process.cwd(), "node_modules", ".sumrak-gauntlet-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
const outfile = path.join(temp, "gauntlet.cjs");
buildSync({ entryPoints: ["src/game/gauntlet.ts"], outfile, bundle: true, platform: "node", format: "cjs" });
const G = require(outfile);

const MIN = 60_000;
const T0 = 1_000_000;
/* Прокачка 7 минут, запасная минута 1 минута: тесты строятся от этих значений, а не от чисел. */
const PREP_MS = 7 * MIN;
const RESERVE_MS = MIN;
const PREP_END = T0 + PREP_MS;
const DUEL_START = PREP_END + RESERVE_MS;

function active(now = T0) {
  return G.startGauntlet(G.newGauntlet("g1"), now);
}

test("старт: прокачка 7 минут, у обоих ранги нулевые", () => {
  const s = active();
  assert.equal(s.status, "active");
  assert.equal(s.stage, "prep");
  assert.equal(s.stageEndsAt, PREP_END);
  assert.deepEqual(s.wins, { a: 0, b: 0 });
});

test("принять можно только ожидающий вызов", () => {
  const started = active();
  assert.throws(() => G.startGauntlet(started, T0), /неактуален/);
});

test("прокачка переходит в запасную минуту, затем в дуэль без подтверждения", () => {
  let { state: s, duelDue } = G.advanceGauntlet(active(), PREP_END);
  assert.equal(s.stage, "reserve");
  assert.equal(s.stageEndsAt, DUEL_START, "запасная минута идёт сразу за прокачкой");
  assert.equal(duelDue, false);
  ({ state: s, duelDue } = G.advanceGauntlet(s, DUEL_START));
  assert.equal(s.stage, "duel");
  assert.equal(duelDue, true, "без подтверждения дуэль начинается сама");
});

test("«Готов» в запасной минуте: дуэль начинается, когда подтвердили оба", () => {
  let s = G.advanceGauntlet(active(), PREP_END).state;
  let r = G.confirmReady(s, "a", PREP_END + 10_000);
  assert.equal(r.duelDue, false, "один подтвердил — ждём второго");
  assert.equal(r.state.stage, "reserve");
  r = G.confirmReady(r.state, "b", PREP_END + 20_000);
  assert.equal(r.duelDue, true);
  assert.equal(r.state.stage, "duel");
});

test("после «Готов» герой не редактируется, а до него можно", () => {
  const s = G.advanceGauntlet(active(), PREP_END).state;
  assert.equal(G.heroEditable(s, "a"), true);
  const r = G.confirmReady(s, "a", PREP_END + 1);
  assert.equal(G.heroEditable(r.state, "a"), false, "купить и поменять нельзя");
  assert.equal(G.heroEditable(r.state, "b"), true, "второй ещё может закупиться");
});

test("готовность вне запасной минуты не принимается", () => {
  assert.throws(() => G.confirmReady(active(), "a", T0), /запасной/);
  const s = G.advanceGauntlet(active(), PREP_END).state;
  const r = G.confirmReady(s, "a", PREP_END);
  assert.throws(() => G.confirmReady(r.state, "a", PREP_END), /уже подтвердили/);
});

test("призы: 500 за первую дуэль, 1000 за вторую, решающая без приза; победитель последней выигрывает режим", () => {
  let s = G.advanceGauntlet(active(), PREP_END).state;
  s = G.advanceGauntlet(s, DUEL_START).state;
  const end1 = DUEL_START + MIN;
  s = G.finishDuel(s, "a", end1);
  assert.equal(s.prizes.a, 500);
  assert.equal(s.stage, "prep");
  assert.equal(s.stageEndsAt, end1 + PREP_MS, "вторая прокачка 7 минут");
  const prep2 = end1 + PREP_MS;
  s = G.advanceGauntlet(s, prep2).state;
  s = G.advanceGauntlet(s, prep2 + RESERVE_MS).state;
  const end2 = prep2 + RESERVE_MS + MIN;
  s = G.finishDuel(s, "b", end2);
  assert.deepEqual(s.prizes, { a: 500, b: 1000 });
  assert.equal(s.stage, "prep");
  const prep3 = end2 + PREP_MS;
  s = G.advanceGauntlet(s, prep3).state;
  s = G.advanceGauntlet(s, prep3 + RESERVE_MS).state;
  s = G.finishDuel(s, "b", prep3 + RESERVE_MS + MIN);
  assert.equal(s.status, "finished");
  assert.equal(s.stage, "done");
  assert.equal(s.winner, "b", "побеждает тот, кто выиграл последнюю дуэль");
  assert.deepEqual(s.wins, { a: 1, b: 2 });
  assert.deepEqual(s.prizes, { a: 500, b: 1000 }, "решающая дуэль приза не даёт");
});

test("долгое молчание сервера проходит все этапы подряд и не теряет дуэль", () => {
  const { state: s, duelDue } = G.advanceGauntlet(active(), T0 + 60 * MIN);
  assert.equal(s.stage, "duel");
  assert.equal(duelDue, true);
});

test("таймер прокачки и запасной минуты видно, в дуэли таймера нет", () => {
  const s = active();
  assert.equal(G.gauntletTimeLeft(s, T0 + MIN), PREP_MS - MIN);
  assert.equal(G.gauntletTimeLeft(G.advanceGauntlet(s, PREP_END).state, PREP_END), RESERVE_MS);
  const duel = G.advanceGauntlet(G.advanceGauntlet(s, DUEL_START).state, DUEL_START).state;
  assert.equal(G.gauntletTimeLeft(duel, DUEL_START), null);
});

test("рынок и обмен закрыты только для активного режима", () => {
  assert.equal(G.gauntletBlocksTrade(G.newGauntlet("x")), false, "не принятый вызов рынок не блокирует");
  assert.equal(G.gauntletBlocksTrade(active()), true);
  const done = G.finishDuel({ ...active(), stage: "duel", duelIndex: 2 }, "a", T0);
  assert.equal(G.gauntletBlocksTrade(done), false, "после окончания режима рынок снова открыт");
});

test("сдача режима на любом этапе: соперник побеждает сразу, призы остаются", () => {
  const prep = active();
  const forfeitPrep = G.forfeitGauntlet(prep, "a");
  assert.equal(forfeitPrep.status, "finished");
  assert.equal(forfeitPrep.stage, "done");
  assert.equal(forfeitPrep.winner, "b", "сдавшийся проигрывает, побеждает соперник");
  assert.equal(G.gauntletBlocksTrade(forfeitPrep), false, "после сдачи рынок снова открыт");

  const reserve = G.advanceGauntlet(active(), PREP_END).state;
  assert.equal(G.forfeitGauntlet(reserve, "b").winner, "a", "сдаёт второй — побеждает первый");

  const duelState = { ...G.advanceGauntlet(G.advanceGauntlet(active(), PREP_END).state, DUEL_START).state, duelIndex: 1, prizes: { a: 500, b: 0 }, wins: { a: 1, b: 0 } };
  const quit = G.forfeitGauntlet(duelState, "b");
  assert.equal(quit.winner, "a");
  assert.deepEqual(quit.prizes, { a: 500, b: 0 }, "призы за пройденные дуэли не теряются");
  assert.deepEqual(quit.wins, { a: 1, b: 0 });
});

test("сдать можно только идущий режим", () => {
  assert.throws(() => G.forfeitGauntlet(G.newGauntlet("x"), "a"), /не идёт/);
  const done = G.forfeitGauntlet(active(), "a");
  assert.throws(() => G.forfeitGauntlet(done, "b"), /не идёт/, "повторная сдача невозможна");
});

