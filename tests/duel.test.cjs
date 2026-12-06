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
    bag: { potion_s: 2 }, pouch: ["potion_s", null, null, null, null], knownRecipes: [], armory: [], passives: [], kills: 0, shopLevel: 1,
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
  assert.ok(Array.isArray(f.skills), "приёмы — список");
  assert.equal(f.items.find((i) => i.id === "potion_s")?.count, 2);
});

test("attack, guard, potion and turn order follow the 20 second rules", () => {
  const a = duel.fighterFromPlayer("a", player({ name: "Аня" }));
  const b = duel.fighterFromPlayer("b", player({ name: "Боря" }));
  const state = {
    id: "d1", a, b, turn: "a", round: 1, winner: null, log: [],
    deadline: Date.now() + duel.DUEL_TURN_MS, seq: 0,
  };
  assert.equal(duel.duelActionError(state, "b", { type: "attack" }), "Сейчас ход соперника");
  assert.equal(duel.duelActionError(state, "a", { type: "attack" }), null);

  /* Защита не заканчивает ход: ход остаётся у игрока. */
  const guard = duel.duelAction(state, "a", { type: "guard" }, Date.now());
  assert.equal(guard.turn, "a", "защита не заканчивает ход");
  assert.equal(guard.a.guard, true);
  assert.equal(guard.a.stamina, state.a.stamina - 10, "защита тратит выносливость");

  /* Защита снимается, когда ход переходит к самому игроку. */
  const passed = duel.duelAction(guard, "a", { type: "pass" }, Date.now());
  assert.equal(passed.turn, "b");
  assert.equal(passed.a.guard, true, "защита держится весь ход соперника");
  const back = duel.duelAction(passed, "b", { type: "pass" }, Date.now());
  assert.equal(back.turn, "a");
  assert.equal(back.a.guard, false, "защита снимается в начале собственного хода");

  const hurt = { ...guard, turn: "b" };
  hurt.a.hp = 40;
  const healed = duel.duelAction(hurt, "b", { type: "item", id: "potion_s" }, Date.now());
  assert.equal(healed.b.items.find((i) => i.id === "potion_s")?.count, 1);
  assert.ok(healed.b.hp >= healed.b.maxHp - 1 || healed.b.hp > 40);

  const hit = duel.duelAction(state, "a", { type: "attack" }, Date.now());
  assert.ok(hit.b.hp <= b.hp, "удар не лечит врага");
  assert.ok(hit.log.length > 0);
});

test("timeout passes the turn, and a killing blow ends the duel", () => {
  const state = {
    id: "d2",
    a: duel.fighterFromPlayer("a", player({ name: "Аня" })),
    b: duel.fighterFromPlayer("b", player({ name: "Боря" })),
    turn: "a", round: 1, winner: null, log: [], deadline: Date.now() - 1, seq: 0,
  };
  const timed = duel.duelTimeout(state, Date.now());
  assert.equal(timed.turn, "b");
  assert.equal(timed.round, 1);
  assert.match(timed.log.join(" "), /20 секунд/);
  assert.equal(duel.duelTimeout(timed, Date.now()).seq, timed.seq, "ход не пропадает дважды");

  const lethal = { ...state, deadline: Date.now() + 1000 };
  lethal.b.hp = 1;
  const over = duel.duelAction(lethal, "a", { type: "pass" }, Date.now());
  assert.equal(over.winner, null, "пропуск хода не убивает");
  const killed = duel.duelAction(lethal, "a", { type: "attack" }, Date.now());
  if (killed.winner) {
    assert.equal(killed.winner, "a");
    assert.equal(killed.b.hp <= 0, true);
    assert.equal(duel.duelAction(killed, "b", { type: "attack" }, Date.now()).seq, killed.seq, "после победы ходов нет");
  }
});

test("очерёдность дуэли: текущая сторона, затем соперник; пусто после победы", () => {
  const st = duel.createDuel("d-queue", { userId: "u1", player: player() }, { userId: "u2", player: player() }, 0);
  assert.deepEqual(duel.duelTurnQueue(st, 3), ["a", "b", "a"]);
  const after = duel.duelAction(st, "a", { type: "pass" }, 0);
  assert.equal(duel.duelTurnQueue(after, 2)[0], "b", "после пропуска очередь у «b»");
  assert.deepEqual(duel.duelTurnQueue({ ...st, winner: "a" }, 3), [], "после победы очереди нет");
});

function skillFixture(id, cooldown, extra = {}) {
  return { id, name: `Приём ${id}`, source: "оружие", intReq: 1, cooldown, scaleMult: 1, scaleStat: "str", statValue: 5, ...extra };
}

test("ход держится, пока есть выносливость, и кончается сам, когда её не хватает", () => {
  const st = duel.createDuel("d-long", { userId: "u1", player: player() }, { userId: "u2", player: player() }, 0);
  const first = duel.duelAction(st, "a", { type: "attack" }, 0);
  assert.equal(first.turn, "a", "после удара ход ещё у игрока, пока есть выносливость");
  const second = duel.duelAction(first, "a", { type: "attack" }, 0);
  assert.equal(second.turn, "a", "второе действие в том же ходу");
  assert.equal(second.deadline, 0 + duel.DUEL_TURN_MS, "время на ход начинается заново после действия");

  /* Выносливости ровно на один удар: после него действий больше нет, ход переходит сам. */
  const tight = duel.createDuel("d-tight", { userId: "u1", player: player() }, { userId: "u2", player: player() }, 0);
  tight.a.stamina = duel.duelAttackCost(tight.a);
  tight.a.items = [];
  const done = duel.duelAction(tight, "a", { type: "attack" }, 0);
  assert.equal(done.turn, "b", "выносливость кончилась — ход перешёл сопернику");
});

test("приём выбирается из списка: у каждого своя перезарядка", () => {
  const st = duel.createDuel("d-skill", { userId: "u1", player: player() }, { userId: "u2", player: player() }, 0);
  st.a.skills = [skillFixture("x1", 2), skillFixture("x2", 1)];
  st.a.skillCds = {};
  st.a.concentration = 5;
  assert.equal(duel.duelActionError(st, "a", { type: "technique", id: "x1" }), null);
  assert.match(duel.duelActionError(st, "a", { type: "technique", id: "nope" }), /нет/);

  const used = duel.duelAction(st, "a", { type: "technique", id: "x2" }, 0);
  assert.equal(used.a.skillCds.x2, 1, "перезарядка записана у выбранного приёма");
  assert.equal(used.a.skillCds.x1 ?? 0, 0, "другой приём не заблокирован");
  assert.match(duel.duelActionError(used, "a", { type: "technique", id: "x2" }), /перезаряжается/);
  assert.equal(duel.duelActionError(used, "a", { type: "technique", id: "x1" }), null);

  const turned = duel.duelAction(duel.duelAction(used, "a", { type: "pass" }, 0), "b", { type: "pass" }, 0);
  assert.equal(turned.a.skillCds.x2, 0, "перезарядка уменьшилась за ход");
  assert.equal(duel.duelActionError(turned, "a", { type: "technique", id: "x2" }), null);
});

test("старая дуэль с одним приёмом переходит на список приёмов", () => {
  const legacy = duel.createDuel("d-old", { userId: "u1", player: player() }, { userId: "u2", player: player() }, 0);
  const a = { ...legacy.a, skill: { name: "Старый", intReq: 1, cooldown: 3, scaleMult: 1, scaleStat: "str" }, skillStat: 4, cooldown: 2, ap: 2 };
  delete a.skills;
  delete a.skillCds;
  const old = { ...legacy, a, apLeft: 2 };
  delete old.apLeft;
  const fixed = duel.normalizeDuel(old);
  assert.equal(fixed.a.skills.length, 1);
  assert.equal(fixed.a.skills[0].id, "weapon");
  assert.equal(fixed.a.skills[0].statValue, 4);
  assert.equal(fixed.a.skillCds.weapon, 2, "перезарядка сохранена");
  assert.equal("ap" in fixed.a, false);
});
