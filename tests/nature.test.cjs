const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-nature-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
function load(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [entry], outfile, bundle: true, platform: "node", format: "cjs", external: ["react", "react-dom", "react/jsx-runtime"] });
  return require(outfile);
}
const battle = load("src/game/battle.ts", "battle");
const content = load("src/game/content.ts", "content");
const { PlayerFactory } = load("src/model/PlayerFactory.ts", "player-factory");
const effects = load("src/game/effects.ts", "effects");

function withRandom(value, fn) {
  const real = Math.random;
  Math.random = () => value;
  try { return fn(); } finally { Math.random = real; }
}

/** Варвар с секирой (приёмы не тратят ОЗ): все ранги «Природной ярости» открыты. */
function natureHero(extra = {}) {
  const main = content.createGearItem({ baseId: "knife", rarity: "rare", wear: "new", identified: true, level: 5 });
  main.skillId = "snake_bite";
  const p = PlayerFactory.createInitial();
  for (const k of Object.keys(p.equip)) p.equip[k] = null;
  p.armory = [main];
  p.equip = { ...p.equip, mainHand: main.uid };
  p.stats = { ...p.stats, str: 14, agi: 4, int: 20 };
  const ranks = {
    nature_p1: 3, nature_p2: 3, nature_p5: 3, nature_p3: 2, nature_n1: 2, nature_p4: 2,
    nature_n2: 2, nature_p6: 2, nature_t1: 1, nature_t2: 1, nature_t3: 1, nature_t4: 1, nature_p7: 1,
  };
  return { ...p, archetype: "barbarian", level: 15, skillRanks: { ...ranks, ...extra } };
}

function fight(p) {
  const b = battle.newBattle(p, 1, false, "classic", 0, 0);
  b.queue = ["p", "e"];
  b.idx = 0;
  b.p.concentration = 5;
  b.p.stamina = b.p.staminaMax;
  b.p.techCds = {};
  b.enemy.hp = 5000;
  b.enemy.maxHp = 5000;
  b.enemy.armor = 0;
  b.enemy.effects = [];
  b.enemy.effectPower = {};
  b.enemy.def = { ...b.enemy.def, id: "fixture", race: "none", type: "strong" };
  return b;
}

test("стихийный приём даёт заряд; Стихийный удар тратит накопленные и сразу даёт один новый", () => {
  const b = fight(natureHero());
  b.p.skillState = { ...(b.p.skillState ?? {}), charge: 3 };
  const after = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill", id: "nature_strike" }));
  assert.equal(after.p.skillState.charge, 1, "3 заряда потрачены, +1 за применение");
});

test("заряды стихий не превышают пяти", () => {
  const b = fight(natureHero());
  b.p.skillState = { ...(b.p.skillState ?? {}), charge: 5 };
  const after = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill", id: "nature_blast" }));
  assert.equal(after.p.skillState.charge, 5, "предел 5");
});

test("Щит ярости: каждый новый заряд даёт барьер", () => {
  const b = fight(natureHero());
  const before = b.p.barrier ?? 0;
  const after = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill", id: "nature_blast" }));
  assert.ok((after.p.barrier ?? 0) > before, "барьер вырос за новый заряд");
});

test("Озлобление не питает «Природу»: стаки Берсерка не тратятся Стихийным ударом", () => {
  const b = fight(natureHero());
  b.p.skillState = { ...(b.p.skillState ?? {}), fury: 4, charge: 0 };
  const after = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill", id: "nature_strike" }));
  assert.equal(after.p.skillState.fury, 4, "стаки Озлобления не сгорели");
  assert.equal(after.p.skillState.charge, 1, "заряд начислен от стихийного приёма");
});

test("стихийные заряды видны в бою: фишка с числом зарядов и приростом стихийного урона", () => {
  const b = fight(natureHero());
  assert.equal(effects.playerEffectChips(b).some((c) => c.id === "charge"), false, "без зарядов фишки нет");
  b.p.skillState = { ...(b.p.skillState ?? {}), charge: 3 };
  const chip = effects.playerEffectChips(b).find((c) => c.id === "charge");
  assert.ok(chip, "фишка есть");
  assert.equal(chip.polarity, "good");
  assert.equal(chip.badge, "×3");
  /* Вихрь ярости (P3) ранг 2: +3% стихийного урона за заряд, три заряда — +9%. */
  assert.deepEqual(chip.boosts, [{ stat: "Стихийный урон", value: "+9%" }]);
  assert.ok(effects.EFFECT_ICON_IDS.includes("charge"), "иконка charge зарегистрирована");
});
