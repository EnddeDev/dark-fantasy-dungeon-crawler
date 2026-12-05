/* Сумка в дуэли: состав снимка, применение предметов, причины блокировки, миграция старых дуэлей. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-duel-items-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
function load(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [entry], outfile, bundle: true, platform: "node", format: "cjs" });
  return require(outfile);
}
const duel = load("src/game/duel.ts", "duel");
const content = load("src/game/content.ts", "content");

const EMPTY_EQUIP = { mainHand: null, offHand: null, head: null, body: null, feet: null, wrists: null, ring1: null, ring2: null, amulet: null };
function player(extra = {}) {
  return {
    name: "Покоритель", level: 4, xp: 0, statPoints: 0,
    stats: { str: 5, agi: 5, int: 5 }, hp: 100, gold: 0,
    bag: {}, pouch: [null, null, null, null, null], knownRecipes: [], armory: [], passives: [], kills: 0, shopLevel: 1,
    statuses: { wound: 0, curse: 0, poison: 0 },
    equip: { ...EMPTY_EQUIP }, ...extra,
  };
}
const pouchOf = (...ids) => [...ids, null, null, null, null, null].slice(0, 5);
const withRandom = (value, fn) => {
  const rnd = Math.random;
  Math.random = () => value;
  try { return fn(); } finally { Math.random = rnd; }
};
/** Состояние дуэли: оба бойца без брони и уклонения, удар предсказуем. */
function duelState({ pa = {}, pb = {}, a = {}, b = {} } = {}) {
  const fa = duel.fighterFromPlayer("a", player(pa));
  const fb = duel.fighterFromPlayer("b", player({ name: "Боря", ...pb }));
  Object.assign(fa, { crit: 0, evade: 0, procs: {}, coat: null, ...a });
  Object.assign(fb, { crit: 0, evade: 0, armor: 0, hp: 500, maxHp: 500, procs: {}, coat: null, ...b });
  return { id: "i1", a: fa, b: fb, turn: "a", round: 1, winner: null, log: ["старт"], logTypes: [null], deadline: Date.now() + duel.DUEL_TURN_MS, seq: 0, hits: [] };
}
const useItem = (s, id, side = "a") => withRandom(0.45, () => duel.duelAction(s, side, { type: "item", id }, Date.now()));

test("в дуэль попадают предметы слотов сумки с количеством из рюкзака; предметы вне сумки — нет", () => {
  const s = duelState({ pa: { bag: { potion_m: 3, scroll_fire: 2, potion_s: 5 }, pouch: pouchOf("potion_m", "scroll_fire") } });
  const ids = s.a.items.map((i) => i.id).sort();
  assert.deepEqual(ids, ["potion_m", "scroll_fire"], "potion_s не в слотах — не попадает");
  assert.equal(s.a.items.find((i) => i.id === "potion_m").count, 3);
  assert.equal(s.a.items.find((i) => i.id === "scroll_fire").kind, "scroll");
});

test("масло вне слотов сумки в дуэль не попадает", () => {
  const s = duelState({ pa: { bag: { oil_fire_bad: 2 }, pouch: pouchOf() } });
  assert.equal(s.a.items.length, 0);
});

test("большое зелье лечит свою силу, а не фиксированные 28", () => {
  const s = duelState({ pa: { bag: { potion_l: 1 }, pouch: pouchOf("potion_l") } });
  s.a.maxHp = 500;
  s.a.hp = 10;
  const after = useItem(s, "potion_l");
  assert.equal(after.a.hp, 170, "+160 силы большого зелья");
  assert.equal(after.a.items.length, 0, "предмет израсходован");
});

test("свиток огня: магический урон по ИНТ, броня не режет", () => {
  const s = duelState({ pa: { bag: { scroll_fire: 1 }, pouch: pouchOf("scroll_fire") }, b: { armor: 500 } });
  const before = s.b.hp;
  const after = useItem(s, "scroll_fire");
  const expected = Math.round(24 + 4 * 5);
  assert.equal(before - after.b.hp, expected, `урон свитка ${before - after.b.hp}, ожидалось ${expected}`);
});

test("свиток с порогом ИНТ отклоняется, пока герой не набрал нужный ИНТ", () => {
  const s = duelState({ pa: { bag: { scroll_fire: 1 }, pouch: pouchOf("scroll_fire"), stats: { str: 5, agi: 5, int: 1 } } });
  assert.match(duel.duelActionError(s, "a", { type: "item", id: "scroll_fire" }), /Интеллект/);
});

test("метательный кинжал — физический урон, броня цели режет его", () => {
  const s = duelState({ pa: { bag: { throwing_knife: 1 }, pouch: pouchOf("throwing_knife") }, b: { armor: 0 } });
  const soft = useItem(s, "throwing_knife");
  const s2 = duelState({ pa: { bag: { throwing_knife: 1 }, pouch: pouchOf("throwing_knife") }, b: { armor: 6 } });
  const hard = useItem(s2, "throwing_knife");
  assert.ok(s.b.hp - soft.b.hp > s2.b.hp - hard.b.hp, "с броней урона меньше");
});

test("яд из метательного накладывает периодический эффект яда", () => {
  const s = duelState({ pa: { bag: { poison_dart: 1 }, pouch: pouchOf("poison_dart") } });
  const after = useItem(s, "poison_dart");
  assert.ok(after.b.effects.some((e) => e.kind === "poison"), "яд наложен");
});

test("антидот снимает периодические эффекты героя", () => {
  const s = duelState({
    pa: { bag: { antidote: 1 }, pouch: pouchOf("antidote") },
    a: { effects: [{ kind: "poison", name: "Яд", rounds: 3, value: 2, source: "b" }] },
  });
  const after = useItem(s, "antidote");
  assert.equal(after.a.effects.filter((e) => e.kind === "poison").length, 0, "яд снят");
});

test("порча и увядание: лечение цели запрещается на срок (увядание)", () => {
  const s = duelState({ pa: { bag: { wither_dust: 1 }, pouch: pouchOf("wither_dust") } });
  const after = useItem(s, "wither_dust");
  assert.ok(after.b.effects.some((e) => e.kind === "noheal"), "лечение запрещено");
});

test("предметы без боевого применения в дуэли не работают, с причиной", () => {
  const s = duelState({ pa: { bag: { elixir_rage: 1, field_torch: 1, scroll_creation: 1, scroll_shadow: 1 }, pouch: pouchOf("elixir_rage", "field_torch", "scroll_creation", "scroll_shadow") } });
  assert.match(duel.duelActionError(s, "a", { type: "item", id: "elixir_rage" }), /пока не действует/);
  assert.match(duel.duelActionError(s, "a", { type: "item", id: "field_torch" }), /на карте/);
  assert.match(duel.duelActionError(s, "a", { type: "item", id: "scroll_creation" }), /свитки не создаются/);
  assert.match(duel.duelActionError(s, "a", { type: "item", id: "scroll_shadow" }), /сбежать/);
});

test("предмет из сумки тратит выносливость и уменьшает количество", () => {
  const s = duelState({ pa: { bag: { potion_s: 2 }, pouch: pouchOf("potion_s") } });
  const before = s.a.stamina;
  const after = useItem(s, "potion_s");
  assert.equal(after.a.stamina, before - 5, "стоимость предмета — 5 выносливости");
  assert.equal(after.a.items.find((i) => i.id === "potion_s").count, 1);
});

test("старая дуэль: зелья и масла переводятся в предметы сумки", () => {
  const s = duelState({ pa: { bag: { potion_s: 1 }, pouch: pouchOf("potion_s") } });
  const legacy = { ...s, a: { ...s.a, potions: 2, oils: [{ id: "oil_fire_bad", name: "Плохое масло огня", oil: "fire", power: 5, cut: 0, coat: 3, count: 1 }] } };
  delete legacy.a.items;
  const fixed = duel.normalizeDuel(legacy);
  assert.equal(fixed.a.items.find((i) => i.id === "potion_s")?.count, 2, "зелья переведены");
  assert.equal(fixed.a.items.find((i) => i.id === "oil_fire_bad")?.count, 1, "масло переведено");
  assert.equal("potions" in fixed.a, false);
  assert.equal("oils" in fixed.a, false);
});
