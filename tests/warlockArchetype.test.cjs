const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-warlock-tests-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));

function load(name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [`src/game/${name}.ts`], outfile, bundle: true, platform: "node", format: "cjs" });
  return require(outfile);
}

const battle = load("battle");
const content = load("content");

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

/** Бой с неубиваемым врагом; герой — Колдун с заданными рубежами, ветками и приёмом curse_brand. */
function warlockFight(passives = [], extra = {}) {
  const pl = {
    name: "Герой", level: 10, xp: 0, statPoints: 0,
    stats: { str: 5, agi: 5, int: 10 }, hp: 200, gold: 0,
    bag: {}, knownRecipes: [], armory: [], passives: [...passives], kills: 0, shopLevel: 1,
    statuses: { wound: 0, curse: 0, poison: 0 },
    equip: { ...EMPTY_EQUIP }, archetype: "warlock", ...extra,
  };
  const b = battle.newBattle(pl, 1, false, "classic", 0, 0);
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
  b.enemy.atk = [1, 1];
  b.p.evade = 0;
  b.p.chanceLayers.evade = { stats: [], items: [], effects: [] };
  /* Приём без лечения и без собственных эффектов врага: только урон. */
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.warding_word };
  b.p.techCds = {};
  b.p.concentration = 5;
  return b;
}

/** Проходит до следующего раунда: ходы героя завершаются, враг действует. */
function endRound(s) {
  let cur = s;
  const start = s.round;
  for (let i = 0; i < 60 && cur.round === start; i++) {
    cur = cur.queue[cur.idx] === "p" ? battle.playerAct(cur, { type: "end_turn" }) : battle.enemyStep(cur);
  }
  assert.equal(cur.round, start + 1, "раунд должен смениться");
  return cur;
}

test("Колдун: каждый приём платит 3% макс. ОЗ, не меньше 1", () => {
  const b = warlockFight();
  b.p.hp = b.p.maxHp;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  /* Плату читаем из журнала: мгновенный тик иссушения в этом же ходе лечит героя (v2). */
  const want = Math.max(1, Math.round(b.p.maxHp * 0.03));
  assert.ok(next.log.some((l) => l.text.includes(`Плата пакта: −${want} ОЗ.`)), `плата ${want}`);
});

test("Плата пакта не убивает героя: ОЗ остаётся не ниже 1", () => {
  const b = warlockFight();
  b.enemy.atk = [0, 0];
  b.p.hp = 1;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  /* Плата держит ОЗ на 1; дальше мгновенный тик иссушения лечит героя, поэтому проверяем «не ниже 1». */
  assert.ok(next.p.hp >= 1, "ОЗ не ниже 1");
  assert.ok(!next.over, "бой не закончен");
});

test("не-Колдун не платит кровью за приём", () => {
  const b = warlockFight([], { archetype: "duelist" });
  b.p.hp = b.p.maxHp;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.equal(next.p.hp, b.p.maxHp);
});

test("удачный приём накладывает иссушение на 2 раунда; тик — 6% макс. ОЗ врага", () => {
  const b = warlockFight();
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.equal(next.enemy.statuses.drainRounds, 1, "2 хода: первый тик сразу, осталось 1");
  assert.equal(next.enemy.statuses.drainTick, Math.round(next.enemy.maxHp * 0.06));
});

test("рубеж 10 «Владыка пакта»: иссушение на 2 раунда дольше", () => {
  const b = warlockFight(["arch_warlock_10"]);
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.equal(next.enemy.statuses.drainRounds, 3, "4 хода: первый тик сразу, осталось 3");
});

test("Печать пакта: лечение только у приёмов с иссушением и только при уроне", () => {
  const b = warlockFight();
  b.p.gearPassives = ["warlock_pact"];
  b.p.passivePower = { warlock_pact: { skillDamage: 25, cd: 1, vamp: 12 } };
  /* Враг маленький: мгновенный тик иссушения лечит мало, и герой не упирается в максимум (v2). */
  b.enemy.hp = 1000; b.enemy.maxHp = 1000;
  b.p.hp = Math.floor(b.p.maxHp * 0.2);
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.ok(next.log.some((l) => l.text.includes("Печать пакта: +")), "лечение от печати");
  const plain = warlockFight();
  plain.enemy.hp = 1000; plain.enemy.maxHp = 1000;
  plain.p.hp = Math.floor(plain.p.maxHp * 0.2);
  const noPact = withRandom(0.45, () => battle.playerAct(plain, { type: "weapon_skill" }));
  assert.ok(!noPact.log.some((l) => l.text.includes("Печать пакта")), "без печати лечения нет");
});

test("рубеж 5 «Тёмный пакт»: живучесть +10% от базы здоровья", () => {
  const pl = {
    name: "Герой", level: 10, xp: 0, statPoints: 0,
    stats: { str: 5, agi: 5, int: 10 }, hp: 100, gold: 0,
    bag: {}, knownRecipes: [], armory: [], passives: [], kills: 0, shopLevel: 1,
    statuses: { wound: 0, curse: 0, poison: 0 }, equip: { ...EMPTY_EQUIP }, archetype: "warlock",
  };
  const base = battle.derived(pl).maxHp;
  const pact = battle.derived({ ...pl, passives: ["arch_warlock_5"] }).maxHp;
  assert.equal(pact, base + Math.round(base * 0.1));
});

test("Владыка пакта: урон приёмов +30%, пока ОЗ героя ниже 50%", () => {
  const healthy = warlockFight(["arch_warlock_10"]);
  healthy.p.hp = healthy.p.maxHp;
  const hurt = warlockFight(["arch_warlock_10"]);
  hurt.p.hp = Math.floor(hurt.p.maxHp * 0.4);
  const plain = warlockFight();
  plain.p.hp = plain.p.maxHp;
  const dmg = (s) => 99999 - withRandom(0.45, () => battle.playerAct(s, { type: "weapon_skill" })).enemy.hp;
  const dmgHurt = dmg(hurt);
  const dmgHealthy = dmg(healthy);
  assert.ok(dmgHurt > dmgHealthy, "при низком ОЗ приём сильнее");
  assert.ok(dmgHurt >= dmg(plain), "без Владыки раненый герой бьёт слабее");
});

test("Жертвенный пакт: здоровье ровно 50% макс., без неуязвимости и иссушения; концентрация списана", () => {
  const b = warlockFight();
  b.p.concentration = 5;
  b.p.hp = b.p.maxHp;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(next.p.hp, Math.round(b.p.maxHp * 0.5), "снижает до половины");
  assert.equal(next.p.statuses.invulnerable ?? 0, 0, "неуязвимости нет");
  assert.equal(next.enemy.statuses.drainRounds ?? 0, 0, "иссушения нет");
  assert.equal(next.p.concentration, 0);
});

test("Жертвенный пакт поднимает здоровье, если было ниже половины", () => {
  const b = warlockFight();
  b.p.concentration = 5;
  b.p.hp = Math.max(1, Math.round(b.p.maxHp * 0.2));
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(next.p.hp, Math.round(b.p.maxHp * 0.5));
});

test("Цены приёмов «Кровавого пути»: Клятва 25% ОЗ, Покров 5%, Призыв 15%, Отток 5% только с узлом", () => {
  assert.deepEqual(battle.pactTechCost({}, "blood_oath"), { share: 0.25, of: "current" });
  assert.deepEqual(battle.pactTechCost({}, "blood_veil"), { share: 0.05, of: "max" });
  assert.deepEqual(battle.pactTechCost({}, "pact_call"), { share: 0.15, of: "max" });
  assert.equal(battle.pactTechCost({}, "pact_drain").share, 0.03, "Отток без узла — старая плата 3%");
  assert.equal(battle.pactTechCost({ blood_t2: 1 }, "pact_drain").share, 0.05, "Отток с узлом — 5%");
});

test("Короткий пакт: спец-приём открывается и тратит 4 концентрации", () => {
  assert.equal(battle.specialConcentrationCost("warlock", {}), 5);
  assert.equal(battle.specialConcentrationCost("warlock", { blood_p7: 1 }), 4);
  assert.equal(battle.specialConcentrationCost("barbarian", { blood_p7: 1 }), 5, "чужой архетип не меняется");
  const b = warlockFight([], { skillRanks: { blood_p7: 1 } });
  b.p.concentration = 4;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(next.p.concentration, 0, "4 списаны");
  const low = warlockFight([], { skillRanks: { blood_p7: 1 } });
  low.p.concentration = 3;
  assert.equal(battle.playerAct(low, { type: "archetype_skill" }).p.concentration, 3, "при 3 не открывается");
});

test("Печать проклятия (приём): проклятие и холод на 3 раунда", () => {
  const b = warlockFight([], { skillRanks: { brand_p1: 1, brand_t1: 1 } });
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.curse_brand };
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.equal(next.enemy.statuses.curse, 2, "3 раунда: первый тик сразу, осталось 2");
  assert.ok(next.enemy.statuses.chill > 0, "холод наложен");

});

test("Глубокая печать (N1): проклятие приёма магией держится на 1 раунд дольше", () => {
  const b = warlockFight([], { skillRanks: { brand_n1: 1 } });
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.cursed_gaze };
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.equal(next.enemy.statuses.curse, 3, "4 раунда: первый тик сразу, осталось 3");
});

test("Печать проклятия (T1) Глубокой печатью не усиливается: N1 только для приёмов магией", () => {
  const b = warlockFight([], { skillRanks: { brand_n1: 1, brand_t1: 1 } });
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.curse_brand };
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.equal(next.enemy.statuses.curse, 2, "как без узла: 3 раунда");
});

test("Холодная печать (P2): приём магией морозит врага с шансом; без выпавшего шанса — нет", () => {
  const b = warlockFight([], { skillRanks: { brand_p2: 1 } });
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.cursed_gaze };
  /* Смотрим журнал: обморожение может сняться тем же ходом (иссушение пакта), состояние врага тут не показательно. */
  const hit = withRandom(0.05, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.ok(hit.log.some((l) => l.text.includes("Холодная печать: ")), "выпавший шанс морозит врага");
  const miss = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.ok(!miss.log.some((l) => l.text.includes("Холодная печать: ")), "без шанса обморожения нет");
});

test("Ледяной ключ (T2): обморожение на 2 раунда; проклятие врага продлевается на 2", () => {
  const b = warlockFight([], { skillRanks: { brand_t2: 1 } });
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.frost_key };
  b.enemy.statuses.curse = 3;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.ok(next.enemy.statuses.chill > 0, "обморожение наложено");
  assert.ok(next.enemy.statuses.curse >= 4, "проклятие продлено: 3 + 2, минус тик");
});

test("Печать бездны (T4): урон по проклятому врагу ×1,5", () => {
  /* Урон читаем из строки приёма: в HP врага попадают тики иссушения пакта. */
  const dmg = (curse) => {
    const b = warlockFight([], { skillRanks: { brand_t4: 1 } });
    b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.abyss_seal };
    b.enemy.statuses.curse = curse;
    const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
    const line = next.log.find((l) => l.text.includes("Приём: Печать бездны"));
    return Number(/получает (\d+) урона/.exec(line.text)[1]);
  };
  const plain = dmg(0);
  const cursed = dmg(3);
  assert.ok(cursed / plain > 1.3, `проклятый враг получает больше: ${cursed} / ${plain}`);
});

test("Тёмная связь (P5): удар по проклятому врагу восстанавливает ОЗ героя", () => {
  const b = warlockFight([], { skillRanks: { brand_p5: 1 } });
  b.enemy.statuses.curse = 3;
  b.p.hp = Math.floor(b.p.maxHp * 0.5);
  /* 0.45 — обычный удар попадает; при 0.99 атака промахивается. */
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "attack", kind: "normal" }));
  assert.ok(next.log.some((l) => l.text.includes("Тёмная связь: +")), "лечение записано");
});

test("Жертвенный пакт (P7 Тёмного отпечатка): враг проклят и обморожен на 2 раунда", () => {
  const b = warlockFight([], { skillRanks: { brand_p7: 1 } });
  b.p.concentration = 5;
  b.p.hp = b.p.maxHp;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(next.enemy.statuses.curse, 1, "2 раунда: первый тик сразу, осталось 1");
  assert.equal(next.enemy.statuses.chill, 1, "обморожение так же");
});

test("Крепкий пакт (P4): плата за приём −0,5 п.п. на ранге 1, −1 п.п. на ранге 2", () => {
  const base = battle.pactTechCost({}, "pact_drain").share;
  assert.ok(Math.abs(base - battle.pactTechCost({ vitality_p4: 1 }, "pact_drain").share - 0.005) < 1e-9, "ранг 1");
  assert.ok(Math.abs(battle.pactTechCost({ vitality_p4: 2 }, "pact_drain").share - 0.02) < 1e-9, "ранг 2");
});

test("Жертвенный пакт (P7 Живучести): после пакта +5% макс. ОЗ сверх половины", () => {
  const b = warlockFight([], { skillRanks: { vitality_p7: 1 } });
  b.p.concentration = 5;
  b.p.hp = b.p.maxHp;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(next.p.hp, Math.round(b.p.maxHp * 0.5) + Math.round(b.p.maxHp * 0.05));
});

test("Живучесть (P1, ранг 1): при ОЗ ниже 50% урон приёмов +5%", () => {
  const avg = (ranks) => {
    /* Бой создаётся под фиксированным броском: иначе враг выбирается случайно и сравнение шумит. */
    const low = withRandom(0.45, () => warlockFight([], { skillRanks: ranks }));
    low.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.curse_brand };
    low.p.hp = Math.round(low.p.maxHp * 0.4);
    low.enemy.armor = 0;
    const after = withRandom(0.45, () => battle.playerAct(low, { type: "weapon_skill" }));
    return 99999 - after.enemy.hp;
  };
  assert.ok(avg({ vitality_p1: 1 }) > avg({}), "при низком ОЗ приём сильнее");

});

test("ветки Колдуна: «Тёмный отпечаток», «Живучесть», «Кровавый путь»", () => {
  const skills = load("archetypeSkills");
  const ids = skills.skillBranchesOf("warlock").map((x) => x.id);
  /* «Запас крови» убран: «Кровавый путь» заменил его. */
  assert.deepEqual(ids, ["brand", "vitality", "blood"]);

});

/* ── Кровавый путь: группа 2 (урон) ── */

test("Клятва после крови: обычная атака платит 3% макс. ОЗ, не ниже 1", () => {
  const b = warlockFight([], { skillRanks: { blood_p1: 1 } });
  b.p.hp = b.p.maxHp;
  const next = withRandom(0.99, () => battle.playerAct(b, { type: "attack", kind: "normal" }));
  assert.equal(next.p.hp, b.p.maxHp - Math.round(b.p.maxHp * 0.03), "плата 3% макс. ОЗ");
});

test("Клятва после крови: шанс кровотечения 20% (ранг 1) — при удаче 1 стак", () => {
  const b = warlockFight([], { skillRanks: { blood_p1: 1 } });
  const hit = withRandom(0.1, () => battle.playerAct(b, { type: "attack", kind: "normal" }));
  assert.equal(hit.enemy.statuses.bleed > 0, true, "кровотечение наложено");
  assert.equal(hit.enemy.statuses.bleedStacks, 1, "один стак");
  const miss = withRandom(0.99, () => battle.playerAct(b, { type: "attack", kind: "normal" }));
  assert.equal(miss.enemy.statuses.bleed ?? 0, 0, "без удачи кровотечения нет");
});

test("Удар еретика: при кровотечении на враге обычная атака даёт стаки (ранг 2 — 2 стака)", () => {
  const b = warlockFight([], { skillRanks: { blood_p1: 1, blood_p3: 2 } });
  b.enemy.statuses.bleed = 3;
  b.enemy.statuses.bleedStacks = 1;
  b.enemy.statuses.bleedTick = 5;
  const next = withRandom(0.99, () => battle.playerAct(b, { type: "attack", kind: "normal" }));
  assert.equal(next.enemy.statuses.bleedStacks, 3, "2 новых стака к 1 старому");
});

test("Иссушающий след: обычная атака иссушает врага на 1 раунд; +1 при кровотечении", () => {
  const b = warlockFight([], { skillRanks: { blood_p1: 1, blood_n1: 1 } });
  /* Иссушение: первый тик сразу, в конце действия осталось раундов = число минус тик. */
  const plain = withRandom(0.99, () => battle.playerAct(b, { type: "attack", kind: "normal" }));
  assert.equal(plain.enemy.statuses.drainRounds, 0, "1 раунд: тик сразу, без остатка");
  const b2 = warlockFight([], { skillRanks: { blood_p1: 1, blood_n1: 1 } });
  b2.enemy.statuses.bleed = 3;
  b2.enemy.statuses.bleedStacks = 1;
  b2.enemy.statuses.bleedTick = 5;
  const bled = withRandom(0.99, () => battle.playerAct(b2, { type: "attack", kind: "normal" }));
  assert.equal(bled.enemy.statuses.drainRounds, 1, "2 раунда: тик сразу, остаётся 1");
});

test("Цена крови: после приёма кровотечение 1/2/3 стака", () => {
  for (const rank of [1, 2, 3]) {
    const b = warlockFight([], { skillRanks: { blood_p2: rank } });
    b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.blood_veil };
    b.p.concentration = 5;
    const next = withRandom(0.99, () => battle.playerAct(b, { type: "weapon_skill" }));
    assert.equal(next.enemy.statuses.bleedStacks, rank, `ранг ${rank}: ${rank} стак(а)`);
  }
});

test("Возврат пакта: Отток без своего лечения; P4 лечит долю урона и повышает магическую часть", () => {
  const b = warlockFight([], { skillRanks: { blood_p2: 1, blood_p4: 1, blood_t2: 1 } });
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.pact_drain };
  b.p.concentration = 5;
  b.p.hp = Math.floor(b.p.maxHp * 0.5);
  const before = b.p.hp;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.ok(next.log.some((l) => l.text.includes("магическая часть")), "есть магическая часть удара");
  assert.ok(next.log.some((l) => l.text.includes("Возврат пакта: +")), "Возврат пакта лечит героя");
  assert.ok(next.p.hp > before - Math.round(b.p.maxHp * 0.03), "итог по ОЗ выше платы");
});

test("Густая кровь: приём по иссушенному врагу сильнее (N2 ранг 2 → +20%)", () => {
  const plainFight = warlockFight([], {});
  plainFight.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.blood_oath };
  plainFight.p.concentration = 5;
  const plain = withRandom(0.45, () => battle.playerAct(plainFight, { type: "weapon_skill" }));
  const drained = warlockFight([], { skillRanks: { blood_n2: 2 } });
  drained.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.blood_oath };
  drained.p.concentration = 5;
  drained.enemy.statuses.drainRounds = 2;
  drained.enemy.statuses.drainTick = 1;
  const boosted = withRandom(0.45, () => battle.playerAct(drained, { type: "weapon_skill" }));
  assert.ok(boosted.enemy.hp < plain.enemy.hp, "урон по иссушенному врагу больше");
});

test("Клятва крови: снимает 25% текущего ОЗ, следующая атака +25% на 3 хода", () => {
  const b = warlockFight([], { skillRanks: { blood_t1: 1 } });
  b.p.hp = Math.floor(b.p.maxHp * 0.8);
  const hpNow = b.p.hp;
  b.p.concentration = 5;
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.blood_oath };
  const cast = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.ok(cast.log.some((l) => l.text === `Плата пакта: −${Math.round(hpNow * 0.25)} ОЗ.`), "плата 25% текущего ОЗ");
  assert.equal(cast.p.statuses.bloodOathTurns, 3, "баф на 3 хода");
  const plainFight = warlockFight([], {});
  plainFight.p.statuses = { ...plainFight.p.statuses, bloodOathTurns: 0 };
  const plainHit = withRandom(0.45, () => battle.playerAct(plainFight, { type: "attack" }));
  const buffed = warlockFight([], {});
  buffed.p.statuses = { ...buffed.p.statuses, bloodOathTurns: 3 };
  const buffedHit = withRandom(0.45, () => battle.playerAct(buffed, { type: "attack" }));
  const plainDmg = plainFight.enemy.hp - plainHit.enemy.hp;
  const buffedDmg = buffed.enemy.hp - buffedHit.enemy.hp;
  assert.ok(buffedDmg > plainDmg, `атака с клятвой сильнее: ${buffedDmg} > ${plainDmg}`);
});

test("Кровяной покров: без урона, барьер 2×ИНТ на 2 хода", () => {
  const b = warlockFight([], { skillRanks: { blood_t3: 1 } });
  b.p.concentration = 5;
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.blood_veil };
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.equal(next.enemy.hp, b.enemy.hp, "урона нет");
  assert.equal(next.p.barrier, 2 * b.p.stats.int, "барьер 2×ИНТ");
  assert.equal(next.p.statuses.bloodVeilTurns, 2, "на 2 хода");
});

test("Призыв пакта: не тратит концентрацию, даёт 2 концентрации, стоит 15% макс. ОЗ", () => {
  const b = warlockFight([], { skillRanks: { blood_t4: 1 } });
  b.p.concentration = 5;
  b.p.hp = b.p.maxHp;
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.pact_call };
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.equal(next.p.concentration, 7, "5 + 2");
  /* Иссушение пассива колдуна возвращает часть ОЗ в том же ходу, поэтому плату смотрим по записи в логе. */
  assert.ok(next.log.some((l) => l.text === `Плата пакта: −${Math.round(b.p.maxHp * 0.15)} ОЗ.`), "плата 15% макс. ОЗ");
});

test("Призыв пакта без концентрации недоступен", () => {
  const b = warlockFight([], { skillRanks: { blood_t4: 1 } });
  b.p.concentration = 0;
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.pact_call };
  const next = battle.playerAct(b, { type: "weapon_skill" });
  assert.ok(next.log.some((l) => l.text.includes("концентрации")) || next.p.hp === b.p.hp, "приём не сработал");
  assert.equal(next.p.hp, b.p.hp, "ОЗ не списаны");
});

test("Кровавая кожа: барьер 50% от потраченного ОЗ (Кровяной покров тоже тратит)", () => {
  const b = warlockFight([], { skillRanks: { blood_p5: 1, blood_t3: 1 } });
  b.p.concentration = 5;
  b.p.hp = b.p.maxHp;
  b.p.barrier = 0;
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.blood_veil };
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  const spent = b.p.maxHp - next.p.hp;
  assert.equal(spent, Math.round(b.p.maxHp * 0.05), "5% макс. ОЗ");
  assert.equal(next.p.barrier, 2 * b.p.stats.int + Math.round(spent * 0.5), "покров + 50% траты");
});

test("Кровавая кожа: Жертвенный пакт барьер не создаёт", () => {
  const b = warlockFight([], { skillRanks: { blood_p5: 3 } });
  b.p.concentration = 5;
  b.p.hp = b.p.maxHp;
  b.p.barrier = 0;
  const next = battle.playerAct(b, { type: "archetype_skill" });
  assert.equal(next.p.barrier ?? 0, 0, "барьера от пакта нет");
});

test("Кровавая кожа: самоурон Клятвы после крови создаёт барьер, ОЗ не ниже 1", () => {
  const b = warlockFight([], { skillRanks: { blood_p1: 1, blood_p5: 2 } });
  b.p.hp = 1;
  b.p.barrier = 0;
  const next = withRandom(0.99, () => battle.playerAct(b, { type: "attack", kind: "normal" }));
  assert.equal(next.p.hp, 1, "ОЗ не ниже 1");
  assert.equal(next.p.barrier ?? 0, 0, "траты нет — барьера нет");
});

test("Жертвенная броня: враг снял барьер — лечение и пропуск его хода", () => {
  const b = warlockFight([], { skillRanks: { blood_p5: 1, blood_p6: 1 } });
  b.p.hp = Math.floor(b.p.maxHp * 0.5);
  b.p.barrier = 10;
  b.p.barrierMax = 10;
  const before = b.p.hp;
  battle.absorbBarrier(b, 50);
  assert.equal(b.p.barrier, 0, "барьер снят");
  assert.equal(b.p.hp, before + 2, "20% от 10 макс. барьера");
  assert.equal(b.enemy.statuses.skipTurn, 1, "враг пропустит ход");
});

test("Жертвенная броня: снятый героем барьер ничего не даёт", () => {
  const b = warlockFight([], { skillRanks: { blood_p6: 2 } });
  b.p.hp = Math.floor(b.p.maxHp * 0.5);
  b.p.barrier = 10;
  b.p.barrierMax = 10;
  const before = b.p.hp;
  battle.absorbBarrier(b, 50, false);
  assert.equal(b.p.hp, before, "без лечения");
  assert.equal(b.enemy.statuses.skipTurn ?? 0, 0, "ход врага не пропущен");
});

test("Короткий пакт: следующая атака накладывает 2 стака кровотечения", () => {
  const b = warlockFight([], { skillRanks: { blood_p7: 1 } });
  b.p.statuses.shortPactNext = 1;
  const next = withRandom(0.99, () => battle.playerAct(b, { type: "attack", kind: "normal" }));
  assert.equal(next.enemy.statuses.bleedStacks, 2, "2 стака с шансом 100%");
  assert.equal(next.p.statuses.shortPactNext, 0, "флаг израсходован");
});

test("Отток пакта: описание меняется от узла T2 «Кровавого пути»", () => {
  const base = content.WEAPON_TECHNIQUES.pact_drain;
  assert.equal(content.weaponTechniqueDesc(base, {}), base.desc, "без T2 — базовое описание");
  assert.match(content.weaponTechniqueDesc(base, {}), /лечит на 25%/, "базовое описание лечит");
  const blood = content.weaponTechniqueDesc(base, { blood_t2: 1 });
  assert.notEqual(blood, base.desc, "с T2 — другое описание");
  assert.match(blood, /Снимает кровотечение/);
  assert.doesNotMatch(blood, /лечит на 25%/, "с T2 лечения у Оттока нет");
  const other = content.WEAPON_TECHNIQUES.blood_oath;
  assert.equal(content.weaponTechniqueDesc(other, { blood_t2: 1 }), other.desc, "другие приёмы не меняются");
});

test("Отток пакта с T2 снимает кровотечение с врага", () => {
  const b = warlockFight([], { skillRanks: { blood_t2: 1 } });
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.pact_drain };
  b.p.concentration = 5;
  b.enemy.statuses.bleed = 3;
  b.enemy.statuses.bleedStacks = 2;
  b.enemy.statuses.bleedTick = 5;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.equal(next.enemy.statuses.bleed, 0, "кровотечение снято");
  assert.equal(next.enemy.statuses.bleedStacks, 0, "стаки сброшены");
});

test("Цена крови после Оттока накладывает свои стаки кровотечения", () => {
  const b = warlockFight([], { skillRanks: { blood_t2: 1, blood_p2: 2 } });
  b.p.weaponSkill = { ...content.WEAPON_TECHNIQUES.pact_drain };
  b.p.concentration = 5;
  b.enemy.statuses.bleed = 3;
  b.enemy.statuses.bleedStacks = 2;
  b.enemy.statuses.bleedTick = 5;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill" }));
  assert.equal(next.enemy.statuses.bleedStacks, 2, "Отток снял старые, Цена крови (2) добавила новые");
});
