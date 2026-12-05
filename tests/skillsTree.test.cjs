const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { buildSync } = require("esbuild");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const temp = fs.mkdtempSync(path.join(process.cwd(), "node_modules", ".sumrak-skills-tree-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));

function load(entry, name) {
  const outfile = path.join(temp, `${name}.cjs`);
  buildSync({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    jsx: "automatic",
    external: ["react", "react-dom", "react/jsx-runtime"],
  });
  return require(outfile);
}

const { SkillsPanel } = load("src/components/SkillsPanel.tsx", "skills-panel");
const { PlayerFactory } = load("src/model/PlayerFactory.ts", "player-factory");
const archetypeSkills = load("src/game/archetypeSkills.ts", "archetype-skills");
const { ARCHETYPES } = load("src/game/archetypes.ts", "archetypes");

function render(player) {
  return renderToStaticMarkup(React.createElement(SkillsPanel, { player, onRank: () => {} }));
}

test("дерево навыков: корень сверху, три ветки, узлы каждой ветки", () => {
  const p = { ...PlayerFactory.createInitial(), archetype: "bulwark", level: 15, skillRanks: {} };
  const html = render(p);
  assert.ok(html.includes(ARCHETYPES.bulwark.name), "архетип показан корнем");
  const branches = archetypeSkills.skillBranchesOf("bulwark");
  assert.equal(branches.length, 3, "у бастиона три ветки: «Стена», «Священный свет», «Универсальный боец»");
  for (const br of branches) {
    assert.ok(html.includes(br.name), `ветка «${br.name}» показана`);
    for (const node of br.nodes) {
      assert.ok(html.includes(node.name), `узел «${node.name}» показан`);
    }
  }
  const tiles = html.match(/aria-pressed="(true|false)"/g) ?? [];
  const nodeCount = branches.reduce((sum, br) => sum + br.nodes.length, 0);
  assert.equal(tiles.length, nodeCount + 1, `${nodeCount} плиток узлов всех веток и корень-архетип`);
});

test("дерево навыков: варвар — три ветки по 13 узлов в одной раскладке с корнем", () => {
  const p = { ...PlayerFactory.createInitial(), archetype: "barbarian", level: 15, skillRanks: {} };
  const html = render(p);
  const branches = archetypeSkills.skillBranchesOf("barbarian");
  assert.equal(branches.length, 3, "у варвара три ветки");
  for (const branch of branches) {
    assert.ok(html.includes(branch.name), `ветка «${branch.name}» показана`);
    for (const node of branch.nodes) assert.ok(html.includes(node.name), `узел «${node.name}» показан`);
  }
  const tiles = html.match(/aria-pressed="(true|false)"/g) ?? [];
  const nodes = branches.reduce((sum, b) => sum + b.nodes.length, 0);
  assert.equal(tiles.length, nodes + 1, `${nodes} плиток узлов и корень-архетип`);
});

test("дерево навыков: без выбора стоит подсказка про окно узла и архетип", () => {
  const p = { ...PlayerFactory.createInitial(), archetype: "bulwark", level: 15, skillRanks: {} };
  const html = render(p);
  assert.ok(html.includes("Нажмите на узел, чтобы открыть его описание и прокачку"), "без выбора стоит подсказка");
});

test("дерево навыков: на плитках нет кнопок «−» и «+1»", () => {
  const p = { ...PlayerFactory.createInitial(), archetype: "bulwark", level: 15, skillRanks: {} };
  const html = render(p);
  assert.ok(!html.includes("Повысить ранг"), "кнопки «+1» на плитках нет");
  assert.ok(!html.includes("Снизить ранг"), "кнопки «−» на плитках нет");
  assert.ok(!html.includes(">+1<"), "текст «+1» на плитках не выводится");
  assert.ok(!html.includes(">−<"), "текст «−» на плитках не выводится");
});

test("окно навыка: описание текущего и следующего ранга, без открытого узла — только следующий", () => {
  const { SkillNodeBody } = load("src/components/SkillsPanel.tsx", "skills-panel-body");
  const { skillNodeText } = archetypeSkills;
  const node = archetypeSkills.skillBranchesOf("bulwark")[0].nodes[0];
  const base = { ...PlayerFactory.createInitial(), archetype: "bulwark", level: 15 };
  const zero = renderToStaticMarkup(React.createElement(SkillNodeBody, { node, player: { ...base, skillRanks: {} } }));
  assert.ok(zero.includes("Что даёт"), "при нуле — блок «Что даёт»");
  assert.ok(zero.includes(skillNodeText(node, 1)), "описание первого ранга");
  assert.ok(!zero.includes("Сейчас, ранг"), "при нуле блока «Сейчас» нет");
  const one = renderToStaticMarkup(React.createElement(SkillNodeBody, { node, player: { ...base, skillRanks: { [node.id]: 1 } } }));
  assert.ok(one.includes("Сейчас, ранг 1"), "при ранге 1 показан текущий ранг");
  assert.ok(one.includes(skillNodeText(node, 1)), "описание текущего ранга");
  assert.ok(one.includes(skillNodeText(node, 2)), "описание следующего ранга");
});

test("окно навыка: прокачка заблокирована без открытого родителя, с причиной и названием родителя", () => {
  const { skillNodeRankState } = load("src/components/SkillsPanel.tsx", "skills-panel-rank");
  const branch = archetypeSkills.skillBranchesOf("bulwark")[0];
  const child = branch.nodes.find((n) => archetypeSkills.skillParentIds(n).length > 0);
  const parent = archetypeSkills.skillNodeById(archetypeSkills.skillParentIds(child)[0]);
  const base = { ...PlayerFactory.createInitial(), archetype: "bulwark", level: 15 };
  const locked = skillNodeRankState(child, { ...base, skillRanks: {} });
  assert.equal(locked.canUp, false, "без родителя прокачать нельзя");
  assert.ok(locked.reason.includes(parent.name), "причина называет открываемый узел");
  const open = skillNodeRankState(child, { ...base, skillRanks: { [parent.id]: 1 } });
  assert.equal(open.canUp, true, "с родителем и свободными очками прокачка доступна");
  assert.equal(open.canDown, false, "ранг 0 понизить нельзя");
  const broke = skillNodeRankState(child, { ...base, level: 1, skillRanks: { [parent.id]: 1 } });
  assert.equal(broke.canUp, false, "без очков прокачка недоступна");
});

test("дерево навыков: ранги отображаются на плитках, закрытые узлы приглушены", () => {
  const branch = archetypeSkills.skillBranchesOf("bulwark")[0];
  const passive = branch.nodes[0];
  const p = { ...PlayerFactory.createInitial(), archetype: "bulwark", level: 15, skillRanks: { [passive.id]: 2 } };
  const html = render(p);
  assert.ok(html.includes("2/3"), "ранг 2 из 3 показан на плитке");
  assert.ok(html.includes("opacity-50"), "узлы за закрытыми родителями приглушены");
});

test("дерево навыков: без архетипа панель не выводится", () => {
  const p = { ...PlayerFactory.createInitial(), archetype: null, skillRanks: {} };
  assert.equal(render(p), "");
});

test("спец-приём архетипа: название, описание и условие открытия для каждого архетипа", () => {
  const { ArchetypeSpecialDetails } = load("src/components/SkillsPanel.tsx", "skills-panel-special");
  for (const id of Object.keys(ARCHETYPES)) {
    const def = ARCHETYPES[id];
    const html = renderToStaticMarkup(React.createElement(ArchetypeSpecialDetails, { archetype: id, cost: 5 }));
    assert.ok(html.includes(def.special.name), `${id}: название спец-приёма`);
    assert.ok(html.includes(def.special.desc), `${id}: описание спец-приёма`);
    assert.ok(html.includes("концентрации 5"), `${id}: условие открытия`);
  }
});

test("корень-архетип нажимается: по нажатию в разделе выбора открывается спец-приём", () => {
  const p = { ...PlayerFactory.createInitial(), archetype: "barbarian", level: 15, skillRanks: {} };
  const html = render(p);
  assert.ok(html.includes(`title="Спец-приём: ${ARCHETYPES.barbarian.special.name}"`), "у корня подсказка со спец-приёмом");
});
