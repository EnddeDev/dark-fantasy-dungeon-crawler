const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-duel-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));

function load(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [entry], outfile, bundle: true, platform: "node", format: "cjs" });
  return require(outfile);
}

const duel = load("src/game/duel.ts", "duel");
const content = load("src/game/content.ts", "content");

function player(extra = {}) {
  return {
    name: "Покоритель", level: 4, xp: 0, statPoints: 0,
    stats: { str: 5, agi: 5, int: 5 }, hp: 100, gold: 0,
    bag: { potion_s: 2 }, knownRecipes: [], armory: [], passives: [], kills: 0, shopLevel: 1,
    statuses: { wound: 0, curse: 0, poison: 0 },
    equip: { mainHand: null, offHand: null, head: null, body: null, feet: null, wrists: null, ring1: null, ring2: null, amulet: null },
    ...extra,
  };
}

test("duel fighters reuse dungeon formulas: hp, weapon damage, evade and crit", () => {
  const weapon = content.createGearItem({ baseId: "sword", level: 1, wear: "worn", rarity: "common", identified: true });
  const p = player({ armory: [weapon], equip: { ...player().equip, mainHand: weapon.uid } });
  const f = duel.fighterFromPlayer("u1", p);
  assert.ok(f.maxHp >= 50, `здоровье от Силы: ${f.maxHp}`);
  assert.equal(f.hp, f.maxHp);
  assert.ok(f.hit[1] >= f.hit[0]);
  assert.ok(f.evade > 0.2 && f.evade < 0.3, `уклонение 5% за Ловкость: ${f.evade}`);
  assert.ok(f.crit > 0.05);
  assert.equal(f.ap, 4, "действия за ход ограничены четырьмя");
  assert.equal(f.potions, 2);
});

test("attack, guard, potion and turn order follow the 20 second rules", () => {
  const a = duel.fighterFromPlayer("a", player({ name: "Аня" }));
  const b = duel.fighterFromPlayer("b", player({ name: "Боря" }));
  const state = {
    id: "d1", a, b, turn: "a", round: 1, apLeft: 1, winner: null, log: [],
    deadline: Date.now() + duel.DUEL_TURN_MS, seq: 0,
  };
  assert.equal(duel.duelActionError(state, "b", { type: "attack" }), "Сейчас ход соперника");
  assert.equal(duel.duelActionError(state, "a", { type: "attack" }), null);

  /* Защита не заканчивает ход и не тратит действие: ход остаётся у игрока. */
  const guard = duel.duelAction(state, "a", { type: "guard" }, Date.now());
  assert.equal(guard.turn, "a", "защита не заканчивает ход");
  assert.equal(guard.apLeft, 1, "защита не тратит действие");
  assert.equal(guard.a.guard, true);
  assert.equal(guard.a.stamina, state.a.stamina - 10, "защита тратит выносливость");

  /* Защита снимается, когда ход переходит к самому игроку. */
  const passed = duel.duelAction(guard, "a", { type: "pass" }, Date.now());
  assert.equal(passed.turn, "b");
  assert.equal(passed.a.guard, true, "защита держится весь ход соперника");
  const back = duel.duelAction(passed, "b", { type: "pass" }, Date.now());
  assert.equal(back.turn, "a");
  assert.equal(back.a.guard, false, "защита снимается в начале собственного хода");

  const hurt = { ...guard, turn: "b", apLeft: 4 };
  hurt.a.hp = 40;
  hurt.b.potions = 2;
  const healed = duel.duelAction(hurt, "b", { type: "potion" }, Date.now());
  assert.equal(healed.b.potions, 1);
  assert.ok(healed.b.hp >= healed.b.maxHp - 1 || healed.b.hp > 40);

  const hit = duel.duelAction({ ...state, apLeft: 4 }, "a", { type: "attack" }, Date.now());
  assert.ok(hit.b.hp <= b.hp, "удар не лечит врага");
  assert.ok(hit.log.length > 0);
});

test("timeout passes the turn, and a killing blow ends the duel", () => {
  const state = {
    id: "d2",
    a: duel.fighterFromPlayer("a", player({ name: "Аня" })),
    b: duel.fighterFromPlayer("b", player({ name: "Боря" })),
    turn: "a", round: 1, apLeft: 2, winner: null, log: [], deadline: Date.now() - 1, seq: 0,
  };
  const timed = duel.duelTimeout(state, Date.now());
  assert.equal(timed.turn, "b");
  assert.equal(timed.round, 1);
  assert.match(timed.log.join(" "), /20 секунд/);
  assert.equal(duel.duelTimeout(timed, Date.now()).seq, timed.seq, "ход не пропадает дважды");

  const lethal = { ...state, deadline: Date.now() + 1000, apLeft: 1 };
  lethal.b.hp = 1;
  const over = duel.duelAction(lethal, "a", { type: "pass" }, Date.now());
  assert.equal(over.winner, null, "пропуск хода не убивает");
  const killed = duel.duelAction({ ...lethal, apLeft: 4 }, "a", { type: "attack" }, Date.now());
  if (killed.winner) {
    assert.equal(killed.winner, "a");
    assert.equal(killed.b.hp <= 0, true);
    assert.equal(duel.duelAction(killed, "b", { type: "attack" }, Date.now()).seq, killed.seq, "после победы ходов нет");
  }
});

test("очерёдность дуэли: текущий ход с остатком действий, затем чередование сторон с полным запасом", () => {
  const st = duel.createDuel("d-queue", { userId: "u1", player: player({ stats: { str: 5, agi: 2, int: 5 } }) }, { userId: "u2", player: player({ stats: { str: 5, agi: 3, int: 5 } }) }, 0);
  const q0 = duel.duelTurnQueue(st, 4);
  assert.deepEqual(q0.map((s) => s.side), ["a", "b", "a", "b"]);
  assert.equal(q0[0].ap, st.apLeft, "первый ход — остаток действий текущей стороны");
  assert.equal(q0[1].ap, st.b.ap, "следом — полный запас соперника");
  assert.equal(q0[2].ap, st.a.ap);

  const after = duel.duelAction(st, "a", { type: "pass" }, 0);
  const q1 = duel.duelTurnQueue(after, 3);
  assert.equal(q1[0].side, "b", "после хода «a» очередь у «b»");
  assert.equal(q1[0].ap, after.b.ap);
  assert.deepEqual(duel.duelTurnQueue({ ...st, winner: "a" }, 3), [], "после победы очереди нет");
});
