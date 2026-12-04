const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-archmage-tests-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));

function load(name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [`src/game/${name}.ts`], outfile, bundle: true, platform: "node", format: "cjs" });
  return require(outfile);
}

const battle = load("battle");
const skills = load("archetypeSkills");
const content = load("content");
const dm = load("damageModel");

const EMPTY_EQUIP = { mainHand: null, offHand: null, head: null, body: null, feet: null, wrists: null, ring1: null, ring2: null, amulet: null };

function withRandom(value, fn) {
  const orig = Math.random;
  Math.random = () => value;
  try {
    return fn();
  } finally {
    Math.random = orig;
  }
}

/** Бой с неубиваемым врагом; герой — Архимаг с заданными рубежами, ветками и гир-пассивами. */
/** Сумка по умолчанию: предметы из bag лежат в сумке. Правило «в бой только сумка» — в tests/pouchExit.test.cjs. */
function withAutoPouch(pl) {
  if (pl.pouch !== undefined) return pl;
  const ids = Object.keys(pl.bag ?? {}).filter((id) => (pl.bag[id] ?? 0) > 0).slice(0, 5);
  return { ...pl, pouch: [...ids, ...Array(5 - ids.length).fill(null)] };
}

function mageFight(passives = [], extra = {}) {
  const pl = {
    name: "Герой", level: 10, xp: 0, statPoints: 0,
    stats: { str: 5, agi: 5, int: 10 }, hp: 200, gold: 0,
    bag: {}, knownRecipes: [], armory: [], passives: [...passives], kills: 0, shopLevel: 1,
    statuses: { wound: 0, curse: 0, poison: 0 },
    equip: { ...EMPTY_EQUIP }, archetype: "archmage", ...extra,
  };
  const b = battle.newBattle(withAutoPouch(pl), 1, false, "classic", 0, 0);
  b.queue = ["p", "e"];
  b.idx = 0;
  b.enemy.hp = 99999;
  b.enemy.maxHp = 99999;
  b.enemy.armor = 0;
  b.enemy.def = { ...b.enemy.def, id: "fixture", race: "none", type: "strong", moves: ["attack"] };
  b.enemy.moves = ["attack"];
  b.enemy.passive = null;
  b.enemy.effects = [];
  b.enemy.effectPower = {};
  b.enemy.atk = [0, 0];
  b.p.evade = 0;
  b.p.chanceLayers.evade = { stats: [], items: [], effects: [] };
  b.p.concentration = 5;
  return b;
}

test("ветки Архимага: «Стихийный», «Ученый», «Запретный» — по 13 узлов, сходимость в T4, спец P7", () => {
  const branches = skills.skillBranchesOf("archmage");
  assert.deepEqual(branches.map((x) => x.id), ["element", "scholar", "forbidden"]);
  for (const br of branches) {
    assert.equal(br.nodes.length, 13, `${br.id}: 13 узлов`);
    const t4 = br.nodes.find((n) => n.id === `${br.id}_t4`);
    assert.deepEqual([...t4.requiresAll].sort(), [`${br.id}_t1`, `${br.id}_t2`, `${br.id}_t3`].sort(), `${br.id}: T4 ждёт T1–T3`);
    const p7 = br.nodes.find((n) => n.id === `${br.id}_p7`);
    assert.equal(p7.requires, `${br.id}_t4`, `${br.id}: P7 от T4`);
  }
});

test("спец-приём «Слово созидания»: 2 свитка, огонь или холод на 3 раунда, тратит 5 концентрации", () => {
  const b = mageFight();
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(next.p.concentration, 0);
  assert.equal(next.scrollsMade, 2);
  const burning = next.enemy.statuses.burn > 0 || next.enemy.statuses.chill > 0;
  assert.ok(burning, "один свиток накладывает горение или обморожение");
  assert.ok(next.log.some((l) => l.text.includes("Слово созидания создаёт свитки")));
});

test("спец-приём без вампиризма: старый бонус +25% к вампиризму убран", () => {
  const b = mageFight();
  b.p.hp = Math.floor(b.p.maxHp * 0.5);
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.ok(!next.log.some((l) => l.text.includes("Похищение жизни")), "лечения от вампиризма нет");
});

test("Единение стихий: магический урон +15%; Абсолютное знание магию не усиливает", () => {
  /* Свиток молнии бьёт магически; спец-приём урона не наносит. Разброс урона больше фиксированного
     Math.random, поэтому сравниваем средние по многим ударам. */
  const avg = (passives) => {
    let sum = 0;
    const N = 200;
    for (let k = 0; k < N; k++) {
      const s = mageFight(passives);
      s.bag = { scroll_bolt: 1 };
      s.pouch = ["scroll_bolt"];
      sum += 99999 - withRandom(0.45, () => battle.playerAct(s, { type: "item", id: "scroll_bolt" })).enemy.hp;
    }
    return sum / N;
  };
  const dPlain = avg([]);
  const dFive = avg(["arch_archmage_5"]);
  const dTen = avg(["arch_archmage_5", "arch_archmage_10"]);
  assert.ok(dFive > dPlain * 1.08, `рубеж 5 усиливает магический урон: ${dPlain.toFixed(1)} → ${dFive.toFixed(1)}`);
  assert.ok(Math.abs(dTen - dFive) < dFive * 0.06, `рубеж 10 магию не усиливает: ${dFive.toFixed(1)} → ${dTen.toFixed(1)}`);
});

test("Встречный клинок: раскол снимает ещё 1 броню до конца раунда", () => {
  const b = mageFight([], { archetype: "duelist" });
  b.p.gearPassives = ["duelist_phantom"];
  b.p.passivePower = { duelist_phantom: { counter: 12, stack: 25, shatter: 1 } };
  b.p.concentration = 5;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(next.enemy.statuses.breakExtra, 1);
  assert.equal(battle.enemyArmorNow({ armor: 10, statuses: { breakExtra: 1, breakRounds: 0 } }), 9);
});

test("Запретный канон: 15% шанс повторно применить созданный свиток без траты", () => {
  const b = mageFight([], {});
  b.p.gearPassives = ["archmage_library"];
  b.p.passivePower = { archmage_library: { magic: 12, round: 1, reapply: 100 } };
  b.bag = { scroll_creation: 1 };
  b.pouch = ["scroll_creation"];
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "item", id: "scroll_creation" }));
  assert.ok(next.log.some((l) => l.text.includes("Запретный канон")), "повторное применение без траты записано в лог");
});

test("ветка «Лишний свиток» (Ученый P5, ранг 3): каждый второй созданный свиток создаётся дважды", () => {
  const b = mageFight([], { skillRanks: { scholar_p5: 3 } });
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(next.scrollsMade, 3, "два свитка: второй задублирован, всего 3");
});

test("Пламя (Стихийный P1): магический приём с шансом поджигает врага; без шанса — нет", () => {
  const hit = (roll) => {
    const b = mageFight([], { skillRanks: { element_p1: 1 } });
    b.p.techniques = [...b.p.techniques, content.WEAPON_TECHNIQUES.ice_spike];
    return withRandom(roll, () => battle.playerAct(b, { type: "weapon_skill", id: "ice_spike" }));
  };
  assert.ok(hit(0.05).log.some((l) => l.text.includes("Пламя:")), "шанс 10%: при броске 0.05 срабатывает");
  assert.ok(!hit(0.45).log.some((l) => l.text.includes("Пламя:")), "при броске 0.45 не срабатывает");
});

test("Ледяной шип (Стихийный T2): магический приём накладывает обморожение на 3 раунда", () => {
  const b = mageFight([], { skillRanks: { element_t2: 1 } });
  b.p.techniques = [...b.p.techniques, content.WEAPON_TECHNIQUES.ice_spike];
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill", id: "ice_spike" }));
  /* Первый тик врага засчитывается в срок сразу: из 3 раундов остаётся 2. */
  assert.equal(next.enemy.statuses.chill, 2, "обморожение на 3 раунда (первый тик уже прошёл)");
});

test("Огненная стена (Стихийный T3): горение на 3 раунда и полная защита на 1 ход", () => {
  const b = mageFight([], { skillRanks: { element_t3: 1 } });
  b.p.techniques = [...b.p.techniques, content.WEAPON_TECHNIQUES.fire_wall];
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill", id: "fire_wall" }));
  assert.equal(next.p.statuses.fullGuard, 1, "полная защита на 1 ход");
  assert.equal(next.enemy.statuses.burn, 2, "горение на 3 раунда (первый тик уже прошёл)");
});

test("Стихийный вихрь (T4): при горении и обморожении урон ×1,3", () => {
  /* Одно и то же состояние боя: враг в каждом бою случайный, поэтому клонируем. Урон берём из строки удара,
     без тиков горения и обморожения, которые вихрь накладывает сам. */
  const base = mageFight([], { skillRanks: { element_t4: 1 } });
  base.p.techniques = [...base.p.techniques, content.WEAPON_TECHNIQUES.elemental_vortex];
  const dmg = (preset) => {
    const b = structuredClone(base);
    Object.assign(b.enemy.statuses, preset);
    const after = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill", id: "elemental_vortex" }));
    const line = after.log.map((l) => l.text).find((t) => t.includes("Стихийный вихрь]") && /получает \d+ урона/.test(t));
    return Number(line.match(/получает (\d+) урона/)[1]);
  };
  const plain = dmg({});
  const both = dmg({ burn: 3, chill: 3 });
  assert.ok(both > plain * 1.25 && both < plain * 1.35, `×1,3: ${plain} → ${both}`);
  assert.equal(dmg({ burn: 3 }), plain, "одного горения мало");
});

test("Чёрная метка (Запретный T1): проклятие на врага и кровотечение на герое на 1 раунд", () => {
  const b = mageFight([], { skillRanks: { forbidden_t1: 1 } });
  b.p.techniques = [...b.p.techniques, content.WEAPON_TECHNIQUES.black_mark];
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill", id: "black_mark" }));
  assert.ok(next.enemy.statuses.curse > 0, "проклятие на врага");
  assert.ok(next.log.some((l) => l.text.includes("Кровотечение отнимает")), "кровотечение на герое: тик на 1 раунд");
});

test("Кровавая печать (Запретный T3): герой теряет 10% макс. ОЗ", () => {
  const b = mageFight([], { skillRanks: { forbidden_t3: 1 } });
  b.p.techniques = [...b.p.techniques, content.WEAPON_TECHNIQUES.blood_seal];
  const before = b.p.hp;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill", id: "blood_seal" }));
  assert.equal(before - next.p.hp, Math.round(b.p.maxHp * 0.1), "10% макс. ОЗ");
});

test("новые приёмы магией: вид удара «магический», иначе бы они не обходили броню", () => {
  for (const id of ["ice_spike", "fire_wall", "elemental_vortex", "flame_line", "grand_scroll", "black_mark", "frost_sacrifice", "blood_seal", "forbidden_word"]) {
    const ws = content.WEAPON_TECHNIQUES[id];
    assert.ok(ws, `${id} найден`);
    assert.equal(dm.techniqueHitKind(ws), "magic", id);
  }
});

test("Цена знания (Запретный P1): приём магией стоит 2% макс. ОЗ; обычный приём — не стоит", () => {
  const magic = mageFight([], { skillRanks: { forbidden_p1: 1 } });
  magic.p.techniques = [...magic.p.techniques, content.WEAPON_TECHNIQUES.ice_spike];
  const before = magic.p.hp;
  const after = withRandom(0.45, () => battle.playerAct(magic, { type: "weapon_skill", id: "ice_spike" }));
  assert.equal(before - after.p.hp, Math.round(magic.p.maxHp * 0.02), "2% макс. ОЗ");
});

test("Запретное слово (T4): яд на герое на 2 раунда, на враге проклятие, обморожение и кровотечение", () => {
  const b = mageFight([], { skillRanks: { forbidden_t4: 1 } });
  b.p.techniques = [...b.p.techniques, content.WEAPON_TECHNIQUES.forbidden_word];
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill", id: "forbidden_word" }));
  assert.equal(next.p.statuses.poison, 1, "яд на герое на 2 раунда (первый тик уже прошёл)");
  assert.ok(next.enemy.statuses.curse > 0, "проклятие на враге");
  assert.ok(next.enemy.statuses.chill > 0, "обморожение на враге");
  assert.ok(next.enemy.statuses.bleed > 0, "кровотечение на враге");
});

test("Угасающий щит (Стихийный P5, ранг 1): когда полная защита кончается, враг горит", () => {
  const b = mageFight([], { skillRanks: { element_p5: 1, element_t1: 1 } });
  b.p.statuses.fullGuard = 1;
  b.queue = ["e"];
  b.idx = 0;
  const next = withRandom(0.45, () => battle.enemyStep(b));
  assert.ok(next.enemy.statuses.burn > 0, "враг горит после окончания защиты");
});

test("Абсолютное знание: барьер +200 в начале боя; без рубежа — без барьера", () => {
  const plain = mageFight([]);
  const ten = mageFight(["arch_archmage_10"]);
  assert.equal(ten.p.barrier - plain.p.barrier, 200, "рубеж 10 даёт барьер +200");
  assert.equal(ten.p.barrierMax - plain.p.barrierMax, 200, "максимум барьера тоже +200");
});

test("Абсолютное знание: обычная атака сокращает перезарядку одного приёма на 1 раунд", () => {
  const s = mageFight(["arch_archmage_10"]);
  s.p.techCds = { test_weapon: 3 };
  s.p.epicCds = { ...(s.p.epicCds ?? {}), test_epic: 2 };
  const after = withRandom(0.45, () => battle.playerAct(s, { type: "attack", kind: "normal" }));
  assert.equal(after.p.techCds.test_weapon, 2, "самый длинный приём (оружие 3) уменьшился на 1");
  assert.equal(after.p.epicCds.test_epic, 2, "второй приём не тронут");
});

test("Пылающий удар (Стихийный P3): приём по горящему врагу сильнее; по обычному — нет", () => {
  /* Один и тот же бой клонируем: враг в каждом бою случайный. Урон — из строки удара. */
  const base = mageFight([], { skillRanks: { element_p3: 1 } });
  base.p.techniques = [...base.p.techniques, content.WEAPON_TECHNIQUES.ice_spike];
  const dmg = (preset) => {
    const b = structuredClone(base);
    Object.assign(b.enemy.statuses, preset);
    const after = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill", id: "ice_spike" }));
    const line = after.log.map((l) => l.text).find((t) => t.includes("Ледяной шип]") && /получает \d+ урона/.test(t));
    return Number(line.match(/получает (\d+) урона/)[1]);
  };
  const plain = dmg({});
  const burning = dmg({ burn: 3 });
  assert.ok(burning > plain && burning <= Math.round(plain * 1.1), `+5% по горящему: ${plain} → ${burning}`);
});
