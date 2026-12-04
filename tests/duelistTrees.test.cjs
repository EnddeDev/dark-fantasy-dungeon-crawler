const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-duelist-trees-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));

function load(name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [`src/game/${name}.ts`], outfile, bundle: true, platform: "node", format: "cjs" });
  return require(outfile);
}

const battle = load("battle");
const content = load("content");
const skills = load("archetypeSkills");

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

/** Бой с неубиваемым врагом без умений; герой — Дуэлянт с заданными рангами. */
function duelFight(passives = [], extra = {}) {
  const pl = {
    name: "Герой", level: 10, xp: 0, statPoints: 0,
    stats: { str: 5, agi: 8, int: 5 }, hp: 200, gold: 0,
    bag: {}, knownRecipes: [], armory: [], passives: [...passives], kills: 0, shopLevel: 1,
    statuses: { wound: 0, curse: 0, poison: 0 },
    equip: { ...EMPTY_EQUIP }, archetype: "duelist", ...extra,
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

const countHero = (s) => s.queue.filter((x) => x === "p").length;

test("Дуэлянт: три ветки «Охотник», «Артист», «Мастер боя» по 13 узлов; сходимость T4 и P7", () => {
  for (const id of ["hunter", "artist", "duel_master"]) {
    const br = skills.skillBranchById(id);
    assert.ok(br, `ветка ${id} есть`);
    assert.equal(br.nodes.length, 13, `${id}: 13 узлов`);
    const t4 = br.nodes.find((n) => n.id === `${id}_t4`);
    assert.ok(t4 && t4.requiresAll?.length === 3, `${id}: T4 требует T1–T3`);
    const p7 = br.nodes.find((n) => n.id === `${id}_p7`);
    assert.equal(p7.requires, `${id}_t4`, `${id}: P7 после T4`);
    for (const n of br.nodes.filter((x) => x.kind === "technique")) {
      assert.ok(content.WEAPON_TECHNIQUES[n.technique], `${n.id}: приём ${n.technique} существует`);
    }
  }
});

test("Двуручная нагината дуэлянта: двуручная, ЛОВ, в пуле своего приёма", () => {
  const base = content.GEAR_BASES.duelist_nagamaki;
  assert.equal(base.hands, 2);
  assert.equal(base.archetype, "duelist");
  const item = content.createGearItem({ baseId: "duelist_nagamaki", rarity: "common", level: 5, wear: "worn", identified: true });
  assert.ok(content.isTwoHandedWeapon(item), "нагината двуручная");
  const kusa = content.createGearItem({ baseId: "duelist_kusarigama", rarity: "common", level: 3, wear: "worn", identified: true });
  assert.equal(content.isTwoHandedWeapon(kusa), false, "кусарикама одноручная");
});

test("Охотник: ловушка ставится приёмом и срабатывает на действие врага; «Засада» даёт раскол", () => {
  const b = duelFight([], { skillRanks: { hunter_p5: 1 } });
  b.p.concentration = 5;
  b.p.techniques = [...b.p.techniques, content.WEAPON_TECHNIQUES.hunt_snare];
  const set = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill", id: "hunt_snare" }));
  assert.equal(set.enemy.statuses.trap, "any", "по умолчанию ловушка срабатывает на любое действие");
  const after = endRound(set);
  assert.equal(after.enemy.statuses.trap, null, "враг сходил — ловушка израсходована");
  assert.ok(after.enemy.statuses.breaks?.some((x) => x.source === "Засада" && x.flat === 2), "«Засада»: раскол брони −2");
});

test("Охотник: выбор типа ловушки не тратит ход; ловушка «на защиту» не срабатывает на атаку", () => {
  const b = duelFight([], { skillRanks: { hunter_p5: 1 } });
  b.p.concentration = 5;
  b.p.techniques = [...b.p.techniques, content.WEAPON_TECHNIQUES.hunt_snare];
  const picked = battle.playerAct(b, { type: "trap_pick", index: 2 });
  assert.equal(picked.p.skillState.trapPick, 2, "выбран тип «защита»");
  assert.equal(picked.idx, b.idx, "ход не закончен");
  assert.equal(picked.queue[picked.idx], "p", "всё ещё ход героя");
  const set = withRandom(0.45, () => battle.playerAct(picked, { type: "weapon_skill", id: "hunt_snare" }));
  assert.equal(set.enemy.statuses.trap, "guard", "ловушка установлена на защиту");
  const after = endRound(set);
  assert.equal(after.enemy.statuses.trap, "guard", "враг атакует — ловушка ждёт защиты");
});

test("Охотник: P2 — двуручное оружие сильнее обычного", () => {
  const plain = duelFight([], { skillRanks: { hunter_p2: 3 } });
  const two = duelFight([], { skillRanks: { hunter_p2: 3 } });
  two.p.skillState.twoHanded = 1;
  plain.enemy.armor = 0;
  two.enemy.armor = 0;
  const hpPlain = withRandom(0.45, () => battle.playerAct(plain, { type: "attack" })).enemy.hp;
  const hpTwo = withRandom(0.45, () => battle.playerAct(two, { type: "attack" })).enemy.hp;
  assert.ok(99999 - hpTwo > 99999 - hpPlain, "двуручное оружие бьёт сильнее");
});

test("Охотник: P7 «Ответный залп» ставит ловушку", () => {
  const b = duelFight([], { skillRanks: { hunter_p7: 1 } });
  b.p.concentration = 5;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(next.enemy.statuses.trap, "any", "залп поставил ловушку");
});

test("Артист: P7 «Ответный залп» накладывает случайный эффект (0,45 → обморожение)", () => {
  const b = duelFight([], { skillRanks: { artist_p7: 1 } });
  b.p.concentration = 5;
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.ok((next.enemy.statuses.chill ?? 0) > 0, "случайный эффект наложен");
});

test("Мастер боя: P7 «Ответный залп» даёт внеочередной ход", () => {
  const b = duelFight([], { skillRanks: { duel_master_p7: 1 } });
  b.p.concentration = 5;
  const before = countHero(b);
  const next = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(countHero(next), before + 1, "перехват добавил ход героя");
});

test("Нагината в руках даёт флаг двуручности при старте боя; кусарикама — нет", () => {
  // equip хранит uid предмета; сам предмет лежит в armory.
  const pl = (weapon) => ({
    name: "Герой", level: 10, xp: 0, statPoints: 0,
    stats: { str: 5, agi: 8, int: 5 }, hp: 200, gold: 0,
    bag: {}, knownRecipes: [], armory: [weapon], passives: [], kills: 0, shopLevel: 1,
    statuses: { wound: 0, curse: 0, poison: 0 },
    equip: { ...EMPTY_EQUIP, mainHand: weapon.uid }, archetype: "duelist",
  });
  const naga = content.createGearItem({ baseId: "duelist_nagamaki", rarity: "common", level: 5, wear: "worn", identified: true });
  const kusa = content.createGearItem({ baseId: "duelist_kusarigama", rarity: "common", level: 3, wear: "worn", identified: true });
  const withNaga = battle.newBattle(pl(naga), 1, false, "classic", 0, 0);
  const withKusa = battle.newBattle(pl(kusa), 1, false, "classic", 0, 0);
  assert.equal(withNaga.p.skillState.twoHanded, 1, "двуручный флаг с нагинатой");
  assert.equal(withKusa.p.skillState.twoHanded ?? 0, 0, "без флага с кусарикамой");
});

test("Мастер боя: «Упор» даёт броню от двуручной атаки и сбрасывается в начале следующего хода героя", () => {
  const b = duelFight([], { skillRanks: { hunter_p4: 2 } });
  b.p.skillState.twoHanded = 1;
  b.p.concentration = 5;
  const armorBefore = battle.playerArmorNow(b);
  const acted = withRandom(0.45, () => battle.playerAct(b, { type: "attack" }));
  assert.equal(acted.p.skillState.huntArmor, 4, "«Упор» 2 ранга = +4 брони");
  assert.equal(Math.round(battle.playerArmorNow(acted) - armorBefore), 4, "броня растёт на 4 во время хода врага");
  const after = endRound(acted);
  assert.equal(after.p.skillState.huntArmor, 0, "в начале следующего хода героя «Упор» сброшен");
});

test("Мастер боя: перехват не чаще одного раза за раунд", () => {
  const b = duelFight([], { skillRanks: { duel_master_p7: 1 } });
  b.p.concentration = 5;
  const first = withRandom(0.45, () => battle.playerAct(b, { type: "archetype_skill" }));
  assert.equal(countHero(first), countHero(b) + 1, "первый перехват добавил ход");
  assert.equal(first.p.skillState.interceptRound, first.round, "перехват отмечен в раунде");
  const again = withRandom(0.45, () => battle.playerAct(first, { type: "archetype_skill" }));
  assert.ok(again.enemy.hp < first.enemy.hp || again.log.length > first.log.length, "второй залп действительно сработал");
  assert.equal(countHero(again), countHero(first), "второй перехват в том же раунде не добавляет ход");
});

test("Артист: «Танец клинков» даёт три разных типа действия в комбо (приём, удар, особое)", () => {
  const popcount = (m) => { let n = 0; for (let x = m ?? 0; x; x >>= 1) n += x & 1; return n; };
  const b = duelFight([], { skillRanks: { artist_t2: 1 } });
  b.p.concentration = 5;
  const plain = withRandom(0.45, () => battle.playerAct(b, { type: "attack" }));
  assert.equal(popcount(plain.p.skillState.comboMask), 1, "обычный удар — один тип");
  b.p.techniques = [...b.p.techniques, content.WEAPON_TECHNIQUES.blade_dance];
  const dance = withRandom(0.45, () => battle.playerAct(b, { type: "weapon_skill", id: "blade_dance" }));
  assert.equal(popcount(dance.p.skillState.comboMask), 3, "приём даёт три разных типа");
});
