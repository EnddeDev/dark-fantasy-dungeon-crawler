/* Оружие в левой руке даёт приём: и стартовый кинжал из лавки, и одноручное оружие во второй руке. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-offhand-technique-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
function load(name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [`src/game/${name}.ts`], outfile, bundle: true, platform: "node", format: "cjs" });
  return require(outfile);
}
const battle = load("battle");
const content = load("content");

const EMPTY_EQUIP = { mainHand: null, offHand: null, head: null, body: null, feet: null, wrists: null, ring1: null, ring2: null, amulet: null };
const fixedRng = () => 0.5;

/** Герой с одним предметом в левой руке; правая рука — пустой «Кулак» (у базы без приёма). */
function withOffHand(baseId) {
  const off = content.createGearItem({ baseId, rarity: "common", identified: true, level: 2, rng: fixedRng });
  off.uid = "off1";
  const main = content.createGearItem({ baseId: "start_mace", rarity: "common", identified: true, level: 1, rng: fixedRng });
  main.uid = "main1";
  return {
    name: "Тест", level: 3, xp: 0, statPoints: 0, stats: { str: 4, agi: 4, int: 4 }, hp: 30, gold: 0,
    bag: {}, pouch: [null, null, null, null, null], knownRecipes: [], passives: [], kills: 0, shopLevel: 1,
    statuses: { wound: 0, curse: 0, poison: 0 }, skillRanks: {}, archetype: null,
    armory: [main, off],
    equip: { ...EMPTY_EQUIP, mainHand: "main1", offHand: "off1" },
  };
}

test("стартовый лёгкий кинжал в левой руке даёт приём, а не только обычный удар", () => {
  const base = content.GEAR_BASES.start_offknife;
  assert.ok(base.weaponSkill, "у стартового кинжала должен быть приём");
  const d = battle.derived(withOffHand("start_offknife"));
  const fromOff = d.techniques.filter((t) => t.source === "Лёгкий кинжал");
  assert.equal(fromOff.length, 1, `приёмы: ${d.techniques.map((t) => t.id + "<" + t.source + ">").join(", ")}`);
  assert.equal(fromOff[0].scaleStat, "agi");
});

test("приём оружия в левой руке попадает в список приёмов боя и остаётся, когда в правой нет приёма", () => {
  const d = battle.derived(withOffHand("start_offknife"));
  assert.ok(d.techniques.length >= 1);
  assert.ok(content.TECHNIQUE_POOL.start_offknife.includes(d.weaponSkill?.id), `основной приём: ${d.weaponSkill?.id}`);
});

test("одноручное оружие во второй руке (кинжал, рапира, топор) тоже даёт приём", () => {
  for (const baseId of ["dagger", "rapier", "axe"]) {
    const d = battle.derived(withOffHand(baseId));
    const name = content.GEAR_BASES[baseId].name;
    assert.ok(d.techniques.some((t) => t.source === name), `${baseId} в левой руке: ${d.techniques.map((t) => t.source).join(", ")}`);
  }
});
