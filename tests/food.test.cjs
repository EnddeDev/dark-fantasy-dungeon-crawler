const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { buildSync } = require("esbuild");

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "sumrak-food-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));

function load(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    external: ["react", "react-dom", "react/jsx-runtime"],
  });
  return require(outfile);
}

const { GameController } = load("src/controllers/GameController.ts", "game-controller");
const { MemoryStorage } = load("src/model/SaveRepository.ts", "save-repository");
const content = load("src/game/content.ts", "content");
const battle = load("src/game/battle.ts", "battle");
const pouch = load("src/game/pouch.ts", "pouch");
const { FOOD_STAMINA } = load("src/game/stamina.ts", "stamina");
load("src/game/biomes.ts", "biomes");

function makeGame() {
  return new GameController(new MemoryStorage());
}

/** Игра на карте этажа 1; сумка — только еда, выносливость — заданная. */
function onMap(food, stamina) {
  const game = makeGame();
  game.enterLobby("train");
  game.startRun(1);
  game.closeModal();
  game.model.updatePlayer((p) => ({ ...p, bag: { ...p.bag, food }, stamina }));
  return game;
}

const maxOf = (game) => battle.derived(game.model.getSnapshot().player).staminaMax;

test("еда: спец. предмет за 5 золотых, восстанавливает 2 выносливости за единицу", () => {
  const def = content.ITEMS.food;
  assert.ok(def, "предмет есть в каталоге");
  assert.equal(def.kind, "special");
  assert.equal(def.price, 5);
  assert.equal(def.use.type, "special_food");
  assert.equal(FOOD_STAMINA, 2);
  assert.equal(def.use.power, 2);
  assert.ok(content.canBuySupply("food", 1), "доступна уже в первой лавке");
});

test("еда: в лавке в группе спец. предметов и покупается за 5 золотых", () => {
  const game = makeGame();
  game.model.updatePlayer((p) => ({ ...p, gold: 20, bag: {} }));
  const before = game.model.getSnapshot().player;
  const msg = game.lobby.buyConsumable(content.ITEMS.food);
  const after = game.model.getSnapshot().player;
  assert.ok(msg, "покупка прошла");
  assert.equal(after.bag.food, 1);
  assert.equal(before.gold - after.gold, 5);
});

test("еда на карте: съедает выбранное количество и восстанавливает 2 за единицу", () => {
  const game = onMap(5, 0);
  const max = maxOf(game);
  game.model.updatePlayer((p) => ({ ...p, stamina: max - 10 }));
  game.dungeon.useFieldItem("food", 3);
  const s = game.model.getSnapshot();
  assert.equal(s.player.bag.food, 2, "съедено 3 из 5");
  assert.equal(s.player.stamina, max - 4, "+6 выносливости");
});

test("еда на карте: не больше, чем нужно до полной выносливости", () => {
  const game = onMap(5, 0);
  const max = maxOf(game);
  game.model.updatePlayer((p) => ({ ...p, stamina: max - 3 }));
  game.dungeon.useFieldItem("food", 9);
  const s = game.model.getSnapshot();
  assert.equal(s.player.stamina, max, "до полной, не выше максимума");
  assert.equal(s.player.bag.food, 3, "нужно две единицы (по 2), съедено две");
});

test("еда на карте: не больше, чем есть в сумке", () => {
  const game = onMap(2, 0);
  const max = maxOf(game);
  game.dungeon.useFieldItem("food", 10);
  const s = game.model.getSnapshot();
  assert.equal(s.player.bag.food === undefined ? 0 : s.player.bag.food, 0, "съедено всё, что было");
  assert.equal(s.player.stamina, 4, "2 единицы по 2");
  assert.ok(max > 4);
});

test("еда на карте: при полной выносливости не тратится", () => {
  const game = onMap(4, 0);
  const max = maxOf(game);
  game.model.updatePlayer((p) => ({ ...p, stamina: max }));
  game.dungeon.useFieldItem("food", 2);
  const s = game.model.getSnapshot();
  assert.equal(s.player.bag.food, 4, "ничего не съедено");
  assert.equal(s.player.stamina, max);
  assert.equal(s.modal?.kind, "note", "игрок видит, почему еда не потрачена");
});

test("еда: в бою не применяется и не тратится", () => {
  assert.equal(pouch.canPouch("food"), false, "в сумку боя не кладётся");
  assert.equal(pouch.usableFromPouchInBattle("food"), false);
  const game = onMap(3, 10);
  const pl = game.model.getSnapshot().player;
  const biome = Object.keys(require(path.join(temp, "biomes.cjs")).BIOMES)[0];
  const b = battle.newBattle({ ...pl, bag: { food: 3 } }, 1, false, biome, 0, 0);
  b.queue = ["p", "e"];
  b.idx = 0;
  const after = battle.playerAct(b, { type: "item", id: "food" });
  assert.equal(after.p.stamina, b.p.stamina, "выносливость в бою не меняется");
  assert.equal(after.bag.food, 3, "еда в бою не расходуется");
});
