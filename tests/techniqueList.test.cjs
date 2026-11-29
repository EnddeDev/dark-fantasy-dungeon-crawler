const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-tlist-"));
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

function withRandom(value, fn) {
  const real = Math.random;
  Math.random = () => value;
  try { return fn(); } finally { Math.random = real; }
}

/** Герой с двумя оружиями в руках: у каждого свой приём. */
function heroWithTwoWeapons(mainSkill, offSkill, stats = {}) {
  const main = content.createGearItem({ baseId: "knife", rarity: "rare", wear: "new", identified: true, level: 5 });
  main.skillId = mainSkill;
  const off = content.createGearItem({ baseId: "knife", rarity: "rare", wear: "new", identified: true, level: 5 });
  off.skillId = offSkill;
  const p = PlayerFactory.createInitial();
  for (const k of Object.keys(p.equip)) p.equip[k] = null;
  p.armory = [main, off];
  p.equip = { ...p.equip, mainHand: main.uid, offHand: off.uid };
  p.stats = { ...p.stats, str: 8, agi: 8, int: 20, ...stats };
  return p;
}

function fight(p) {
  const b = battle.newBattle(p, 1, false, "classic", 0, 0);
  b.queue = ["p", "e"]; b.idx = 0;
  b.p.concentration = 5;
  b.p.stamina = b.p.staminaMax;
  b.p.techCds = {};
  b.enemy.hp = 5000; b.enemy.maxHp = 5000; b.enemy.armor = 0;
  b.enemy.effects = []; b.enemy.effectPower = {};
  b.enemy.def = { ...b.enemy.def, id: "fixture", race: "none", type: "strong" };
  return b;
}

test("приёмы обеих рук попадают в список боя, у каждого свой откат", () => {
  const b = fight(heroWithTwoWeapons("snake_bite", "lunge"));
  const ids = b.p.techniques.map((t) => t.id);
  assert.ok(ids.includes("snake_bite"), "приём главной руки в списке");
  assert.ok(ids.includes("lunge"), "приём левой руки в списке");
  const snake = b.p.techniques.find((t) => t.id === "snake_bite");
  assert.ok(snake.source, "у приёма указан источник");

  const first = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill", id: "snake_bite" }));
  assert.ok(first.p.techCds.snake_bite > 0, "укус ушёл на перезарядку");
  /* Укус завершает ход героя: следующий приём — уже в его новом ходу. */
  first.queue = ["p", "e"]; first.idx = 0;
  const second = withRandom(0.99, () => battle.playerAct(first, { type: "weapon_skill", id: "lunge" }));
  assert.ok(second.p.techCds.lunge > 0, "выпад применился и тоже ушёл на перезарядку");

  second.queue = ["p", "e"]; second.idx = 0;
  const again = withRandom(0.99, () => battle.playerAct(second, { type: "weapon_skill", id: "snake_bite" }));
  assert.ok(again.log.some((l) => l.text.includes("перезаряжается")), "пока укус на перезарядке, он не применяется");
});

test("приём из открытого узла дерева навыков доступен в бою, закрытый — нет", () => {
  const tree = archetypeSkills.skillBranchesOf("barbarian");
  const node = tree.flatMap((br) => br.nodes).find((n) => n.kind === "technique" && n.technique === "rage_sweep");
  assert.ok(node, "у варвара есть узел приёма «Яростный размах»");

  const closed = heroWithTwoWeapons("snake_bite", "lunge");
  closed.archetype = "barbarian";
  closed.skillRanks = {};
  assert.ok(!battle.derived(closed).techniques.some((t) => t.id === "rage_sweep"), "без ранга приёма нет");

  const pl = heroWithTwoWeapons("snake_bite", "lunge");
  pl.archetype = "barbarian";
  pl.skillRanks = { [node.id]: 1 };
  const d = battle.derived(pl);
  const tech = d.techniques.find((t) => t.id === "rage_sweep");
  assert.ok(tech, "открытый приём дерева в списке");
  assert.equal(tech.source, "дерево навыков");

  const b = fight(pl);
  const after = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill", id: "rage_sweep" }));
  assert.ok(after.p.techCds.rage_sweep > 0, "приём дерева используется и уходит на перезарядку");
});

test("неизвестный id приёма не применяется", () => {
  const b = fight(heroWithTwoWeapons("snake_bite", "lunge"));
  const after = battle.playerAct(b, { type: "weapon_skill", id: "no_such_technique" });
  assert.deepEqual(after.p.techCds, {}, "перезарядка не запущена");
  assert.equal(after.enemy.hp, b.enemy.hp, "удара не было");
  assert.ok(after.log.some((l) => l.text.includes("нет у героя")));
});
