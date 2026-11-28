const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-preview-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));

function load(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({ entryPoints: [entry], outfile, bundle: true, platform: "node", format: "cjs", external: ["react", "react-dom", "react/jsx-runtime"] });
  return require(outfile);
}

const battle = load("src/game/battle.ts", "battle");
const { PlayerFactory } = load("src/model/PlayerFactory.ts", "player-factory");

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Бой с крысой, у которой броня 40, и заданным пробитием героя. */
function fight(seed, pierce) {
  const orig = Math.random;
  Math.random = rng(seed);
  try {
    const b = battle.newBattle(JSON.parse(JSON.stringify(PlayerFactory.createInitial())), 1, false, "crypt", 0, 0);
    b.enemy.hp = 99999;
    b.enemy.maxHp = 99999;
    b.enemy.armor = 40;
    b.queue = ["p", "e"];
    b.idx = 0;
    b.p.statuses.nextPierce = pierce ? 1 : 0;
    return b;
  } finally {
    Math.random = orig;
  }
}

test("подсказка урона не тратит Змеиный выпад и не меняет состояние героя", () => {
  const b = fight(5, true);
  const before = JSON.stringify(b.p.statuses);
  const first = battle.heroAttackDamage(b, "normal");
  const second = battle.heroAttackDamage(b, "normal");
  assert.equal(JSON.stringify(b.p.statuses), before, "состояние героя не меняется");
  assert.deepEqual(first, second, "повторная подсказка такая же");
  assert.equal(b.p.statuses.nextPierce, 1, "пробитие ещё не потрачено");
});

test("пробитие видно в подсказке: первый удар идёт сквозь броню, как в бою", () => {
  const withPierce = battle.heroAttackDamage(fight(5, true), "safe");
  const without = battle.heroAttackDamage(fight(5, false), "safe");
  assert.ok(withPierce.min > without.min, "с пробитием урон выше, броня не режет");
  assert.ok(withPierce.max <= withPierce.min * 3, "диапазон не разваливается");
});

test("подсказка совпадает с реальным ударом, пробитие тратится один раз", () => {
  let checked = 0;
  for (let seed = 1; seed <= 200 && checked < 5; seed++) {
    const b = fight(seed, true);
    const range = battle.heroAttackDamage(b, "safe");
    const orig = Math.random;
    Math.random = rng(seed + 99);
    let after;
    try {
      after = battle.playerAct(b, { type: "attack", kind: "safe" });
    } finally {
      Math.random = orig;
    }
    const hits = after.log.filter((l) => l.text.includes("получает"));
    if (hits.length !== 1 || after.log.some((l) => l.text.includes("Критический"))) continue;
    const dealt = Number(hits[0].text.match(/получает (\d+) урона/)[1]);
    assert.equal(dealt, range.min, `seed ${seed}: удар ${dealt}, подсказка ${range.min}`);
    assert.equal(after.p.statuses.nextPierce, 0, "пробитие потрачено ударом");
    checked += 1;
  }
  assert.ok(checked >= 3, "нашлось достаточно попаданий без крита для проверки");
});
