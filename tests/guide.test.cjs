const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { buildSync } = require("esbuild");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

// Keep the bundle under node_modules so external react/react-dom resolve from the repo.
const temp = fs.mkdtempSync(path.join(process.cwd(), "node_modules", ".sumrak-guide-tests-"));
process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));

function renderGuide() {
  const outfile = path.join(temp, "guide.cjs");
  buildSync({
    entryPoints: ["src/components/Guide.tsx"],
    outfile,
    bundle: true,
    platform: "node",
    format: "cjs",
    jsx: "automatic",
    external: ["react", "react-dom", "react/jsx-runtime"],
  });
  const { Guide } = require(outfile);
  return renderToStaticMarkup(
    React.createElement(Guide, {
      onOpenShop: () => {},
      onOpenArmory: () => {},
      onOpenBestiary: () => {},
    }),
  );
}

const html = renderGuide();

test("guide opens with a short game intro before the reference sections", () => {
  const about = html.indexOf('id="guide-about"');
  const stats = html.indexOf('id="guide-stats"');
  const gear = html.indexOf('id="guide-gear"');
  const combat = html.indexOf('id="guide-combat"');
  const reference = html.indexOf('id="guide-reference"');
  assert.ok(about >= 0 && stats > about && gear > stats && combat > gear && reference > combat);
  assert.match(html, /СУМРАК<\/b> — тёмное фэнтези/);
  assert.match(html, /Только вынесенная добыча становится твоей/);
});

test("guide core sections are characteristics, gear quality/wear, then combat rules", () => {
  assert.match(html, /id="guide-stats-title"[^>]*>Характеристики</);
  assert.match(html, /id="guide-gear-title"[^>]*>Снаряжение: качество и износ</);
  assert.match(html, /id="guide-combat-title"[^>]*>Правила боя</);
  assert.match(html, /3 свободных очка/);
  assert.match(html, /3 очка/);
  assert.match(html, /×1\.325/);
  assert.match(html, /×1</);
  assert.match(html, /×0\.75/);
  assert.match(html, /Ход героя — блок действий, пока хватает/);
  assert.match(html, /Защита — 10 и не заканчивает ход/);
});

test("guide codifies the new stat formulas and probability rule", () => {
  assert.doesNotMatch(html, /Уклонение даёт не Ловкость/);
  assert.ok(html.includes("Здоровье: 10 базовых + 10 × СИЛ"));
  assert.ok(html.includes("Урон оружием: 2 + 1 × СИЛ"));
  assert.ok(html.includes("Стойкость: 5% за каждое очко"));
  assert.ok(html.includes("Ход: 1 за каждое очко ЛОВ"));
  assert.ok(html.includes("Выносливость: +10 за каждое очко ЛОВ"));
  assert.ok(html.includes("Уклонение: 5% за каждое очко"));
  assert.ok(html.includes("Урон расходников: 15 + 2 × ЛОВ"));
  assert.ok(html.includes("Крит-шанс: 2% + 1% × ЛОВ"));
  assert.ok(html.includes("Магическое сопротивление: 5% за каждое очко"));
  assert.ok(html.includes("Урон приёмов и свитков: 10 + 2 × ИНТ"));
  assert.ok(html.includes("Правило вероятностей"));
  assert.ok(html.includes("x + y × (100 − x) / 100"));
  assert.ok(html.includes("20% + 10% = 28%"));
  assert.ok(html.includes("70% + 70% = 91%"));
  assert.ok(html.includes("99%"));
});

test("guide navigation anchors point to existing sections", () => {
  for (const id of ["guide-stats", "guide-gear", "guide-combat", "guide-techniques", "guide-biomes", "guide-reference"]) {
    assert.ok(html.includes(`href="#${id}"`), `missing nav link ${id}`);
    assert.ok(html.includes(`id="${id}"`), `missing section ${id}`);
  }
});

test("weapon techniques section sits between combat rules and maze types", () => {
  const combat = html.indexOf('id="guide-combat"');
  const techniques = html.indexOf('id="guide-techniques"');
  const biomes = html.indexOf('id="guide-biomes"');
  assert.ok(combat >= 0 && techniques > combat && biomes > techniques);
  assert.match(html, /id="guide-techniques-title"[^>]*>Приёмы оружия</);
});

test("weapon techniques section lists every technique and epic skill", () => {
  const start = html.indexOf('id="guide-techniques"');
  const section = html.slice(start, html.indexOf('id="guide-biomes"'));
  for (const name of [
    "Ответ бастиона",
    "Приговор лат",
    "Яростный размах",
    "Раскол черепа",
    "Ярый отпор",
    "Кровавый вихрь",
    "Метка смерти",
    "Парные клыки",
    "Удар открытия",
    "Теневой захват",
    "Ядовитая цепь",
    "Встречный выпад",
    "Отток пакта",
    "Печать проклятия",
    "Ледяной ключ",
    "Проклятый взгляд",
    "Печать бездны",
    "Реприза души",
    "Жизненная нить",
    "Последний вздох",
    "Жатва жизни",
    "Слово защиты",
    "Слово творения",
    "Буря свитков",
    "Ледяной шип",
    "Огненная стена",
    "Стихийный вихрь",
    "Пламенная строка",
    "Большой свод",
    "Чёрная метка",
    "Ледяная жертва",
    "Кровавая печать",
    "Запретное слово",
    "Стена щитов",
    "Жатва бездны",
    "Укус змеи",
    "Тень за спиной",
    "Двойной порез",
    "Выпад",
    "Фехтование",
    "Обманка",
    "Повторение",
    "Пузырь",
    "Искра",
    "Наступление",
    "Пробитие",
    "Подготовка",
    "Эхо",
    "Крушение",
    "Снос",
    "Казнь",
    "Звон",
    "Размах",
    "Дробящая доска",
    "Выброс",
    "Целебный дождь",
    "Вытягивание жизни",
    "Копьё вперёд",
    "Бросок",
    "Змеиный выпад",
    "Слабость не приговор",
    "Второе дыхание",
    "Обратный хват",
    "Гильотина",
    "Воронка",
    "Захват",
    "Кувалда",
    "Стена",
    "Метеор",
    "Ядовитый удар",
    "Кислотный плевок",
    "Ядовитый туман",
    "Смертельный коктейль",
    "Удар из тени",
    "Прицельный удар",
    "Затаённый выпад",
    "Казнь во тьме",
    "Отравленный кинжал",
    "Залп кинжалов",
    "Точный бросок",
    "Град клинков",
  ]) {
    assert.ok(section.includes(name), `missing technique ${name}`);
  }
  assert.match(section, /Всего приёмов оружия<b[^>]*> 115</);
  for (const name of ["Огненный шар", "Кровавое копьё", "Эгида пепла", "Теневой росчерк", "Дыхание склепа"]) {
    assert.ok(section.includes(name), `missing epic skill ${name}`);
  }
  /* одиночные модели без пула тоже на месте */
  for (const name of ["Клеймор следопыта", "Копьё пещерного охотника", "Осадный молот", "Кинжал затяжки", "Пепельная палочка"]) {
    assert.ok(section.includes(name), `missing weapon ${name}`);
  }
  assert.match(section, /магия/);
});

test("extra reference material is collapsed by default", () => {
  const referenceStart = html.indexOf('id="guide-reference"');
  const reference = html.slice(referenceStart);
  assert.ok(reference.includes("<details"));
  assert.doesNotMatch(reference, /<details[^>]*\sopen/);
  for (const id of ["guide-map", "guide-gear-details", "guide-levels", "guide-archetypes", "guide-craft", "guide-quests", "guide-bestiary", "guide-events", "guide-return"]) {
    assert.ok(reference.includes(`id="${id}"`), `missing reference ${id}`);
  }
});

test("guide keeps the current combat and crafting numbers", () => {
  assert.ok(html.includes("Урон расходников — 15 + 2 × ЛОВ"));
  assert.ok(html.includes("Обычные зелья лечения и поддержки работают без множителя"));
  assert.match(html, /25% сопротивления эффектам/);
  assert.ok(html.includes("Ускорение от снаряжения"));
  assert.ok(html.includes("каждый раунд"));
  assert.ok(html.includes("+1 на уровнях 5–6"), "ускорение начинается с 5 уровня");
  assert.ok(html.includes("+2 на 7–8"));
  assert.ok(html.includes("+3 на 9–10"));
  assert.match(html, /200 золота/);
  assert.match(html, /каждый следующий уровень дороже на/);
  assert.match(html, /качество 100 \/ 500 \/ 1000 золота/);
  assert.match(html, /изношенность 100 \/ 375/);
  assert.match(html, /шанс успеха 80%/);
});

test("guide lists gear types, item stat rules, all positive effects and all negative effects", () => {
  assert.ok(html.includes("Оружие"), "гид объясняет тип «оружие»");
  assert.ok(html.includes("ни здоровья, ни защиты"), "оружие не даёт защитных характеристик");
  assert.ok(html.includes("Тяжёлая требует СИЛ"), "тяжёлая броня требует СИЛ");
  assert.ok(html.includes("СИЛ даёт защиту и немного здоровья"), "аксессуары дают бонус по характеристике");
  assert.ok(html.includes("Свойство у аксессуара есть"), "у аксессуара всегда есть свойство");
  assert.ok(html.includes("только в правую"), "меч, молот и посох — только правая рука");
  assert.ok(html.includes("магическими"), "приёмы посоха и палочки магические");
  for (const name of ["Вампиризм", "Магический вампиризм", "Шанс крита", "Критический урон", "Регенерация", "Укрепление", "Магическое сопротивление", "Наступление", "Ярость", "Ускорение", "Мудрость", "Мощь", "Точность", "Шипы"]) {
    assert.ok(html.includes(name), name);
  }
  for (const name of ["Проклятие", "Яд", "Горение", "Кровотечение", "Обморожение", "Увядание", "Оглушение", "Страх", "Раскол"]) {
    assert.ok(html.includes(name), name);
  }
});


test("guide explains the five labyrinth biomes and their exact spawn chances", () => {
  const section = html.indexOf('id="guide-biomes"');
  const reference = html.indexOf('id="guide-reference"');
  assert.ok(section > 0 && reference > section);
  for (const name of ["Классический лабиринт", "Подземное болото", "Ледяные просторы", "Тёмное подземелье", "Огненные недра"]) {
    assert.ok(html.includes(name), name);
  }
  assert.ok(html.includes("1–2 этажах"));
  assert.ok(html.includes("30%"));
  assert.ok(html.includes("17,5%"));
  assert.ok(html.includes("Лечение обоих участников −50%"));
  assert.ok(html.includes("−3 ОЗ в начале своего хода"));
  assert.ok(html.includes("Видимость 2 клетки"));
  assert.ok(html.includes("горение усиливается на 2 ОЗ"));
});

test("guide documents reset, declining enemy scaling, traps, specials and new reagents", () => {
  assert.ok(html.includes("100 × текущий уровень героя"));
  assert.ok(html.includes("1/1/1"));
  assert.ok(html.includes("1.50"));
  assert.ok(html.includes("1.45"));
  assert.ok(html.includes("1.05"));
  assert.ok(html.includes("Подготовиться и принять"));
  assert.ok(html.includes("Обойти"));
  assert.ok(html.includes("Обезвредить"));
  assert.ok(html.includes("снаряжения сапёра"));
  assert.ok(html.includes("Отмычки"));
  assert.ok(html.includes("Потрёпанная карта"));
  assert.ok(html.includes("Бурдюк с водой"));
  assert.ok(html.includes("Факел"));
  assert.ok(html.includes("пергамент"));
  assert.ok(html.includes("магические чернила"));
  assert.ok(html.includes("металлолом"));
  assert.ok(html.includes("фляга"));
  assert.ok(html.includes("2 реагента за каждый уровень предмета"));
  assert.ok(html.includes("Без реагентов неудача уничтожает предмет"));
  assert.ok(html.includes("шанс неудачи"));
  assert.ok(html.includes("случайных находок на ней нет"), "пустая клетка — тишина");
  assert.ok(!html.includes("1–3 реагента"), "на пустых клетках реагенты не находятся");
  assert.ok(html.includes("6 вариантов"));
});
