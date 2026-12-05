const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { buildSync } = require("esbuild");

/** Клиент режима «Пять минут»: перевод вида в арену, подписи и плашка. */
const temp = fs.mkdtempSync(path.join(process.cwd(), "node_modules", ".sumrak-gauntlet-client-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));

function load(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    jsx: "automatic",
    external: ["react", "react-dom", "react/jsx-runtime"],
  });
  return require(outfile);
}

const G = load("src/net/gauntlet.ts", "gauntlet-client");
const { GauntletBanner } = load("src/components/GauntletBanner.tsx", "gauntlet-banner");

function view(extra = {}) {
  return {
    id: "g1",
    status: "active",
    stage: "prep",
    duelIndex: 0,
    duelsTotal: 3,
    stageEndsAt: 0,
    serverNow: 0,
    timeLeft: 420_000,
    yourSide: "a",
    ready: false,
    canEdit: true,
    wins: { a: 0, b: 0 },
    prizes: { a: 0, b: 0 },
    winner: null,
    you: { name: "Аня", hero: { name: "Аня" }, run: null },
    opponent: { id: "o1", name: "Борис", portrait: null, ready: false, reveal: null },
    prizeTable: [500, 1000, 0],
    duel: null,
    ...extra,
  };
}

test("вид режима переводится в арену дуэли: стороны, ход и статус", () => {
  const duel = {
    id: "d1",
    a: { userId: "u-a", name: "Аня" },
    b: { userId: "u-b", name: "Борис" },
    turn: "b",
    round: 2,
    deadline: 123,
    winner: null,
  };
  const d = G.duelDetailOf(view({ stage: "duel", duel, yourSide: "b" }));
  assert.equal(d.challengerId, "u-a");
  assert.equal(d.opponentId, "u-b");
  assert.equal(d.yourSide, "b");
  assert.equal(d.turn, "u-b", "ход у стороны b — это соперник вызывающего");
  assert.equal(d.status, "active");
  assert.equal(d.winner, null);
  assert.equal(d.state, duel);
});

test("после победы в дуэли статус финальный, победитель — по id игрока", () => {
  const duel = { id: "d1", a: { userId: "u-a", name: "Аня" }, b: { userId: "u-b", name: "Борис" }, turn: "a", round: 1, deadline: 0, winner: "b" };
  const d = G.duelDetailOf(view({ stage: "prep", duel }));
  assert.equal(d.status, "finished");
  assert.equal(d.winner, "u-b");
});

test("без дуэли перевода нет", () => {
  assert.equal(G.duelDetailOf(view({ duel: null })), null);
});

test("время m:ss и подписи этапов", () => {
  assert.equal(G.clock(299_400), "5:00", "округляем вверх, чтобы не показать 4:59 сразу");
  assert.equal(G.clock(65_000), "1:05");
  assert.equal(G.clock(-5), "0:00");
  assert.equal(G.clock(null), "0:00");
  assert.equal(G.stageLabel({ stage: "reserve", status: "active" }), "Запасная минута");
  assert.equal(G.stageLabel({ stage: "duel", status: "finished" }), "Режим окончен");
});

test("снимок соперника: уровень, архетип, характеристики, навыки и снаряжение", () => {
  const rows = G.revealRows({
    name: "Борис",
    level: 7,
    archetype: "bulwark",
    stats: { str: 5, agi: 2, int: 1 },
    skillRanks: { a: 2, b: 0, c: 1 },
    equip: {
      mainHand: { identified: true, item: { baseId: "sword" } },
      head: null,
      body: { identified: false, item: { name: "Кольчуга" } },
    },
  });
  const byLabel = Object.fromEntries(rows.map((r) => [r.label, r.value]));
  assert.equal(byLabel["Уровень"], "7");
  assert.equal(byLabel["Архетип"], "bulwark");
  assert.equal(byLabel["СИЛ / ЛОВ / ИНТ"], "5 / 2 / 1");
  assert.equal(byLabel["Навыки"], "открыто веток: 2");
  assert.match(byLabel["Снаряжение"], /Кольчуга/);
});

test("плашка: прокачка показывает таймер и соперника, закрытый герой — отметка", () => {
  const prep = renderToStaticMarkup(
    React.createElement(GauntletBanner, { view: view(), at: Date.now(), onReady: () => {}, onCommunity: () => {}, onLeave: () => {} }),
  );
  assert.match(prep, /Прокачка/);
  assert.match(prep, /Борис/);
  assert.equal(prep.includes("готов"), false, "в прокачке кнопки «готов» нет");

  const reserve = renderToStaticMarkup(
    React.createElement(GauntletBanner, {
      view: view({ stage: "reserve", ready: true, timeLeft: 30_000 }),
      at: Date.now(),
      onReady: () => {},
      onCommunity: () => {},
      onLeave: () => {},
    }),
  );
  assert.match(reserve, /герой закрыт/);
  assert.equal(reserve.includes(">готов<"), false, "после «Готов» кнопки нет");

  const finished = renderToStaticMarkup(
    React.createElement(GauntletBanner, {
      view: view({ status: "finished", stage: "done", winner: "a", wins: { a: 2, b: 1 } }),
      at: Date.now(),
      onReady: () => {},
      onCommunity: () => {},
      onLeave: () => {},
    }),
  );
  assert.match(finished, /вернуться в основную игру/, "после окончания выход в основную игру");
  assert.match(finished, /победил вы/);
});

test("плашка: «сдаться» есть, пока режим идёт, и пропадает после конца", () => {
  const props = { at: Date.now(), onReady: () => {}, onForfeit: () => {}, onCommunity: () => {}, onLeave: () => {} };
  const running = renderToStaticMarkup(React.createElement(GauntletBanner, { ...props, view: view() }));
  assert.match(running, /сдаться/);
  const over = renderToStaticMarkup(
    React.createElement(GauntletBanner, { ...props, view: view({ status: "finished", stage: "done", winner: "b" }) }),
  );
  assert.equal(over.includes(">сдаться<"), false, "после конца режима сдаваться нечем");
});

