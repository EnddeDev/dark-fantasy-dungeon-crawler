const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-skills-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));

function bundle(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [entry], outfile, bundle: true, platform: "node", format: "cjs" });
  return require(outfile);
}

const skills = bundle("src/game/archetypeSkills.ts", "archetypeSkills");
const content = bundle("src/game/content.ts", "content");
const progression = bundle("src/game/progression.ts", "progression");
/* Ветки «Кровавый путь» и варвара (13 узлов, другая структура) проверяются отдельно. */
const BIG_BRANCHES = new Set(["brand", "vitality", "blood", "berserk", "giant", "nature", "wall", "light", "fighter", "toxin", "unseen", "scout", "hunter", "artist", "duel_master", "element", "scholar", "forbidden"]);
const archetypes = bundle("src/game/archetypes.ts", "archetypes");
const battle = bundle("src/game/battle.ts", "battle");
const save = bundle("server/save.ts", "save");
const { PlayerFactory } = bundle("src/model/PlayerFactory.ts", "PlayerFactory");

function hero(extra = {}) {
  return { ...PlayerFactory.createInitial(), ...extra };
}

test("максимум 15 уровней; очки навыков — по одному за каждый уровень выше 5", () => {
  assert.equal(content.MAX_LEVEL, 15);
  assert.equal(skills.skillPointsEarned(1), 0);
  assert.equal(skills.skillPointsEarned(5), 0);
  assert.equal(skills.skillPointsEarned(6), 1);
  assert.equal(skills.skillPointsEarned(10), 5);
  assert.equal(skills.skillPointsEarned(15), 10);
  assert.equal(skills.skillPointsEarned(30), 10, "выше 15 очков не больше");
});

test("опыт до 15 уровня: таблица растёт, на 15 уровне опыт обнуляется", () => {
  assert.equal(content.xpForNextLevel(9), 2700);
  assert.equal(content.xpForNextLevel(10), 3510);
  assert.equal(content.xpForNextLevel(11), 4560);
  assert.equal(content.xpForNextLevel(12), 5700);
  assert.equal(content.xpForNextLevel(13), 6560);
  assert.equal(content.xpForNextLevel(14), 7220);
  const top = content.grantXp(hero({ level: 14, xp: 0 }), 1_000_000);
  assert.equal(top.player.level, 15);
  assert.equal(top.player.xp, 0);
});

test("очки характеристик не растут после 10 уровня", () => {
  assert.equal(progression.totalStatPoints(15), progression.totalStatPoints(10));
  const at10 = content.grantXp(hero({ level: 9, xp: 0, statPoints: 0 }), content.xpForNextLevel(9));
  assert.equal(at10.player.level, 10);
  assert.equal(at10.player.statPoints, 3);
  const at11 = content.grantXp(hero({ level: 10, xp: 0, statPoints: 0 }), content.xpForNextLevel(10));
  assert.equal(at11.player.level, 11);
  assert.equal(at11.player.statPoints, 0, "после 10 уровня очки характеристик не начисляются");
});

test("дерево: шесть архетипов; обычные ветки по четыре узла; большие ветки проверяются отдельно", () => {
  assert.equal(skills.SKILL_NODES.length, 235);
  assert.equal(new Set(skills.SKILL_NODES.map((n) => n.id)).size, 235, "id узлов уникальны");
  for (const arch of archetypes.ARCHETYPE_ORDER) {
    const branches = skills.skillBranchesOf(arch).filter((b) => !BIG_BRANCHES.has(b.id));
    /* Колдун: «Тёмный отпечаток», «Живучесть» и «Кровавый путь» — по 13 узлов, проверяются отдельно (ниже). 
     * Варвар: три ветки по 13 узлов («Берсерк», «Великан», «Природная ярость») проверяются в berserk.test.cjs. */
    /* Бастион: «Ответ» и «Приговор» удалены; «Стена» и «Священный свет» — большие ветки (проверяются в bulwark.test.cjs).
     * Ассасин: три ветки по 13 узлов (проверяются в assassin.test.cjs). Дуэлянт: три ветки по 13 узлов (duelistTrees.test.cjs).
     * Архимаг: три ветки по 13 узлов («Стихийный», «Ученый», «Запретный») — в archmageArchetype.test.cjs. */
    assert.equal(branches.length, arch === "warlock" || arch === "barbarian" || arch === "bulwark" || arch === "assassin" || arch === "duelist" || arch === "archmage" ? 0 : 3, `архетип ${arch}: ветки`);
    for (const br of branches) {
      assert.deepEqual(br.nodes.map((n) => n.kind), ["passive", "technique", "upgrade", "effect"], br.id);
      const [passive, tech, up, fx] = br.nodes;
      assert.equal(passive.requires, null);
      assert.equal(tech.requires, passive.id, "приём требует пассив");
      assert.equal(up.requires, tech.id, "усиление требует приём");
      assert.equal(fx.requires, tech.id, "эффект требует приём");
      assert.ok(br.nodes.every((n) => n.name && n.desc && n.archetype === arch), `ветка ${br.id} описана`);
    }
  }
});

test("Тёмный отпечаток и Живучесть: по 13 узлов, T1–T3 сходятся в T4, P7 после T4", () => {
  const SUFFIXES = ["p1", "p2", "p5", "n1", "p3", "n2", "p4", "p6", "t1", "t2", "t3", "t4", "p7"];
  for (const id of ["brand", "vitality"]) {
    const br = skills.skillBranchById(id);
    assert.ok(br, `${id}: ветка есть`);
    assert.equal(br.archetype, "warlock");
    assert.deepEqual(br.nodes.map((n) => n.id).sort(), SUFFIXES.map((x) => `${id}_${x}`).sort(), `${id}: состав узлов`);
    assert.equal(br.nodes.filter((n) => n.kind === "technique").length, 4, "четыре приёма");
    const byId = Object.fromEntries(br.nodes.map((n) => [n.id, n]));
    assert.deepEqual(skills.skillParentIds(byId[`${id}_t1`]), [`${id}_p3`], "T1 от P3");
    assert.deepEqual(skills.skillParentIds(byId[`${id}_t2`]), [`${id}_p4`], "T2 от P4");
    assert.deepEqual(skills.skillParentIds(byId[`${id}_t3`]), [`${id}_p6`], "T3 от P6");
    assert.deepEqual(skills.skillParentIds(byId[`${id}_t4`]).sort(), [`${id}_t1`, `${id}_t2`, `${id}_t3`], "T4 требует все три");
    assert.deepEqual(skills.skillParentIds(byId[`${id}_p7`]), [`${id}_t4`], "P7 после T4");
    assert.equal(byId[`${id}_p1`].maxRank, 3);
    assert.equal(byId[`${id}_p7`].maxRank, 1);
    assert.equal(byId[`${id}_t1`].maxRank, 1);
  }
});

test("Кровавый путь: 9 пассивок, 4 приёма, сходимость в Призыве пакта, ранги по узлам", () => {
  const blood = skills.skillBranchById("blood");
  assert.ok(blood, "ветка есть");
  assert.equal(blood.archetype, "warlock");
  assert.equal(blood.nodes.filter((n) => n.kind === "passive").length, 9);
  assert.equal(blood.nodes.filter((n) => n.kind === "technique").length, 4);
  const byId = Object.fromEntries(blood.nodes.map((n) => [n.id, n]));
  assert.deepEqual(skills.skillParentIds(byId.blood_t4), ["blood_t1", "blood_t2", "blood_t3"], "T4 требует все три под-ветки");
  assert.equal(byId.blood_p1.maxRank, 3);
  assert.equal(byId.blood_p3.maxRank, 2);
  assert.equal(byId.blood_p7.maxRank, 1);
  assert.equal(byId.blood_t1.maxRank, 1);
  assert.equal(skills.skillParentIds(byId.blood_p7)[0], "blood_t4", "Короткий пакт после Призыва");
});

test("Кровавый путь: сходимость — T4 открывается, только когда открыты T1, T2 и T3", () => {
  const base = hero({ level: 15, archetype: "warlock", skillRanks: {} });
  const ranks = (ids) => ids.reduce((p, id) => skills.setSkillRank(p, id, 1), base);
  const onlyTwo = ranks(["blood_p1", "blood_p3", "blood_t1", "blood_p2", "blood_p4"]);
  assert.equal(skills.setSkillRank(onlyTwo, "blood_t4", 1), onlyTwo, "без T2 и T3 Призыв закрыт");
  const three = ranks(["blood_p1", "blood_p3", "blood_t1", "blood_p2", "blood_p4", "blood_t2", "blood_p5", "blood_p6", "blood_t3"]);
  const open = skills.setSkillRank(three, "blood_t4", 1);
  assert.equal(skills.skillRankOf(open, "blood_t4"), 1, "с тремя под-ветками Призыв открыт");
});

test("Кровавый путь: ранг не выше maxRank; снятие родителя сбрасывает сходящийся узел", () => {
  const base = hero({ level: 15, archetype: "warlock", skillRanks: {} });
  const p1 = skills.setSkillRank(base, "blood_p1", 3);
  assert.equal(skills.skillRankOf(p1, "blood_p1"), 3);
  const p3 = skills.setSkillRank(p1, "blood_p3", 2);
  assert.equal(skills.setSkillRank(p3, "blood_p3", 3), p3, "у узла макс 2");
  const cleared = skills.setSkillRank(p3, "blood_p1", 0);
  assert.equal(skills.skillRankOf(cleared, "blood_p3"), 0, "потомок сбрасывается вместе с родителем");
});

test("Берсерк: 9 пассивок, 4 приёма, сходимость в Кровавом вихре, Звериный расчёт — спец", () => {
  const berserk = skills.skillBranchById("berserk");
  assert.ok(berserk, "ветка есть");
  assert.equal(berserk.archetype, "barbarian");
  assert.equal(berserk.nodes.filter((n) => n.kind === "passive").length, 9);
  assert.equal(berserk.nodes.filter((n) => n.kind === "technique").length, 4);
  const byId = Object.fromEntries(berserk.nodes.map((n) => [n.id, n]));
  assert.deepEqual(skills.skillParentIds(byId.berserk_t4), ["berserk_t1", "berserk_t2", "berserk_t3"], "T4 требует все три под-ветки");
  assert.equal(byId.berserk_p1.maxRank, 3);
  assert.equal(byId.berserk_p3.maxRank, 2);
  assert.equal(byId.berserk_p7.maxRank, 1);
  assert.equal(byId.berserk_t1.technique, "rage_sweep");
  assert.equal(byId.berserk_t2.technique, "skull_split");
  assert.equal(byId.berserk_t4.technique, "berserk_vortex");
  assert.equal(skills.skillParentIds(byId.berserk_p7)[0], "berserk_t4", "Звериный расчёт после Кровавого вихря");
});

test("Берсерк: сходимость — T4 открывается, только когда открыты T1, T2 и T3", () => {
  const base = hero({ level: 15, archetype: "barbarian", skillRanks: {} });
  const ranks = (ids) => ids.reduce((p, id) => skills.setSkillRank(p, id, 1), base);
  const onlyTwo = ranks(["berserk_p1", "berserk_p3", "berserk_t1", "berserk_p2", "berserk_p4", "berserk_t2"]);
  assert.equal(skills.setSkillRank(onlyTwo, "berserk_t4", 1), onlyTwo, "без T3 Вихрь закрыт");
  const three = ranks(["berserk_p1", "berserk_p3", "berserk_t1", "berserk_p2", "berserk_p4", "berserk_t2", "berserk_p5", "berserk_p6", "berserk_t3"]);
  const open = skills.setSkillRank(three, "berserk_t4", 1);
  assert.equal(skills.skillRankOf(open, "berserk_t4"), 1, "с тремя под-ветками Вихрь открыт");
});

test("каждый приём дерева — существующая техника оружия", () => {
  const techniques = skills.SKILL_NODES.filter((n) => n.technique).map((n) => n.technique);
  assert.equal(techniques.length, 73, "приёмы дерева: колдун «Кровавый путь», варвар (3 ветки), бастион «Стена» (5, в т.ч. «Ответ бастиона»), ассасин (12), «Священный свет» (4) и «Универсальный боец» (4 связки), архимаг (12 приёмов в трёх ветках); старые «Ответ» и «Приговор» удалены");
  for (const id of techniques) assert.ok(content.WEAPON_TECHNIQUES[id], `техника ${id} есть`);
});

test("setSkillRank: узел требует открытого предыдущего; очки списываются и возвращаются", () => {
  const base = hero({ level: 7, archetype: "bulwark", skillRanks: {} }); // 2 очка
  assert.equal(skills.setSkillRank(base, "wall_t1", 1), base, "приём без предка закрыт");
  const p1 = skills.setSkillRank(base, "wall_p1", 1);
  assert.equal(skills.skillRankOf(p1, "wall_p1"), 1);
  assert.equal(skills.skillPointsAvailable(p1), 1);
  const p2 = skills.setSkillRank(p1, "wall_p3", 1);
  assert.equal(skills.skillPointsAvailable(p2), 0);
  assert.equal(skills.setSkillRank(p2, "wall_t2", 1), p2, "очков нет — ранг не растёт");
  const down = skills.setSkillRank(p2, "wall_p1", 0);
  assert.equal(skills.skillRankOf(down, "wall_p3"), 0, "снижение предка сбрасывает приём");
  assert.equal(skills.skillPointsAvailable(down), 2, "оба очка вернулись");
  assert.equal(skills.setSkillRank(base, "berserk_p1", 1), base, "узел чужого архетипа");
  assert.equal(skills.setSkillRank(p1, "wall_p1", 4), p1, "ранг выше 3");
  assert.equal(skills.setSkillRank(p1, "wall_p1", -1), p1, "ранг ниже 0");
});

test("skillNum: число узла по рангу; ранг 0 — нет эффекта", () => {
  assert.equal(skills.skillNum({ berserk_p2: 0 }, "berserk_p2", "pct"), 0);
  assert.equal(skills.skillNum({ berserk_p2: 1 }, "berserk_p2", "pct"), 10);
  assert.equal(skills.skillNum({ berserk_p2: 3 }, "berserk_p2", "pct"), 20);
  assert.equal(skills.skillNodeText(skills.skillNodeById("berserk_p1"), 2).includes("максимум 5"), true);
});

test("активные ранги: только узлы своего архетипа и открытые", () => {
  const p = hero({
    level: 15,
    archetype: "barbarian",
    skillRanks: { berserk_p1: 3, berserk_p2: 2, wall_p1: 3, berserk_t1: 0 },
  });
  assert.deepEqual(skills.activeSkillRanks(p), { berserk_p1: 3, berserk_p2: 2 });
});

test("сервер: узлы чужого архетипа отбрасываются, лишние очки отклоняются, ранг обрезается", () => {
  const ok = save.sanitizePlayer(
    hero({ level: 15, archetype: "barbarian", skillRanks: { berserk_p1: 3, berserk_p3: 2, berserk_t1: 1, wall_p1: 3 } }),
  );
  assert.deepEqual(ok.skillRanks, { berserk_p1: 3, berserk_p3: 2, berserk_t1: 1 });
  assert.throws(
    () => save.sanitizePlayer(hero({ level: 6, archetype: "barbarian", skillRanks: { berserk_p1: 3, berserk_p3: 2, berserk_t1: 1 } })),
    /очки навыков/,
  );
  assert.equal(save.sanitizePlayer(hero({ level: 15, archetype: "barbarian", skillRanks: { berserk_p1: 6 } })).skillRanks.berserk_p1, 3);
  assert.equal(save.sanitizePlayer(hero({ level: 15, archetype: "barbarian", skillRanks: { berserk_p1: -1 } })).skillRanks.berserk_p1, undefined);
  assert.equal(save.sanitizePlayer(hero({ level: 16 })).level, 15);
});

/* Бой с фиксированным врагом: без уклонения, рода и характеристик. */
function fixedFight(pl, { enemyArmor = 0, guard = false, playerArmor = 0 } = {}) {
  const b = battle.newBattle(pl, 2, false, "classic", 0, 0);
  b.enemy.def = { ...b.enemy.def, id: "fixture", race: "none", type: "strong", moves: ["attack"] };
  b.enemy.mtype = "strong";
  b.enemy.stats = { str: 0, agi: 0, int: 0 };
  b.enemy.moves = ["attack"];
  b.enemy.atk = [40, 40];
  b.enemy.armor = enemyArmor;
  /* 400 из 500: регенерация врага не упирается в максимум и не искажает сравнение. */
  b.enemy.hp = 400;
  b.enemy.maxHp = 500;
  b.enemy.statuses.blight = 0;
  b.enemy.statuses.curse = 0;
  b.queue = ["e"];
  b.idx = 0;
  b.p.hp = 300;
  b.p.maxHp = 300;
  b.p.armor = playerArmor;
  b.p.guard = guard;
  b.p.statuses.stone = 0;
  b.p.statuses.tempArmor = 0;
  b.p.statuses.ironTonic = 0;
  b.p.statuses.sundered = 0;
  return b;
}

function withFixedRandom(fn) {
  const rnd = Math.random;
  Math.random = () => 0.45;
  try {
    return fn();
  } finally {
    Math.random = rnd;
  }
}

test("в бою у героя ранги узлов своего архетипа", () => {
  const p = hero({ level: 15, archetype: "bulwark", skillRanks: { wall_p1: 3, wall_p2: 2, berserk_p1: 3 } });
  const b = battle.newBattle(p, 2, false, "classic", 0, 0);
  assert.deepEqual(b.p.skillRanks, { wall_p1: 3, wall_p2: 2 });
});

test("Озлобление: каждый удар врага даёт стак, не больше пассива (ранг 1 → 5)", () => {
  withFixedRandom(() => {
    const b = fixedFight(hero({ level: 15, archetype: "barbarian", skillRanks: { berserk_p1: 1 } }));
    let s = b;
    for (let i = 0; i < 7; i++) {
      s.queue = ["e", "p"];
      s.idx = 0;
      s.enemy.announced = "attack";
      s = battle.enemyStep(s);
    }
    assert.equal(s.p.skillState.fury, 5);
  });
});

test("Копящаяся броня: +armor за каждый раунд боя один раз (ранг 2: +2), броня растёт", () => {
  withFixedRandom(() => {
    const b = fixedFight(hero({ level: 15, archetype: "bulwark", skillRanks: { wall_p1: 2 } }));
    b.round = 1;
    b.queue = ["e", "p"];
    b.idx = 0;
    b.enemy.announced = "attack";
    const first = battle.enemyStep(b);
    assert.equal(first.p.skillState.wallGrow, 2, "первый раунд: +2");
    const armorBefore = battle.playerArmorNow(first);
    first.p.skillState.wallGrow = 6;
    assert.equal(battle.playerArmorNow(first), armorBefore + 4, "накопленная броня прибавляется к броне героя");
    first.round = 2;
    first.queue = ["e", "p"];
    first.idx = 0;
    first.enemy.announced = "attack";
    const second = battle.enemyStep(first);
    assert.equal(second.p.skillState.wallGrow, 8, "второй раунд: ещё +2");
  });
});

