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

function active(now = T0) {
  return G.startGauntlet(G.newGauntlet("g1"), now);
}

test("старт: прокачка 5 минут, у обоих ранги нулевые", () => {
  const s = active();
  assert.equal(s.status, "active");
  assert.equal(s.stage, "prep");
  assert.equal(s.stageEndsAt, T0 + 5 * MIN);
  assert.deepEqual(s.wins, { a: 0, b: 0 });
});

test("принять можно только ожидающий вызов", () => {
  const started = active();
  assert.throws(() => G.startGauntlet(started, T0), /неактуален/);
});

test("прокачка переходит в запасную минуту, затем в дуэль без подтверждения", () => {
  let { state: s, duelDue } = G.advanceGauntlet(active(), T0 + 5 * MIN);
  assert.equal(s.stage, "reserve");
  assert.equal(s.stageEndsAt, T0 + 6 * MIN, "запасная минута идёт сразу за прокачкой");
  assert.equal(duelDue, false);
  ({ state: s, duelDue } = G.advanceGauntlet(s, T0 + 6 * MIN));
  assert.equal(s.stage, "duel");
  assert.equal(duelDue, true, "без подтверждения дуэль начинается сама");
});

test("«Готов» в запасной минуте: дуэль начинается, когда подтвердили оба", () => {
  let s = G.advanceGauntlet(active(), T0 + 5 * MIN).state;
  let r = G.confirmReady(s, "a", T0 + 5 * MIN + 10_000);
  assert.equal(r.duelDue, false, "один подтвердил — ждём второго");
  assert.equal(r.state.stage, "reserve");
  r = G.confirmReady(r.state, "b", T0 + 5 * MIN + 20_000);
  assert.equal(r.duelDue, true);
  assert.equal(r.state.stage, "duel");
});

test("после «Готов» герой не редактируется, а до него можно", () => {
  const s = G.advanceGauntlet(active(), T0 + 5 * MIN).state;
  assert.equal(G.heroEditable(s, "a"), true);
  const r = G.confirmReady(s, "a", T0 + 5 * MIN + 1);
  assert.equal(G.heroEditable(r.state, "a"), false, "купить и поменять нельзя");
  assert.equal(G.heroEditable(r.state, "b"), true, "второй ещё может закупиться");
});

test("готовность вне запасной минуты не принимается", () => {
  assert.throws(() => G.confirmReady(active(), "a", T0), /запасной/);
  const s = G.advanceGauntlet(active(), T0 + 5 * MIN).state;
  const r = G.confirmReady(s, "a", T0 + 5 * MIN);
  assert.throws(() => G.confirmReady(r.state, "a", T0 + 5 * MIN), /уже подтвердили/);
});

test("призы: 500 за первую дуэль, 1000 за вторую, решающая без приза; победитель последней выигрывает режим", () => {
  let s = G.advanceGauntlet(active(), T0 + 5 * MIN).state;
  s = G.advanceGauntlet(s, T0 + 6 * MIN).state;
  s = G.finishDuel(s, "a", T0 + 7 * MIN);
  assert.equal(s.prizes.a, 500);
  assert.equal(s.stage, "prep");
  assert.equal(s.stageEndsAt, T0 + 12 * MIN, "вторая прокачка 5 минут");
  s = G.advanceGauntlet(s, T0 + 12 * MIN).state;
  s = G.advanceGauntlet(s, T0 + 13 * MIN).state;
  s = G.finishDuel(s, "b", T0 + 14 * MIN);
  assert.deepEqual(s.prizes, { a: 500, b: 1000 });
  assert.equal(s.stage, "prep");
  s = G.advanceGauntlet(s, T0 + 19 * MIN).state;
  s = G.advanceGauntlet(s, T0 + 20 * MIN).state;
  s = G.finishDuel(s, "b", T0 + 21 * MIN);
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
  assert.equal(G.gauntletTimeLeft(s, T0 + MIN), 4 * MIN);
  assert.equal(G.gauntletTimeLeft(G.advanceGauntlet(s, T0 + 5 * MIN).state, T0 + 5 * MIN), MIN);
  const duel = G.advanceGauntlet(G.advanceGauntlet(s, T0 + 6 * MIN).state, T0 + 6 * MIN).state;
  assert.equal(G.gauntletTimeLeft(duel, T0 + 6 * MIN), null);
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

  const reserve = G.advanceGauntlet(active(), T0 + 5 * MIN).state;
  assert.equal(G.forfeitGauntlet(reserve, "b").winner, "a", "сдаёт второй — побеждает первый");

  const duelState = { ...G.advanceGauntlet(G.advanceGauntlet(active(), T0 + 5 * MIN).state, T0 + 6 * MIN).state, duelIndex: 1, prizes: { a: 500, b: 0 }, wins: { a: 1, b: 0 } };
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

