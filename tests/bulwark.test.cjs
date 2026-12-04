const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-bulwark-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
function load(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [entry], outfile, bundle: true, platform: "node", format: "cjs", external: ["react", "react-dom", "react/jsx-runtime"] });
  return require(outfile);
}
const battle = load("src/game/battle.ts", "battle");
const content = load("src/game/content.ts", "content");
const skills = load("src/game/archetypeSkills.ts", "archetype-skills");
const { PlayerFactory } = load("src/model/PlayerFactory.ts", "player-factory");

function withRandom(value, fn) {
  const real = Math.random;
  Math.random = () => value;
  try { return fn(); } finally { Math.random = real; }
}

function bulwarkHero(ranks, extraEquip = null) {
  const p = PlayerFactory.createInitial();
  for (const k of Object.keys(p.equip)) p.equip[k] = null;
  let armory = [];
  if (extraEquip) {
    armory = [extraEquip];
    p.equip = { ...p.equip, body: extraEquip.uid };
  }
  p.armory = armory;
  p.stats = { ...p.stats, str: 14, agi: 4, int: 20 };
  return { ...p, archetype: "bulwark", level: 15, skillRanks: ranks };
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

test("Стена: 13 узлов; сходимость T4; спец P7 после T4; приёмы есть в пуле техник", () => {
  const br = skills.SKILL_BRANCHES.find((x) => x.id === "wall");
  assert.ok(br, "ветка есть");
  assert.equal(br.archetype, "bulwark");
  assert.equal(br.nodes.length, 13);
  const byId = Object.fromEntries(br.nodes.map((n) => [n.id, n]));
  assert.equal(byId.wall_p3.requires, "wall_p1", "Снятие груза требует Копящуюся броню");
  assert.equal(byId.wall_t1.requires, "wall_p3");
  assert.equal(byId.wall_t2.requires, "wall_p4");
  assert.equal(byId.wall_t3.requires, "wall_p6");
  assert.deepEqual(byId.wall_t4.requiresAll, ["wall_t1", "wall_t2", "wall_t3"]);
  assert.equal(byId.wall_p7.requires, "wall_t4");
  assert.equal(byId.wall_p3.maxRank, 2);
  assert.equal(byId.wall_p1.maxRank, 3);
  for (const n of br.nodes.filter((x) => x.technique)) {
    assert.ok(content.WEAPON_TECHNIQUES[n.technique], `техника ${n.technique} есть`);
  }
});

test("Снятие груза: тратит долю накопленной брони и снимает негативы (ранг 1: 40%, до 1)", () => {
  const p = bulwarkHero({ wall_p1: 1, wall_p3: 1 });
  let b = fight(p);
  b.p.skillState.wallGrow = 10;
  b.p.statuses.wound = 2;
  b.p.statuses.poison = 1;
  const after = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill", id: "wall_shed" }));
  assert.equal(after.p.skillState.wallGrow, 6, "10 − 40% = 6");
  const left = ["wound", "poison"].filter((k) => (after.p.statuses[k] ?? 0) > 0);
  assert.equal(left.length, 1, "снят ровно один негатив");
  assert.equal(after.p.guard, true, "приём ставит защиту");
});

test("Непоколебимость (P6): стойкость растёт только при броне от 20", () => {
  const withArmor = (ranks, armor) => {
    const b = fight(bulwarkHero(ranks));
    b.p.armor = armor;
    b.p.statuses.tempArmor = 0;
    return battle.playerResistChance(b);
  };
  assert.equal(withArmor({ wall_p6: 1 }, 5), withArmor({}, 5), "ниже порога стойкость без бонуса");
  assert.ok(withArmor({ wall_p6: 1 }, 25) > withArmor({}, 25), "от порога стойкость растёт");
});

test("Тяжёлая опора (P5): +броня за каждый тяжёлый предмет на герое", () => {
  const plate = content.createGearItem({ baseId: "plate", rarity: "common", wear: "new", identified: true, level: 5 });
  const without = bulwarkHero({ wall_p5: 2 }, null);
  const withPlate = bulwarkHero({ wall_p5: 2 }, plate);
  const noRank = bulwarkHero({}, plate);
  const dWith = battle.derived(withPlate).armor - battle.derived(noRank).armor;
  assert.equal(dWith, 3, "ранг 2: +3 за тяжёлый предмет");
  assert.ok(battle.derived(without).armor >= 0);
});

test("Священный свет: 13 узлов; раскладка как у «Стены»; приёмы есть в пуле техник", () => {
  const br = skills.SKILL_BRANCHES.find((x) => x.id === "light");
  assert.ok(br, "ветка есть");
  assert.equal(br.nodes.length, 13);
  const byId = Object.fromEntries(br.nodes.map((n) => [n.id, n]));
  assert.equal(byId.light_t1.requires, "light_p3");
  assert.equal(byId.light_t2.requires, "light_p4");
  assert.equal(byId.light_t3.requires, "light_p6");
  assert.deepEqual(byId.light_t4.requiresAll, ["light_t1", "light_t2", "light_t3"]);
  assert.equal(byId.light_p7.requires, "light_t4");
  for (const n of br.nodes.filter((x) => x.technique)) {
    assert.ok(content.WEAPON_TECHNIQUES[n.technique], `техника ${n.technique} есть`);
    assert.equal(content.WEAPON_TECHNIQUES[n.technique].scaleStat, "str", `${n.technique}: от СИЛ, как булава`);
  }
});

test("Сияние (T2): на враге на 3 раунда; Исцеление светом (T3) — на герое, без удара", () => {
  const b = fight(bulwarkHero({ light_t2: 1, light_t3: 1 }));
  const hit = battle.playerAct(b, { type: "weapon_skill", id: "sunlight_enemy" });
  assert.equal(hit.enemy.statuses.shineRounds, 3, "на враге 3 раунда");
  assert.ok((hit.enemy.statuses.shineTick ?? 0) > 0, "есть величина тика");
  const enemyHpAfterHit = hit.enemy.hp;
  assert.ok(enemyHpAfterHit < 5000, "сам приём бьёт светом");

  const self = fight(bulwarkHero({ light_t3: 1 }));
  self.p.hp = 100;
  const heal = battle.playerAct(self, { type: "weapon_skill", id: "sunlight_self" });
  assert.equal(heal.p.statuses.shineRounds, 3, "на герое 3 раунда");
  assert.equal(heal.enemy.hp, 5000, "без удара по врагу");
});

test("Освящённый удар (P1, ранг 3): часть обычной атаки идёт светом", () => {
  const b = fight(bulwarkHero({ light_p1: 3 }));
  b.enemy.armor = 0;
  const after = withRandom(0.5, () => battle.playerAct(b, { type: "attack" }));
  assert.ok(after.log.some((l) => l.text.includes("[Свет]")), "в логе есть световая часть удара");
});

test("Сияние в конце раунда: свет врагу, лечение герою, раунд списывается", () => {
  const b = fight(bulwarkHero({}));
  b.enemy.armor = 0;
  b.enemy.statuses.shineRounds = 3;
  b.enemy.statuses.shineTick = 40;
  b.enemy.statuses.skipTurn = 1; // враг пропускает ход: его удар не мешает проверке лечения
  b.p.hp = 100;
  b.p.maxHp = 300;
  const hpBefore = b.enemy.hp;
  let after = withRandom(0.5, () => battle.playerAct(b, { type: "end_turn" }));
  for (let i = 0; i < 4 && !after.over && after.queue[after.idx] === "e"; i++) {
    after = withRandom(0.5, () => battle.enemyStep(after));
  }
  assert.equal(after.enemy.statuses.shineRounds, 2, "раунд списан");
  assert.ok(after.enemy.hp < hpBefore, "свет ударил врага");
  assert.ok(after.log.some((l) => l.text.startsWith("Сияние лечит тебя: +")), "в логе есть лечение героя от Сияния на враге (итоговое ОЗ зависит от удара врага)");
});

test("Универсальный боец: 14 узлов; раскладка как у «Стены»; База бойца под P7; связки в пуле", () => {
  const br = skills.SKILL_BRANCHES.find((x) => x.id === "fighter");
  assert.ok(br, "ветка есть");
  assert.equal(br.nodes.length, 14);
  const byId = Object.fromEntries(br.nodes.map((n) => [n.id, n]));
  assert.equal(byId.fighter_p3.requires, "fighter_p1");
  assert.equal(byId.fighter_n1.requires, "fighter_p1");
  assert.equal(byId.fighter_p4.requires, "fighter_p2");
  assert.equal(byId.fighter_n2.requires, "fighter_p2");
  assert.equal(byId.fighter_p6.requires, "fighter_p5");
  assert.equal(byId.fighter_t1.requires, "fighter_p3");
  assert.equal(byId.fighter_t2.requires, "fighter_p4");
  assert.equal(byId.fighter_t3.requires, "fighter_p6");
  assert.deepEqual(byId.fighter_t4.requiresAll, ["fighter_t1", "fighter_t2", "fighter_t3"]);
  assert.equal(byId.fighter_p7.requires, "fighter_t4");
  assert.equal(byId.fighter_base.requires, "fighter_p7");
  for (const n of br.nodes.filter((x) => x.technique)) {
    assert.ok(content.WEAPON_TECHNIQUES[n.technique], `техника ${n.technique} есть`);
    assert.equal(content.WEAPON_TECHNIQUES[n.technique].scaleStat, "str", `${n.technique}: от СИЛ`);
  }
});

test("Комбо: тип действия фиксируется в ходу; повтор того же типа не добавляет второго", () => {
  const b = fight(bulwarkHero({ fighter_p1: 3 }));
  b.p.skillState.comboMask = 1; // удар уже был в этом ходу
  const guarded = withRandom(0.5, () => battle.playerAct(b, { type: "guard" }));
  assert.equal(guarded.p.skillState.comboMask, 1 | 4, "удар и защита — два разных типа");
  const again = withRandom(0.5, () => battle.playerAct(b, { type: "item", id: "missing" }));
  assert.equal(again.p.skillState.comboMask & 1, 1, "маска не сбрасывается");
});

test("Быстрая смена (P3): первое новое действие в ходу дешевле, первое в ходу — нет", () => {
  const plain = fight(bulwarkHero({}));
  const withP3 = fight(bulwarkHero({ fighter_p3: 2 }));
  const full = battle.actionStaminaCost(plain, { type: "guard" });
  assert.equal(battle.actionStaminaCost(withP3, { type: "guard" }), full, "первое действие в ходу — полная цена");
  withP3.p.skillState.comboMask = 1;
  const discounted = battle.actionStaminaCost(withP3, { type: "guard" });
  assert.ok(discounted < full, `второй тип дешевле: ${discounted} < ${full}`);
});

test("База бойца: расходники от СИЛ; выносливость +15%", () => {
  const plain = bulwarkHero({});
  const base = bulwarkHero({ fighter_base: 1 });
  const derivedPlain = battle.newBattle(plain, 1, false, "classic", 0, 0).p.staminaMax;
  const derivedBase = battle.newBattle(base, 1, false, "classic", 0, 0).p.staminaMax;
  assert.equal(derivedBase, Math.round(derivedPlain * 1.15), "выносливость +15%");
});

test("Связка: каждый удар — отдельный тип действия в комбо (удар и приём)", () => {
  const b = fight(bulwarkHero({ fighter_t1: 1 }));
  b.enemy.armor = 0;
  b.p.skillState.comboMask = 0;
  const cast = withRandom(0.5, () => battle.playerAct(b, { type: "weapon_skill", id: "combo_link" }));
  assert.equal(cast.p.skillState.comboMask & 1, 1, "удар в маске");
  assert.equal(cast.p.skillState.comboMask & 2, 2, "приём в маске");
});

test("Комбо-спец (P7): «Стойка-щит» снимает негативы за каждый разный тип сверх первого", () => {
  const b = fight(bulwarkHero({ fighter_p7: 1 }));
  b.p.statuses.poison = 3;
  b.p.statuses.burn = 2;
  b.p.statuses.chill = 2;
  b.p.skillState.comboMask = 1 | 4; // удар и защита уже были; «Стойка-щит» — третий тип
  const shield = withRandom(0.5, () => battle.playerAct(b, { type: "archetype_skill" }));
  const left = ["poison", "burn", "chill"].filter((k) => (shield.p.statuses[k] ?? 0) > 0);
  assert.equal(left.length, 1, `три типа сверх первого двух: снимаются два негатива, осталось ${left.join(",") || "ничего"}`);
});
