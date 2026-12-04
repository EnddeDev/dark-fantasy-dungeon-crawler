const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-assassin-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
function load(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [entry], outfile, bundle: true, platform: "node", format: "cjs", external: ["react", "react-dom", "react/jsx-runtime"] });
  return require(outfile);
}
const battle = load("src/game/battle.ts", "battle");
const contentSource = fs.readFileSync("src/game/content.ts", "utf8");
const skills = load("src/game/archetypeSkills.ts", "archetype-skills");
const { PlayerFactory } = load("src/model/PlayerFactory.ts", "player-factory");

const COMBO_STRIKE = 1;
const COMBO_TECH = 2;

function withRandom(value, fn) {
  const real = Math.random;
  Math.random = () => value;
  try { return fn(); } finally { Math.random = real; }
}

function assassinHero(ranks) {
  const p = PlayerFactory.createInitial();
  for (const k of Object.keys(p.equip)) p.equip[k] = null;
  p.armory = [];
  p.stats = { ...p.stats, str: 6, agi: 20, int: 14 };
  return { ...p, archetype: "assassin", level: 15, skillRanks: ranks };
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

/* Ход героя заканчивается, враг пропускает ход, пока очередь не вернётся к герою. */
function passRound(b) {
  let after = withRandom(0.5, () => battle.playerAct(b, { type: "end_turn" }));
  for (let i = 0; i < 6 && !after.over && after.queue[after.idx] === "e"; i++) {
    after = withRandom(0.5, () => battle.enemyStep(after));
  }
  return after;
}

test("Ассасин: три ветки по 13 узлов; сходимость T4; спец P7 после T4", () => {
  const ids = ["toxin", "unseen", "scout"];
  for (const id of ids) {
    const br = skills.SKILL_BRANCHES.find((x) => x.id === id);
    assert.ok(br, `ветка ${id} есть`);
    assert.equal(br.archetype, "assassin");
    assert.equal(br.nodes.length, 13, `${id}: 13 узлов`);
    const byId = Object.fromEntries(br.nodes.map((n) => [n.id, n]));
    const p = (suffix) => `${id}_${suffix}`;
    assert.equal(byId[p("n1")].requires, p("p1"));
    assert.equal(byId[p("p3")].requires, p("p1"));
    assert.equal(byId[p("n2")].requires, p("p2"));
    assert.equal(byId[p("p4")].requires, p("p2"));
    assert.equal(byId[p("p6")].requires, p("p5"));
    assert.equal(byId[p("t1")].requires, p("p3"));
    assert.equal(byId[p("t2")].requires, p("p4"));
    assert.equal(byId[p("t3")].requires, p("p6"));
    assert.deepEqual(byId[p("t4")].requiresAll, [p("t1"), p("t2"), p("t3")], "T4 сходится в T1–T3");
    assert.equal(byId[p("p7")].requires, p("t4"));
    for (const k of ["p1", "p2", "p5"]) assert.equal(byId[p(k)].requires, null, `${k} — вход`);
    assert.equal(byId[p("p1")].maxRank, 3);
    assert.equal(byId[p("p5")].maxRank, 3);
    assert.equal(byId[p("p7")].maxRank, 1);
    for (const n of br.nodes.filter((x) => x.technique)) {
      assert.ok(contentSource.includes(`id: "${n.technique}"`), `техника ${n.technique} есть`);
    }
  }
});

test("Ассасин: старые ветки и приёмы стилета удалены из дерева", () => {
  const ids = skills.SKILL_BRANCHES.map((x) => x.id);
  for (const old of ["mark", "rush", "quiet"]) assert.ok(!ids.includes(old), `ветки ${old} нет`);
  const nodeIds = skills.SKILL_NODES.map((n) => n.id);
  for (const old of ["mark_passive", "rush_passive", "quiet_passive", "twin_fangs", "opening_strike", "death_mark"]) {
    assert.ok(!nodeIds.some((id) => id === old || id.startsWith(old + "_")), `узла ${old} нет`);
  }
});

test("Мастер ядов, P7 «Токсичный клинок»: «Смертельный удар» накладывает яд на 3 раунда", () => {
  // Ход врага доигрывается внутри приёма: один тик и уменьшение срока уже прошли. Остаётся 2 из 3 раундов.
  const withP7 = withRandom(0.5, () => battle.playerAct(fight(assassinHero({ toxin_p7: 1 })), { type: "archetype_skill" }));
  assert.equal(withP7.enemy.statuses.poison, 2, "яд: 3 раунда минус один прошедший ход врага");
  assert.ok(withP7.log.some((l) => l.text.startsWith("Яд разъедает")), "тик яда прошёл");
  const withoutP7 = withRandom(0.5, () => battle.playerAct(fight(assassinHero({})), { type: "archetype_skill" }));
  assert.equal(withoutP7.enemy.statuses.poison ?? 0, 0, "без P7 яда нет");
});

test("Скрытый убийца, P7 «Охота во тьме»: «Смертельный удар» восстанавливает 20% макс. выносливости", () => {
  const b = fight(assassinHero({ unseen_p7: 1 }));
  b.p.stamina = 0;
  const after = withRandom(0.5, () => battle.playerAct(b, { type: "archetype_skill" }));
  const gain = Math.round(after.p.staminaMax * 0.2);
  assert.ok(after.log.some((l) => l.text === `Охота во тьме: +${gain} выносливости.`), "в логе есть восстановление 20%");
});

test("Лазутчик, P7 «Тайник ассасина»: «Смертельный удар» создаёт метательный кинжал и включает +25% расходникам", () => {
  const b = fight(assassinHero({ scout_p7: 1 }));
  const before = b.conjured.throwing_knife ?? 0;
  const after = withRandom(0.5, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal((after.conjured.throwing_knife ?? 0), before + 1, "создан один кинжал");
  assert.equal(after.p.skillState.stashTurn, 1, "бонус расходникам в этом ходу");
});

test("Лазутчик, P5 «Бросок с плеча»: атака с шансом создаёт метательный кинжал", () => {
  const b = fight(assassinHero({ scout_p5: 3 }));
  const before = b.conjured.throwing_knife ?? 0;
  // Math.random = 0 проходит любой шанс (30% при ранге 3)
  const after = withRandom(0, () => battle.playerAct(b, { type: "attack" }));
  assert.equal((after.conjured.throwing_knife ?? 0), before + 1, "кинжал создан");
});

test("Скрытый убийца, P5 «Второе дыхание тьмы»: ход с 0 выносливости и комбо из двух типов → восстановление в следующем ходу", () => {
  const b = fight(assassinHero({ unseen_p5: 1 }));
  b.p.stamina = 0;
  b.p.skillState.comboMask = COMBO_STRIKE | COMBO_TECH;
  const after = passRound(b);
  const line = after.log.find((l) => l.text.startsWith("Второе дыхание тьмы: +"));
  assert.ok(line, "в логе есть восстановление");
  assert.equal(line.text, `Второе дыхание тьмы: +${Math.round(after.p.staminaMax * 0.3)} выносливости.`, "ранг 1: 30% макс. выносливости");
});

test("Скрытый убийца, P5: без комбо из двух типов восстановления нет", () => {
  const b = fight(assassinHero({ unseen_p5: 1 }));
  b.p.stamina = 0;
  b.p.skillState.comboMask = COMBO_STRIKE;
  const after = passRound(b);
  assert.ok(!after.log.some((l) => l.text.startsWith("Второе дыхание тьмы: +")), "одного типа мало");
});

test("Мастер ядов, T3 «Ядовитый туман»: яд на 3 раунда и −10 брони врага до конца боя", () => {
  const b = fight(assassinHero({ toxin_p5: 1, toxin_p6: 1, toxin_t3: 1 }));
  const after = withRandom(0.5, () => battle.playerAct(b, { type: "weapon_skill", id: "venom_fog" }));
  assert.equal(after.enemy.statuses.breakFlat, 10, "броня врага −10");
  assert.ok(after.log.some((l) => l.text.includes("до конца боя")), "в логе «до конца боя»");
  const later = passRound(after);
  assert.equal(later.enemy.statuses.breakFlat, 10, "после хода врага снижение держится");
  assert.ok((later.enemy.statuses.breakRounds ?? 0) > 100, "срок — до конца боя");
});

/* Дойти до следующего хода врага: ходы героя заканчиваются, пока очередь не дойдёт до «e». */
function nextEnemyTurn(b) {
  let s = b;
  for (let i = 0; i < 40 && !s.over && s.queue[s.idx] === "p"; i++) {
    s = withRandom(0.5, () => battle.playerAct(s, { type: "end_turn" }));
  }
  if (!s.over && s.queue[s.idx] === "e") s = withRandom(0.5, () => battle.enemyStep(s));
  return s;
}

test("Снижение брони складывается по источникам: «Ядовитый туман» и «Кислотный ожог»", () => {
  const ranks = { toxin_p2: 1, toxin_n2: 1, toxin_p4: 1, toxin_t2: 1, toxin_p5: 1, toxin_p6: 1, toxin_t3: 1 };
  const b = fight(assassinHero(ranks));
  b.enemy.armor = 30;
  const acid = withRandom(0.5, () => battle.playerAct(b, { type: "weapon_skill", id: "acid_spit" }));
  assert.equal(acid.enemy.statuses.breakFlat, 1, "кислотный ожог: −1");
  const both = withRandom(0.5, () => battle.playerAct(acid, { type: "weapon_skill", id: "venom_fog" }));
  assert.equal(both.enemy.statuses.breakFlat, 11, "туман не перезаписывает ожог: −1 и −10 складываются");
  assert.equal(battle.enemyArmorNow(both.enemy), 30 - 11, "броня врага снижена на сумму");
  assert.equal(both.enemy.statuses.breaks.length, 2);
  const oneTurn = nextEnemyTurn(both);
  assert.equal(oneTurn.enemy.statuses.breakFlat, 11, "после одного хода врага ожог на 1 раунд ещё держится");
  const later = nextEnemyTurn(oneTurn);
  assert.equal(later.enemy.statuses.breakFlat, 10, "ожог на 2 раунда спал, туман остаётся");
  assert.equal(later.enemy.statuses.breaks.length, 1);
});

test("Повтор того же источника обновляет снижение, а не складывает его", () => {
  const b = fight(assassinHero({ toxin_p5: 1, toxin_p6: 1, toxin_t3: 1 }));
  const once = withRandom(0.5, () => battle.playerAct(b, { type: "weapon_skill", id: "venom_fog" }));
  const twice = withRandom(0.5, () => battle.playerAct(once, { type: "weapon_skill", id: "venom_fog" }));
  assert.equal(twice.enemy.statuses.breakFlat, 10, "−10 один раз, не −20");
  assert.equal(twice.enemy.statuses.breaks.length, 1);
});
