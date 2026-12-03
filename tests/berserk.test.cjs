const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-berserk-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
function load(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [entry], outfile, bundle: true, platform: "node", format: "cjs", external: ["react", "react-dom", "react/jsx-runtime"] });
  return require(outfile);
}
const battle = load("src/game/battle.ts", "battle");
const content = load("src/game/content.ts", "content");
const archetypeSkills = load("src/game/archetypeSkills.ts", "archetype-skills");
const { PlayerFactory } = load("src/model/PlayerFactory.ts", "player-factory");
const effects = load("src/game/effects.ts", "effects");

function withRandom(value, fn) {
  const real = Math.random;
  Math.random = () => value;
  try { return fn(); } finally { Math.random = real; }
}

/** Варвар с секирой-приёмами «Берсерка»: ранги открыты вручную, приёмы проверяются в бою. */
function berserkHero(ranks) {
  const main = content.createGearItem({ baseId: "knife", rarity: "rare", wear: "new", identified: true, level: 5 });
  main.skillId = "snake_bite";
  const p = PlayerFactory.createInitial();
  for (const k of Object.keys(p.equip)) p.equip[k] = null;
  p.armory = [main];
  p.equip = { ...p.equip, mainHand: main.uid };
  p.stats = { ...p.stats, str: 14, agi: 4, int: 20 };
  return { ...p, archetype: "barbarian", level: 15, skillRanks: ranks };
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

/** Все ранги «Берсерка» открыты: путь через три под-ветки к Кровавому вихрю. */
const FULL_BERSERK = {
  berserk_p1: 3, berserk_p3: 2, berserk_t1: 1, berserk_p2: 3, berserk_p4: 2, berserk_t2: 1,
  berserk_p5: 3, berserk_p6: 2, berserk_t3: 1, berserk_t4: 1, berserk_p7: 1,
};

test("Ярый отпор: приём ставит защиту до начала следующего хода и не бьёт", () => {
  const b = fight(berserkHero({ berserk_p1: 1, berserk_p5: 1, berserk_p6: 1, berserk_t3: 1 }));
  assert.ok(b.p.techniques.some((t) => t.id === "berserk_guard"), "приём в списке боя");
  const after = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill", id: "berserk_guard" }));
  assert.equal(after.p.guard, true, "защита включена");
  assert.equal(after.enemy.hp, 5000, "урона нет");
});

test("Кровавый вихрь: Озлобление заполняется до максимума, два удара, стаки потрачены", () => {
  const b = fight(berserkHero(FULL_BERSERK));
  b.p.skillState = { ...(b.p.skillState ?? {}), fury: 0 };
  const after = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill", id: "berserk_vortex" }));
  /* Удар может уклониться: считаем отметки приёма в логе, а не попадания. */
  const hits = after.log.filter((l) => l.text.includes("[Приём: Кровавый вихрь"));
  assert.equal(hits.length, 2, "два удара");
  assert.equal(after.p.skillState.fury, 0, "стаки потрачены приёмом");
  assert.ok(after.p.techCds.berserk_vortex > 0, "уходит на перезарядку");
});

test("Яростный размах тратит стаки Озлобления", () => {
  const b = fight(berserkHero(FULL_BERSERK));
  b.p.skillState = { ...(b.p.skillState ?? {}), fury: 3 };
  const after = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill", id: "rage_sweep" }));
  assert.equal(after.p.skillState.fury, 0, "стаки потрачены");
});

test("Вихрь без Озлобления не даёт бонуса: без узла Кровавого вихря приёма в бою нет", () => {
  const b = fight(berserkHero({ ...FULL_BERSERK, berserk_t4: 0 }));
  assert.ok(!b.p.techniques.some((t) => t.id === "berserk_vortex"), "без T4 приёма нет");
});

test("дерево «Берсерк» открывает приём Ярого отпора только после Звериного ритма", () => {
  const branch = archetypeSkills.skillBranchById("berserk");
  const byId = Object.fromEntries(branch.nodes.map((n) => [n.id, n]));
  assert.deepEqual(archetypeSkills.skillParentIds(byId.berserk_t3), ["berserk_p6"]);
  assert.deepEqual(archetypeSkills.skillParentIds(byId.berserk_p6), ["berserk_p5"]);
});

test("варвар: три ветки «Берсерк», «Великан», «Природная ярость» — 13 узлов, связи внутри ветки, сходимость T4", () => {
  const skillsMod = archetypeSkills;
  const branches = skillsMod.skillBranchesOf("barbarian").filter((b) => ["berserk", "giant", "nature"].includes(b.id));
  assert.deepEqual(branches.map((b) => b.id).sort(), ["berserk", "giant", "nature"]);
  for (const br of branches) {
    assert.equal(br.nodes.length, 13, `${br.id}: 13 узлов`);
    const ids = new Set(br.nodes.map((n) => n.id));
    assert.equal(ids.size, 13, `${br.id}: id уникальны`);
    assert.equal(br.nodes.filter((n) => n.requires === null && !n.requiresAll).length, 3, `${br.id}: три корня, по одному на под-ветку`);
    for (const n of br.nodes) {
      for (const parent of [...(n.requiresAll ?? []), ...(n.requires ? [n.requires] : [])]) {
        assert.ok(ids.has(parent), `${br.id}: ${n.id} ссылается на ${parent} внутри ветки`);
      }
    }
    const techs = br.nodes.filter((n) => n.technique);
    assert.equal(techs.length, 4, `${br.id}: четыре приёма`);
    for (const t of techs) assert.ok(content.WEAPON_TECHNIQUES[t.technique], `${br.id}: техника ${t.technique} есть`);
    const converge = br.nodes.find((n) => n.requiresAll);
    assert.ok(converge, `${br.id}: есть узел сходимости`);
    assert.equal(converge.requiresAll.length, 3, `${br.id}: T4 требует три приёма-ветки`);
  }
});

test("Озлобление видно в бою: фишка «Озлобление» с числом стаков и приростом урона атаки", () => {
  const b = fight(berserkHero(FULL_BERSERK));
  assert.equal(effects.playerEffectChips(b).some((c) => c.id === "fury"), false, "без стаков фишки нет");
  b.p.skillState = { ...(b.p.skillState ?? {}), fury: 3 };
  const chip = effects.playerEffectChips(b).find((c) => c.id === "fury");
  assert.ok(chip, "фишка есть");
  assert.equal(chip.polarity, "good", "положительный эффект");
  assert.equal(chip.badge, "×3", "число стаков на иконке");
  assert.equal(chip.unit, "до траты");
  /* Ранг 3 «Озлобления»: +4% за стак, три стака — +12% к обычной атаке. */
  assert.deepEqual(chip.boosts, [{ stat: "Урон атаки", value: "+12%" }]);
  assert.ok(chip.details.some((d) => d.includes("Яростный размах")), "описание траты есть");
});
