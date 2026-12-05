/**
 * Навыки архетипа: одно дерево на архетип, корень — архетип, три ветки.
 *
 * В ветке четыре узла:
 *   1. пассив — даёт эффект до приёма;
 *   2. приём — техника оружия, которую усиливает пассив (требует пассив);
 *   3. усиление приёма и 4. новый эффект приёма — развилка, берутся вместе (требуют приём).
 *
 * Каждый узел качается от 0 до 3. Ранг 0 — узел не открыт, эффекта нет.
 * Числа в `values` заданы для рангов 1, 2, 3 (индекс = ранг − 1).
 * Очки: 1 за каждый уровень выше 5; на 15 уровне — 10. Полное дерево архетипа — 36.
 */
import type { ArchetypeId } from "./archetypes";
import type { Player } from "./types";

/** Выбор архетипа на 5 уровне: очки навыков начинаются с 6. */
export const SKILL_BASE_LEVEL = 5;
/** Потолок уровня героя: очки навыков на 15 уровне — 10. */
export const SKILL_LEVEL_CAP = 15;
/** Максимальный ранг одного узла. */
export const SKILL_RANK_MAX = 3;

export type SkillNodeKind = "passive" | "technique" | "upgrade" | "effect";

/** Числа узла по рангам: [ранг 1, ранг 2, ранг 3]. */
export type SkillValues = Record<string, [number, number, number]>;

export interface SkillNodeDef {
  /** Id узла: `<ветка>_<passive|tech|up|fx>`. */
  id: string;
  branch: string;
  archetype: ArchetypeId;
  kind: SkillNodeKind;
  name: string;
  /** Текст с подстановками `{ключ}` из `values`. */
  desc: string;
  values: SkillValues;
  /** Для приёма: id техники оружия из `TECHNIQUE_POOL`. */
  technique?: string;
  /** Максимальный ранг узла: по умолчанию SKILL_RANK_MAX; у глубоких узлов ветки «Кровавый путь» меньше. */
  maxRank: number;
  /** Узел, который должен быть открыт (ранг ≥ 1) до этого. */
  requires: string | null;
  /** Несколько родителей: открыты все (сходимость). Если задано, `requires` не используется. */
  requiresAll?: string[];
}

/** Родители узла: все должны быть открыты (ранг ≥ 1). */
export function skillParentIds(node: SkillNodeDef): string[] {
  if (node.requiresAll) return node.requiresAll;
  return node.requires ? [node.requires] : [];
}

export interface SkillBranchDef {
  id: string;
  archetype: ArchetypeId;
  name: string;
  desc: string;
  /** Порядок: пассив, приём, усиление, эффект. */
  nodes: SkillNodeDef[];
}

/**
 * Кровавый путь (колдун): три под-ветки сходятся в «Призыве пакта».
 * Порядок узлов — от предка к потомку (миграция и сброс рангов на это опираются).
 * Ранги: вход ветки — макс. 3 (или 2 у «Кровавой кожи»), глубже — 2, спец — 1; приёмы — 1.
 */
const BLOOD_NODES: SkillNodeDef[] = [
  { id: "blood_p1", branch: "blood", archetype: "warlock", kind: "passive", maxRank: 3, requires: null, name: "Клятва после крови",
    desc: "Обычная атака снимает 3% макс. ОЗ и даёт {chance}% шанс наложить кровотечение (1 стак).", values: { chance: [20, 40, 60] } },
  { id: "blood_p2", branch: "blood", archetype: "warlock", kind: "passive", maxRank: 3, requires: null, name: "Цена крови",
    desc: "После приёма накладывает кровотечение: {stacks} стак(а).", values: { stacks: [1, 2, 3] } },
  { id: "blood_p5", branch: "blood", archetype: "warlock", kind: "passive", maxRank: 3, requires: null, name: "Кровавая кожа",
    desc: "Потраченное здоровье создаёт магический барьер: {share}% от потраченного.", values: { share: [50, 75, 100] } },
  { id: "blood_n1", branch: "blood", archetype: "warlock", kind: "passive", maxRank: 2, requires: "blood_p1", name: "Иссушающий след",
    desc: "Обычная атака иссушает врага на {rounds} раунд(а). Если на враге есть кровотечение, +1 раунд.", values: { rounds: [1, 2, 2] } },
  { id: "blood_p3", branch: "blood", archetype: "warlock", kind: "passive", maxRank: 2, requires: "blood_p1", name: "Удар еретика",
    desc: "Если на враге есть кровотечение, обычная атака накладывает {stacks} стак кровотечения.", values: { stacks: [1, 2, 2] } },
  { id: "blood_n2", branch: "blood", archetype: "warlock", kind: "passive", maxRank: 2, requires: "blood_p2", name: "Густая кровь",
    desc: "Приём по врагу с иссушением наносит +{pct}% урона.", values: { pct: [10, 20, 20] } },
  { id: "blood_p4", branch: "blood", archetype: "warlock", kind: "passive", maxRank: 2, requires: "blood_p2", name: "Возврат пакта",
    desc: "Восстанавливает {heal}% урона, нанесённого «Отток пакта».", values: { heal: [10, 20, 20] } },
  { id: "blood_t1", branch: "blood", archetype: "warlock", kind: "technique", maxRank: 1, requires: "blood_p3", name: "Клятва крови",
    desc: "Урон оружия. Снимает 25% текущего здоровья; атака +25% на 3 хода.", technique: "blood_oath", values: {} },
  { id: "blood_t2", branch: "blood", archetype: "warlock", kind: "technique", maxRank: 1, requires: "blood_p4", name: "Отток пакта",
    desc: "Урон оружия. Снимает кровотечение с врага. Половина урона магическая; «Возврат пакта» повышает её. Стоит 5% макс. ОЗ.", technique: "pact_drain", values: {} },
  { id: "blood_p6", branch: "blood", archetype: "warlock", kind: "passive", maxRank: 2, requires: "blood_p5", name: "Жертвенная броня",
    desc: "Когда враг снимает твой барьер, лечишься на {heal}% макс. барьера, и враг пропускает свой следующий ход.", values: { heal: [20, 30, 30] } },
  { id: "blood_t3", branch: "blood", archetype: "warlock", kind: "technique", maxRank: 1, requires: "blood_p6", name: "Кровяной покров",
    desc: "Барьер на 2 хода, величина — удвоенный ИНТ. Стоит 5% макс. ОЗ.", technique: "blood_veil", values: {} },
  { id: "blood_t4", branch: "blood", archetype: "warlock", kind: "technique", maxRank: 1, requires: null, requiresAll: ["blood_t1", "blood_t2", "blood_t3"], name: "Призыв пакта",
    desc: "Не тратит концентрацию, даёт 2 концентрации. Стоит 15% макс. ОЗ. Перезарядка 1 раунд.", technique: "pact_call", values: {} },
  { id: "blood_p7", branch: "blood", archetype: "warlock", kind: "passive", maxRank: 1, requires: "blood_t4", name: "Короткий пакт",
    desc: "«Жертвенный пакт» тратит 4 концентрации вместо 5. Следующая атака с 100% шансом накладывает 2 стака кровотечения.", values: {} },
];

const BLOOD_BRANCH: SkillBranchDef = {
  id: "blood",
  archetype: "warlock",
  name: "Кровавый путь",
  desc: "Кровотечение, иссушение и барьер из потраченной крови. Три под-ветки сходятся в «Призыве пакта».",
  nodes: BLOOD_NODES,
};

/**
 * Берсерк (варвар): урон от Озлобления; чем меньше здоровья, тем больше ходов. Кровотечение — дополнительный урон.
 * Структура как у «Кровавого пути»: три под-ветки сходятся в «Кровавом вихре», P7 — спец-приём.
 * Ранги: вход ветки — макс. 3, глубже — 2, сходимость и P7 — 1; приёмы — 1.
 */
const BERSERK_NODES: SkillNodeDef[] = [
  { id: "berserk_p1", branch: "berserk", archetype: "barbarian", kind: "passive", maxRank: 3, requires: null, name: "Озлобление",
    desc: "Каждый удар врага по тебе даёт стак Озлобления (максимум {max}). Обычная атака +{pct}% урона за стак. Стаки не тратит.",
    values: { pct: [2, 3, 4], max: [5, 5, 5] } },
  { id: "berserk_p2", branch: "berserk", archetype: "barbarian", kind: "passive", maxRank: 3, requires: null, name: "Бешенство",
    desc: "При ОЗ ниже 50% приёмы наносят +{pct}% урона.", values: { pct: [10, 15, 20] } },
  { id: "berserk_p5", branch: "berserk", archetype: "barbarian", kind: "passive", maxRank: 3, requires: null, name: "Бешеная стойка",
    desc: "При ОЗ ниже 50% входящий урон −{pct}%.", values: { pct: [4, 6, 8] } },
  { id: "berserk_n1", branch: "berserk", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "berserk_p1", name: "Вторая кровь",
    desc: "Обычная атака по врагу с кровотечением восстанавливает {pct}% макс. ОЗ.", values: { pct: [1, 2, 2] } },
  { id: "berserk_p3", branch: "berserk", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "berserk_p1", name: "Кровоток",
    desc: "Обычная атака с шансом {chance}% накладывает кровотечение на 1 раунд.", values: { chance: [15, 25, 25] } },
  { id: "berserk_n2", branch: "berserk", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "berserk_p2", name: "Кровавый удар",
    desc: "Приём с уроном накладывает кровотечение на {rounds} раунд(а).", values: { rounds: [2, 3, 3] } },
  { id: "berserk_p4", branch: "berserk", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "berserk_p2", name: "Предел раскола",
    desc: "Потолок бонуса «Раскола черепа» {cap}% (вместо 60%).", values: { cap: [70, 80, 80] } },
  { id: "berserk_t1", branch: "berserk", archetype: "barbarian", kind: "technique", maxRank: 1, requires: "berserk_p3", name: "Яростный размах",
    desc: "Урон оружия: два удара подряд. Тратит все стаки Озлобления: +4% урона за стак.", technique: "rage_sweep", values: {} },
  { id: "berserk_t2", branch: "berserk", archetype: "barbarian", kind: "technique", maxRank: 1, requires: "berserk_p4", name: "Раскол черепа",
    desc: "Урон оружия + 3,2×СИЛ; за каждые 10% недостающего здоровья врага +6% урона, до предела «Предела раскола».", technique: "skull_split", values: {} },
  { id: "berserk_p6", branch: "berserk", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "berserk_p5", name: "Звериный ритм",
    desc: "При ОЗ ниже 50% +1 ход в раунде; ранг 2 — при ОЗ ниже 30% ещё +1.", values: {} },
  { id: "berserk_t3", branch: "berserk", archetype: "barbarian", kind: "technique", maxRank: 1, requires: "berserk_p6", name: "Ярый отпор",
    desc: "Защита до начала твоего следующего хода. Пока она держится, каждый удар врага даёт 2 стака Озлобления.", technique: "berserk_guard", values: {} },
  { id: "berserk_t4", branch: "berserk", archetype: "barbarian", kind: "technique", maxRank: 1, requires: null, requiresAll: ["berserk_t1", "berserk_t2", "berserk_t3"], name: "Кровавый вихрь",
    desc: "Озлобление сразу до максимума; два обычных удара подряд, тратят стаки Озлобления.", technique: "berserk_vortex", values: {} },
  { id: "berserk_p7", branch: "berserk", archetype: "barbarian", kind: "passive", maxRank: 1, requires: "berserk_t4", name: "Звериный расчёт",
    desc: "«Кровавый расчёт» получает +10% урона за стак Озлобления и накладывает кровотечение на 2 раунда.", values: {} },
];

const BERSERK_BRANCH: SkillBranchDef = {
  id: "berserk",
  archetype: "barbarian",
  name: "Берсерк",
  desc: "Урон от Озлобления: меньше здоровья — больше ходов. Кровотечение — дополнительный урон. Три под-ветки сходятся в «Кровавом вихре».",
  nodes: BERSERK_NODES,
};

/**
 * Великан (варвар): большой запас ОЗ, сила растёт от негативов на герое. Стоимость — негативы на себе.
 * Структура как у «Берсерка»: три под-ветки, сходимость T4, спец P7 «Тяжёлая плата».
 */
const GIANT_NODES: SkillNodeDef[] = [
  { id: "giant_p1", branch: "giant", archetype: "barbarian", kind: "passive", maxRank: 3, requires: null, name: "Шкура из ран",
    desc: "Обычная атака +{pct}% урона за каждый негативный эффект на герое (до 3).", values: { pct: [3, 5, 7] } },
  { id: "giant_p2", branch: "giant", archetype: "barbarian", kind: "passive", maxRank: 3, requires: null, name: "Закалка боли",
    desc: "Приёмы +{pct}% урона за каждый негативный эффект на герое (до 3).", values: { pct: [3, 5, 7] } },
  { id: "giant_p5", branch: "giant", archetype: "barbarian", kind: "passive", maxRank: 3, requires: null, name: "Большой запас",
    desc: "Максимум ОЗ +{pct}%.", values: { pct: [10, 15, 20] } },
  { id: "giant_p3", branch: "giant", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "giant_p1", name: "Крепкие раны",
    desc: "Обычная атака +{pct}% макс. ОЗ урона за каждый негативный эффект на герое.", values: { pct: [2, 3, 3] } },
  { id: "giant_n1", branch: "giant", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "giant_p1", name: "Цепь ран",
    desc: "Обычная атака с шансом {chance}% накладывает на врага «Сломанную броню» на {rounds} раунд(а).", values: { chance: [25, 35, 35], rounds: [1, 2, 2] } },
  { id: "giant_p4", branch: "giant", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "giant_p2", name: "Чужая боль",
    desc: "Приём по врагу со «Сломанной бронёй» наносит +{pct}% урона.", values: { pct: [10, 20, 20] } },
  { id: "giant_n2", branch: "giant", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "giant_p2", name: "Раздробление",
    desc: "Приём накладывает на врага «Сломанную броню» на {rounds} раунд(а).", values: { rounds: [1, 2, 2] } },
  { id: "giant_p6", branch: "giant", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "giant_p5", name: "Сопротивление боли",
    desc: "Стойкость и магическое сопротивление +{pct}% за каждый негативный эффект на герое (до 3).", values: { pct: [5, 8, 8] } },
  { id: "giant_t1", branch: "giant", archetype: "barbarian", kind: "technique", maxRank: 1, requires: "giant_p3", name: "Удар великана",
    desc: "Урон оружия + 2×СИЛ. На себя «Рана» на 2 раунда, на врага «Сломанная броня» на 2 раунда.", technique: "giant_strike", values: {} },
  { id: "giant_t2", branch: "giant", archetype: "barbarian", kind: "technique", maxRank: 1, requires: "giant_p4", name: "Грузовой удар",
    desc: "Урон оружия + 2.4×СИЛ. На себя «Слабость» на 1 раунд.", technique: "giant_heavy", values: {} },
  { id: "giant_t3", branch: "giant", archetype: "barbarian", kind: "technique", maxRank: 1, requires: "giant_p6", name: "Каменная стойка",
    desc: "Защита на 2 хода и барьер 2×СИЛ. На себя «Слабость» на 1 раунд.", technique: "giant_stone", values: {} },
  { id: "giant_t4", branch: "giant", archetype: "barbarian", kind: "technique", maxRank: 1, requires: null, requiresAll: ["giant_t1", "giant_t2", "giant_t3"], name: "Гнёт великана",
    desc: "Урон оружия + 2.4×СИЛ; +5% урона за каждый негативный эффект на герое. Как «Удар великана»: «Рана» на себя и «Сломанная броня» на врага на 2 раунда.", technique: "giant_weight", values: {} },
  { id: "giant_p7", branch: "giant", archetype: "barbarian", kind: "passive", maxRank: 1, requires: "giant_t4", name: "Тяжёлая плата",
    desc: "«Кровавый расчёт» накладывает на героя «Рану» на 2 раунда и на врага «Сломанную броню» на 2 раунда.", values: {} },
];

const GIANT_BRANCH: SkillBranchDef = {
  id: "giant",
  archetype: "barbarian",
  name: "Великан",
  desc: "Большой запас ОЗ; сила растёт от негативов на герое. Стоимость — негативы на себе. Три под-ветки сходятся в «Гнёте великана».",
  nodes: GIANT_NODES,
};

/**
 * Природная ярость (варвар): ярость со стихийным уроном (огонь, лёд, кислота) и сопротивлением магии.
 * Стихия выбирается при ударе из трёх. Озлобление берётся из «Берсерка» (P1).
 */
const NATURE_NODES: SkillNodeDef[] = [
  { id: "nature_p1", branch: "nature", archetype: "barbarian", kind: "passive", maxRank: 3, requires: null, name: "Стихийный отклик",
    desc: "Обычная атака с шансом {chance}% наносит дополнительный стихийный удар (половина урона атаки).", values: { chance: [15, 25, 35] } },
  { id: "nature_p2", branch: "nature", archetype: "barbarian", kind: "passive", maxRank: 3, requires: null, name: "Стихийный приём",
    desc: "Стихийные приёмы получают +{pct}% магического урона.", values: { pct: [5, 8, 10] } },
  { id: "nature_p5", branch: "nature", archetype: "barbarian", kind: "passive", maxRank: 3, requires: null, name: "Лесная кожа",
    desc: "Сопротивление магии +{pct}%.", values: { pct: [5, 8, 10] } },
  { id: "nature_p3", branch: "nature", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "nature_p1", name: "Вихрь ярости",
    desc: "Каждый стихийный заряд даёт +{pct}% стихийного урона.", values: { pct: [2, 3, 3] } },
  { id: "nature_n1", branch: "nature", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "nature_p1", name: "Стихийная рана",
    desc: "Стихийный удар накладывает горение (огонь), обморожение (лёд) или яд (кислота) на {rounds} раунда.", values: { rounds: [2, 3, 3] } },
  { id: "nature_p4", branch: "nature", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "nature_p2", name: "Природная сила",
    desc: "Приём, потративший стихийные заряды, наносит +{pct}% урона.", values: { pct: [10, 20, 20] } },
  { id: "nature_n2", branch: "nature", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "nature_p2", name: "Сбивающий удар",
    desc: "Приём с шансом {chance}% снимает один положительный эффект врага (истощение).", values: { chance: [20, 30, 30] } },
  { id: "nature_p6", branch: "nature", archetype: "barbarian", kind: "passive", maxRank: 2, requires: "nature_p5", name: "Щит ярости",
    desc: "Каждый новый стихийный заряд даёт барьер {pct}% макс. ОЗ.", values: { pct: [3, 5, 5] } },
  { id: "nature_t1", branch: "nature", archetype: "barbarian", kind: "technique", maxRank: 1, requires: "nature_p3", name: "Стихийный удар",
    desc: "Урон оружия + 2×СИЛ стихийным уроном. Тратит все стихийные заряды: +3% урона за заряд. Каждый стихийный приём даёт заряд (до 5).", technique: "nature_strike", values: {} },
  { id: "nature_t2", branch: "nature", archetype: "barbarian", kind: "technique", maxRank: 1, requires: "nature_p4", name: "Стихийный взрыв",
    desc: "Урон оружия + 2,2×СИЛ магическим стихийным уроном.", technique: "nature_blast", values: {} },
  { id: "nature_t3", branch: "nature", archetype: "barbarian", kind: "technique", maxRank: 1, requires: "nature_p6", name: "Лесной покров",
    desc: "Барьер 2×СИЛ и +20% сопротивления магии на 2 хода.", technique: "nature_cover", values: {} },
  { id: "nature_t4", branch: "nature", archetype: "barbarian", kind: "technique", maxRank: 1, requires: null, requiresAll: ["nature_t1", "nature_t2", "nature_t3"], name: "Пробуждение",
    desc: "Стихийный удар по врагу двумя разными стихиями подряд.", technique: "nature_awaken", values: {} },
  { id: "nature_p7", branch: "nature", archetype: "barbarian", kind: "passive", maxRank: 1, requires: "nature_t4", name: "Стихийный расчёт",
    desc: "«Кровавый расчёт» наносит стихийный урон.", values: {} },
];

const NATURE_BRANCH: SkillBranchDef = {
  id: "nature",
  archetype: "barbarian",
  name: "Природная ярость",
  desc: "Ярость со стихийным уроном (огонь, лёд, кислота) и сопротивлением магии. Три под-ветки сходятся в «Пробуждении».",
  nodes: NATURE_NODES,
};

/**
 * Стена (бастион): броня копится за раунды боя, тратится на защиту и возвращается шипами.
 * Три под-ветки сходятся в «Неприступной стене» (T4), спец — P7 «Стойка-щит».
 * Ранги: вход ветки — макс. 3, глубже — 2, сходимость и P7 — 1; приёмы — 1, «Снятие груза» — 2.
 */
const WALL_NODES: SkillNodeDef[] = [
  { id: "wall_p1", branch: "wall", archetype: "bulwark", kind: "passive", maxRank: 3, requires: null, name: "Копящаяся броня",
    desc: "Каждый раунд боя +{armor} брони до конца боя. Предела нет.", values: { armor: [1, 2, 3] } },
  { id: "wall_p2", branch: "wall", archetype: "bulwark", kind: "passive", maxRank: 3, requires: null, name: "Шипы стены",
    desc: "Каждый физический удар врага по тебе отзывается врагу уроном: {pct}% твоей брони.", values: { pct: [10, 15, 20] } },
  { id: "wall_p5", branch: "wall", archetype: "bulwark", kind: "passive", maxRank: 3, requires: null, name: "Тяжёлая опора",
    desc: "За каждый тяжёлый предмет на герое +{armor} брони.", values: { armor: [2, 3, 4] } },
  { id: "wall_n1", branch: "wall", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "wall_p1", name: "Регенерация из брони",
    desc: "В начале хода лечит {pct}% брони.", values: { pct: [10, 17, 17] } },
  { id: "wall_p3", branch: "wall", archetype: "bulwark", kind: "technique", maxRank: 2, requires: "wall_p1", name: "Снятие груза",
    desc: "Защита. Тратит {pct}% накопленной брони и снимает до {neg} негативных эффектов.", technique: "wall_shed", values: { pct: [40, 60, 60], neg: [1, 2, 2] } },
  { id: "wall_n2", branch: "wall", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "wall_p2", name: "Сломанный щит",
    desc: "Обычная атака накладывает на врага «Сломанную броню»: −{armor} брони на {rounds} раунд(а).", values: { armor: [2, 3, 3], rounds: [1, 2, 2] } },
  { id: "wall_p4", branch: "wall", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "wall_p2", name: "Наступление стены",
    desc: "Доля брони в уроне «Наступления» +{pct}%.", values: { pct: [15, 25, 25] } },
  { id: "wall_p6", branch: "wall", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "wall_p5", name: "Непоколебимость",
    desc: "Стойкость +{pct}%, пока броня не ниже 20.", values: { pct: [5, 8, 8] } },
  { id: "wall_t1", branch: "wall", archetype: "bulwark", kind: "technique", maxRank: 1, requires: "wall_p3", name: "Стена щитов",
    desc: "Урон оружия и Защита на 2 хода; +4 брони до конца боя.", technique: "bulwark_wall", values: {} },
  { id: "wall_t2", branch: "wall", archetype: "bulwark", kind: "technique", maxRank: 1, requires: "wall_p4", name: "Наступление",
    desc: "Атака; к урону добавляется доля брони (см. «Наступление стены»).", technique: "advance", values: {} },
  { id: "wall_t3", branch: "wall", archetype: "bulwark", kind: "technique", maxRank: 1, requires: "wall_p6", name: "Ответ бастиона",
    desc: "Броня переводится в урон с 50%. Включает Защиту.", technique: "bulwark_answer", values: {} },
  { id: "wall_t4", branch: "wall", archetype: "bulwark", kind: "technique", maxRank: 1, requires: null, requiresAll: ["wall_t1", "wall_t2", "wall_t3"], name: "Неприступная стена",
    desc: "Урон оружия и Защита; барьер, равный броне, пока он не поглотит урон.", technique: "wall_unbreak", values: {} },
  { id: "wall_p7", branch: "wall", archetype: "bulwark", kind: "passive", maxRank: 1, requires: "wall_t4", name: "Стойка-щит",
    desc: "«Стойка-щит» восстанавливает вдвое больше ОЗ от брони и наносит врагу шипы: 20% брони.", values: {} },
];

const WALL_BRANCH: SkillBranchDef = {
  id: "wall",
  archetype: "bulwark",
  name: "Стена",
  desc: "Броня растёт за каждый раунд боя, тратится на защиту и возвращается шипами. Три под-ветки сходятся в «Неприступной стене».",
  nodes: WALL_NODES,
};

/**
 * Священный свет (бастион): наступление и урон светом. «Сияние» бьёт врага светом и лечит героя тем же числом.
 * Раскладка как у «Стены»: три под-ветки сходятся в «Священном суде» (T4), спец — P7 «Стойка света».
 * Ранги: вход ветки — макс. 3, глубже — 2, сходимость и P7 — 1; приёмы — 1.
 */
const LIGHT_NODES: SkillNodeDef[] = [
  { id: "light_p1", branch: "light", archetype: "bulwark", kind: "passive", maxRank: 3, requires: null, name: "Освящённый удар",
    desc: "{pct}% урона обычной атаки наносится светом.", values: { pct: [10, 15, 20] } },
  { id: "light_p2", branch: "light", archetype: "bulwark", kind: "passive", maxRank: 3, requires: null, name: "Свет на приёмах",
    desc: "Световой урон приёмов +{pct}%.", values: { pct: [5, 8, 10] } },
  { id: "light_p5", branch: "light", archetype: "bulwark", kind: "passive", maxRank: 3, requires: null, name: "Сияющая броня",
    desc: "Лечение от «Сияния» на тебе +{pct}%.", values: { pct: [10, 15, 20] } },
  { id: "light_n1", branch: "light", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "light_p1", name: "Ослепляющая вспышка",
    desc: "Световая часть обычной атаки с шансом {chance}% накладывает «Обманку»: ход врага может сорваться.", values: { chance: [15, 25, 25] } },
  { id: "light_p3", branch: "light", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "light_p1", name: "Очищение светом",
    desc: "В начале хода снимает один негативный эффект и лечит {pct}% макс. ОЗ.", values: { pct: [3, 3, 3] } },
  { id: "light_n2", branch: "light", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "light_p2", name: "Свет исцеляет",
    desc: "Световой удар лечит {pct}% макс. ОЗ.", values: { pct: [2, 3, 3] } },
  { id: "light_p4", branch: "light", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "light_p2", name: "Наступление светом",
    desc: "Доля брони в «Наступлении светом» +{pct}%.", values: { pct: [15, 25, 25] } },
  { id: "light_p6", branch: "light", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "light_p5", name: "Сопротивление мраку",
    desc: "Сопротивление магии +{pct}%.", values: { pct: [5, 8, 8] } },
  { id: "light_t1", branch: "light", archetype: "bulwark", kind: "technique", maxRank: 1, requires: "light_p3", name: "Наступление светом",
    desc: "Атака светом: доля брони (50%) тоже идёт светом.", technique: "light_advance", values: {} },
  { id: "light_t2", branch: "light", archetype: "bulwark", kind: "technique", maxRank: 1, requires: "light_p4", name: "Сияние",
    desc: "Урон оружия светом; на врага «Сияние» на 3 раунда: свет каждый раунд, ты лечишься на столько же.", technique: "sunlight_enemy", values: {} },
  { id: "light_t3", branch: "light", archetype: "bulwark", kind: "technique", maxRank: 1, requires: "light_p6", name: "Исцеление светом",
    desc: "Без удара. На тебя «Сияние» на 3 раунда: лечение каждый раунд.", technique: "sunlight_self", values: {} },
  { id: "light_t4", branch: "light", archetype: "bulwark", kind: "technique", maxRank: 1, requires: null, requiresAll: ["light_t1", "light_t2", "light_t3"], name: "Священный суд",
    desc: "Урон оружия светом; «Сияние» на врага и на тебя на 3 раунда.", technique: "sacred_judgment", values: {} },
  { id: "light_p7", branch: "light", archetype: "bulwark", kind: "passive", maxRank: 1, requires: "light_t4", name: "Стойка света",
    desc: "«Стойка-щит» наносит врагу свет на половину брони.", values: {} },
];

const LIGHT_BRANCH: SkillBranchDef = {
  id: "light",
  archetype: "bulwark",
  name: "Священный свет",
  desc: "Наступление и урон светом. «Сияние» бьёт врага и лечит тебя. Три под-ветки сходятся в «Священном суде».",
  nodes: LIGHT_NODES,
};

/**
 * Универсальный боец (бастион): комбо действий, выносливость, расходники от СИЛ.
 * Комбо считает разные типы действий за ход: удар, приём, защита, предмет, особое. Первое действие без бонуса.
 * Раскладка как у «Стены»; «База бойца» — пассивный узел под спец-узлом P7.
 */
const COMBO_NODES: SkillNodeDef[] = [
  { id: "fighter_p1", branch: "fighter", archetype: "bulwark", kind: "passive", maxRank: 3, requires: null, name: "Комбо",
    desc: "За каждый разный тип действия за ход сверх первого: +{pct}% урона.", values: { pct: [5, 8, 10] } },
  { id: "fighter_p2", branch: "fighter", archetype: "bulwark", kind: "passive", maxRank: 3, requires: null, name: "Выносливость",
    desc: "Максимум выносливости +{pct}%.", values: { pct: [10, 15, 20] } },
  { id: "fighter_p5", branch: "fighter", archetype: "bulwark", kind: "passive", maxRank: 3, requires: null, name: "Гибкость",
    desc: "Стойкость +{pct}%.", values: { pct: [3, 5, 7] } },
  { id: "fighter_p3", branch: "fighter", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "fighter_p1", name: "Быстрая смена",
    desc: "Первое новое действие в ходу стоит на {pct}% выносливости меньше.", values: { pct: [25, 40, 40] } },
  { id: "fighter_n1", branch: "fighter", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "fighter_p1", name: "Перестановка",
    desc: "Каждое новое действие в ходу (не первое) восстанавливает {stamina} выносливости.", values: { stamina: [5, 10, 10] } },
  { id: "fighter_p4", branch: "fighter", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "fighter_p2", name: "Разнообразие",
    desc: "При трёх и более разных действиях за ход: +{pct}% урона.", values: { pct: [10, 15, 15] } },
  { id: "fighter_n2", branch: "fighter", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "fighter_p2", name: "Подхват",
    desc: "Приём после другого типа действия стоит на {pct}% выносливости меньше.", values: { pct: [15, 25, 25] } },
  { id: "fighter_p6", branch: "fighter", archetype: "bulwark", kind: "passive", maxRank: 2, requires: "fighter_p5", name: "Ритм",
    desc: "В начале хода восстанавливается {stamina} выносливости.", values: { stamina: [10, 20, 20] } },
  { id: "fighter_t1", branch: "fighter", archetype: "bulwark", kind: "technique", maxRank: 1, requires: "fighter_p3", name: "Связка",
    desc: "Два удара разных видов: каждый удар — отдельный тип действия в комбо.", technique: "combo_link", values: {} },
  { id: "fighter_t2", branch: "fighter", archetype: "bulwark", kind: "technique", maxRank: 1, requires: "fighter_p4", name: "Двойная связка",
    desc: "Два удара и Защита: каждое — отдельный тип действия в комбо.", technique: "combo_double", values: {} },
  { id: "fighter_t3", branch: "fighter", archetype: "bulwark", kind: "technique", maxRank: 1, requires: "fighter_p6", name: "Тройная связка",
    desc: "Три удара разных видов: удар, приём и особое — отдельные типы в комбо.", technique: "combo_triple", values: {} },
  { id: "fighter_t4", branch: "fighter", archetype: "bulwark", kind: "technique", maxRank: 1, requires: null, requiresAll: ["fighter_t1", "fighter_t2", "fighter_t3"], name: "Ураган связок",
    desc: "Четыре удара разных видов: удар, приём, особое и защита — отдельные типы в комбо.", technique: "combo_storm", values: {} },
  { id: "fighter_p7", branch: "fighter", archetype: "bulwark", kind: "passive", maxRank: 1, requires: "fighter_t4", name: "Комбо-спец",
    desc: "«Стойка-щит» снимает по одному негативному эффекту за каждый разный тип действия за ход сверх первого.", values: {} },
  { id: "fighter_base", branch: "fighter", archetype: "bulwark", kind: "passive", maxRank: 1, requires: "fighter_p7", name: "База бойца",
    desc: "Все расходники масштабируются от СИЛ, не от ЛОВ и ИНТ. Выносливость +15%.", values: {} },
];

const COMBO_BRANCH: SkillBranchDef = {
  id: "fighter",
  archetype: "bulwark",
  name: "Универсальный боец",
  desc: "Комбо действий: чем больше разных действий за ход, тем сильнее удар. Больше выносливости, расходники от СИЛ.",
  nodes: COMBO_NODES,
};

/**
 * Ассасин (ЛОВ): три ветки по 13 узлов, раскладка как у «Кровавого пути» и «Бастиона».
 * Мастер ядов — яд и кислота, уклонения отравляют врага, магический вампиризм.
 * Скрытый убийца — криты; ход с комбо и нулевой выносливостью возвращает выносливость в следующем ходу.
 * Лазутчик — расходники сильнее и дольше; атаки с шансом дают метательный кинжал.
 * Ранги: вход ветки — макс. 3, глубже — 2, сходимость и P7 — 1; приёмы — 1.
 */
const TOXIN_NODES: SkillNodeDef[] = [
  { id: "toxin_p1", branch: "toxin", archetype: "assassin", kind: "passive", maxRank: 3, requires: null, name: "Ядовитый клинок",
    desc: "Тики яда на враге +{pct}%.", values: { pct: [10, 15, 20] } },
  { id: "toxin_p2", branch: "toxin", archetype: "assassin", kind: "passive", maxRank: 3, requires: null, name: "Едкая кислота",
    desc: "Урон кислотой +{pct}%: кислотные флаконы и кислотные приёмы.", values: { pct: [10, 15, 20] } },
  { id: "toxin_p5", branch: "toxin", archetype: "assassin", kind: "passive", maxRank: 3, requires: null, name: "Ядовитый уворот",
    desc: "Уклонение накладывает яд на врага на 2 раунда с шансом {chance}%.", values: { chance: [20, 30, 40] } },
  { id: "toxin_n1", branch: "toxin", archetype: "assassin", kind: "passive", maxRank: 2, requires: "toxin_p1", name: "Глубокий яд",
    desc: "Яд держится на +{rounds} раунд(а) дольше; кислотный ожог тоже.", values: { rounds: [1, 2, 2] } },
  { id: "toxin_p3", branch: "toxin", archetype: "assassin", kind: "passive", maxRank: 2, requires: "toxin_p1", name: "Отравленная рана",
    desc: "Обычная атака по отравленному врагу: +{pct}% урона.", values: { pct: [10, 15, 15] } },
  { id: "toxin_n2", branch: "toxin", archetype: "assassin", kind: "passive", maxRank: 2, requires: "toxin_p2", name: "Кислотный ожог",
    desc: "Кислотный удар снижает броню врага на {armor} на 2 раунда.", values: { armor: [1, 2, 2] } },
  { id: "toxin_p4", branch: "toxin", archetype: "assassin", kind: "passive", maxRank: 2, requires: "toxin_p2", name: "Магический вампиризм",
    desc: "Магический урон, включая тики яда, возвращает {pct}% нанесённого в ОЗ.", values: { pct: [5, 10, 10] } },
  { id: "toxin_p6", branch: "toxin", archetype: "assassin", kind: "passive", maxRank: 2, requires: "toxin_p5", name: "Ядовитое уклонение",
    desc: "Яд от уклонения сильнее: тик +{pct}%.", values: { pct: [25, 50, 50] } },
  { id: "toxin_t1", branch: "toxin", archetype: "assassin", kind: "technique", maxRank: 1, requires: "toxin_p3", name: "Ядовитый удар",
    desc: "Удар оружием и яд на врага на 3 раунда.", technique: "toxic_strike", values: {} },
  { id: "toxin_t2", branch: "toxin", archetype: "assassin", kind: "technique", maxRank: 1, requires: "toxin_p4", name: "Кислотный плевок",
    desc: "Магический удар кислотой; часть урона возвращает ОЗ по «Магическому вампиризму».", technique: "acid_spit", values: {} },
  { id: "toxin_t3", branch: "toxin", archetype: "assassin", kind: "technique", maxRank: 1, requires: "toxin_p6", name: "Ядовитый туман",
    desc: "Без удара. Яд на врага на 3 раунда и −10 брони врага до конца боя.", technique: "venom_fog", values: {} },
  { id: "toxin_t4", branch: "toxin", archetype: "assassin", kind: "technique", maxRank: 1, requires: null, requiresAll: ["toxin_t1", "toxin_t2", "toxin_t3"], name: "Смертельный коктейль",
    desc: "Урон кислотой, половина магическая. Яд на врага на 2 раунда.", technique: "deadly_cocktail", values: {} },
  { id: "toxin_p7", branch: "toxin", archetype: "assassin", kind: "passive", maxRank: 1, requires: "toxin_t4", name: "Токсичный клинок",
    desc: "«Смертельный удар» накладывает яд на врага на 3 раунда.", values: {} },
];

const UNSEEN_NODES: SkillNodeDef[] = [
  { id: "unseen_p1", branch: "unseen", archetype: "assassin", kind: "passive", maxRank: 3, requires: null, name: "Острый глаз",
    desc: "Шанс крита +{pct}%.", values: { pct: [4, 6, 8] } },
  { id: "unseen_p2", branch: "unseen", archetype: "assassin", kind: "passive", maxRank: 3, requires: null, name: "Меткий удар",
    desc: "Урон критического удара +{pct}%.", values: { pct: [15, 25, 35] } },
  { id: "unseen_p5", branch: "unseen", archetype: "assassin", kind: "passive", maxRank: 3, requires: null, name: "Второе дыхание тьмы",
    desc: "Если ход закончен с выносливостью 0 и в ходу было комбо из двух и более разных действий, в следующем ходу восстанавливается {pct}% макс. выносливости.", values: { pct: [30, 40, 50] } },
  { id: "unseen_n1", branch: "unseen", archetype: "assassin", kind: "passive", maxRank: 2, requires: "unseen_p1", name: "Слабое место",
    desc: "Крит накладывает на врага «Слабое место»: весь урон по нему +{pct}% на 2 раунда.", values: { pct: [5, 10, 10] } },
  { id: "unseen_p3", branch: "unseen", archetype: "assassin", kind: "passive", maxRank: 2, requires: "unseen_p1", name: "Шквал критов",
    desc: "После крита шанс крита следующего удара +{pct}%.", values: { pct: [10, 20, 20] } },
  { id: "unseen_n2", branch: "unseen", archetype: "assassin", kind: "passive", maxRank: 2, requires: "unseen_p2", name: "Добивание",
    desc: "При ОЗ врага ниже 30% шанс крита +{pct}%.", values: { pct: [10, 20, 20] } },
  { id: "unseen_p4", branch: "unseen", archetype: "assassin", kind: "passive", maxRank: 2, requires: "unseen_p2", name: "Холодная сталь",
    desc: "Крит возвращает {stamina} выносливости.", values: { stamina: [5, 10, 10] } },
  { id: "unseen_p6", branch: "unseen", archetype: "assassin", kind: "passive", maxRank: 2, requires: "unseen_p5", name: "Затаённая сила",
    desc: "Первый крит после «Второго дыхания тьмы» сильнее на {pct}%.", values: { pct: [20, 40, 40] } },
  { id: "unseen_t1", branch: "unseen", archetype: "assassin", kind: "technique", maxRank: 1, requires: "unseen_p3", name: "Удар из тени",
    desc: "Гарантированный крит; урон оружия + ЛОВ.", technique: "shadow_strike", values: {} },
  { id: "unseen_t2", branch: "unseen", archetype: "assassin", kind: "technique", maxRank: 1, requires: "unseen_p4", name: "Прицельный удар",
    desc: "Урон оружия + 2×ЛОВ; крит по обычному шансу.", technique: "precise_strike", values: {} },
  { id: "unseen_t3", branch: "unseen", archetype: "assassin", kind: "technique", maxRank: 1, requires: "unseen_p6", name: "Затаённый выпад",
    desc: "Урон оружия + 2×ЛОВ; при комбо из трёх разных действий урон удваивается.", technique: "veiled_lunge", values: {} },
  { id: "unseen_t4", branch: "unseen", archetype: "assassin", kind: "technique", maxRank: 1, requires: null, requiresAll: ["unseen_t1", "unseen_t2", "unseen_t3"], name: "Казнь во тьме",
    desc: "Гарантированный крит; при ОЗ врага ниже 50% второй удар тоже гарантированный крит.", technique: "execution_dark", values: {} },
  { id: "unseen_p7", branch: "unseen", archetype: "assassin", kind: "passive", maxRank: 1, requires: "unseen_t4", name: "Охота во тьме",
    desc: "«Смертельный удар» восстанавливает 20% макс. выносливости.", values: {} },
];

const SCOUT_NODES: SkillNodeDef[] = [
  { id: "scout_p1", branch: "scout", archetype: "assassin", kind: "passive", maxRank: 3, requires: null, name: "Снаряжение",
    desc: "Урон расходников +{pct}%: броски, яды, взрывы, кислота.", values: { pct: [10, 15, 20] } },
  { id: "scout_p2", branch: "scout", archetype: "assassin", kind: "passive", maxRank: 3, requires: null, name: "Долгий эффект",
    desc: "Эффекты расходников держатся на +{rounds} раунд(а) дольше.", values: { rounds: [1, 2, 3] } },
  { id: "scout_p5", branch: "scout", archetype: "assassin", kind: "passive", maxRank: 3, requires: null, name: "Бросок с плеча",
    desc: "Атака с шансом {chance}% создаёт в бою метательный кинжал.", values: { chance: [10, 20, 30] } },
  { id: "scout_n1", branch: "scout", archetype: "assassin", kind: "passive", maxRank: 2, requires: "scout_p1", name: "Крепкий клинок",
    desc: "Урон метательного кинжала +{pct}%.", values: { pct: [10, 20, 20] } },
  { id: "scout_p3", branch: "scout", archetype: "assassin", kind: "passive", maxRank: 2, requires: "scout_p1", name: "Быстрая рука",
    desc: "Расходник из рюкзака тратит на {pct}% выносливости меньше.", values: { pct: [10, 20, 20] } },
  { id: "scout_n2", branch: "scout", archetype: "assassin", kind: "passive", maxRank: 2, requires: "scout_p2", name: "Усиленный яд",
    desc: "Тики яда и горения от расходников +{pct}%.", values: { pct: [5, 10, 10] } },
  { id: "scout_p4", branch: "scout", archetype: "assassin", kind: "passive", maxRank: 2, requires: "scout_p2", name: "Запасливость",
    desc: "В начале боя появляется метательных кинжалов: {count}.", values: { count: [1, 2, 2] } },
  { id: "scout_p6", branch: "scout", archetype: "assassin", kind: "passive", maxRank: 2, requires: "scout_p5", name: "Мастер бросков",
    desc: "Метательные расходники +{pct}% урона.", values: { pct: [15, 25, 25] } },
  { id: "scout_t1", branch: "scout", archetype: "assassin", kind: "technique", maxRank: 1, requires: "scout_p3", name: "Отравленный кинжал",
    desc: "Бросает метательный кинжал: урон и яд на врага на 2 раунда.", technique: "poison_knife", values: {} },
  { id: "scout_t2", branch: "scout", archetype: "assassin", kind: "technique", maxRank: 1, requires: "scout_p4", name: "Залп кинжалов",
    desc: "Три броска метательными кинжалами подряд; каждый тратит кинжал.", technique: "dagger_volley", values: {} },
  { id: "scout_t3", branch: "scout", archetype: "assassin", kind: "technique", maxRank: 1, requires: "scout_p6", name: "Точный бросок",
    desc: "Бросок метательного кинжала с двойным уроном.", technique: "precise_throw", values: {} },
  { id: "scout_t4", branch: "scout", archetype: "assassin", kind: "technique", maxRank: 1, requires: null, requiresAll: ["scout_t1", "scout_t2", "scout_t3"], name: "Град клинков",
    desc: "Создаёт два метательных кинжала и бросает оба.", technique: "blade_storm", values: {} },
  { id: "scout_p7", branch: "scout", archetype: "assassin", kind: "passive", maxRank: 1, requires: "scout_t4", name: "Тайник ассасина",
    desc: "«Смертельный удар» создаёт метательный кинжал; расходники в этом ходу +25% урона.", values: {} },
];

const TOXIN_BRANCH: SkillBranchDef = {
  id: "toxin",
  archetype: "assassin",
  name: "Мастер ядов",
  desc: "Яд и кислота сильнее, уклонения отравляют врага, магический вампиризм. Три под-ветки сходятся в «Смертельном коктейле».",
  nodes: TOXIN_NODES,
};

const UNSEEN_BRANCH: SkillBranchDef = {
  id: "unseen",
  archetype: "assassin",
  name: "Скрытый убийца",
  desc: "Криты: шанс, урон и цепочки. Ход с комбо и нулевой выносливостью возвращает выносливость в следующем ходу. Три под-ветки сходятся в «Казни во тьме».",
  nodes: UNSEEN_NODES,
};

const SCOUT_BRANCH: SkillBranchDef = {
  id: "scout",
  archetype: "assassin",
  name: "Лазутчик",
  desc: "Расходники сильнее и дольше; атаки с шансом создают метательный кинжал. Три под-ветки сходятся в «Граде клинков».",
  nodes: SCOUT_NODES,
};


/**
 * Дуэлянт (ЛОВ): три ветки по 13 узлов, раскладка как у «Кровавого пути» и «Ассасина».
 * Охотник — двуручное оружие, контратака и ловушки на действия врага.
 * Артист — комбо действий и контрудары со случайным эффектом.
 * Мастер боя — сильные контрудары, перехват хода, криты и раскол.
 * Ранги: вход ветки — макс. 3, глубже — 2, сходимость и P7 — 1; приёмы — 1.
 */
const HUNTER_NODES: SkillNodeDef[] = [
  { id: "hunter_p1", branch: "hunter", archetype: "duelist", kind: "passive", maxRank: 3, requires: null, name: "Капкан",
    desc: "Контратака ставит ловушку. Срабатывание: следующий удар героя +{pct}% урона.", values: { pct: [10, 15, 20] } },
  { id: "hunter_p2", branch: "hunter", archetype: "duelist", kind: "passive", maxRank: 3, requires: null, name: "Двуручный замах",
    desc: "Урон двуручным оружием +{pct}%.", values: { pct: [10, 15, 20] } },
  { id: "hunter_p5", branch: "hunter", archetype: "duelist", kind: "passive", maxRank: 3, requires: null, name: "Засада",
    desc: "Срабатывание ловушки накладывает раскол брони врага −{armor} на 2 раунда.", values: { armor: [2, 3, 4] } },
  { id: "hunter_n1", branch: "hunter", archetype: "duelist", kind: "passive", maxRank: 2, requires: "hunter_p1", name: "Зазубрины",
    desc: "Срабатывание ловушки наносит врагу {pct}% макс. ОЗ.", values: { pct: [5, 10, 10] } },
  { id: "hunter_p3", branch: "hunter", archetype: "duelist", kind: "passive", maxRank: 2, requires: "hunter_p1", name: "Чуткость",
    desc: "Обычная атака с шансом {chance}% тоже ставит ловушку.", values: { chance: [15, 25, 25] } },
  { id: "hunter_n2", branch: "hunter", archetype: "duelist", kind: "passive", maxRank: 2, requires: "hunter_p2", name: "Размах",
    desc: "Приёмы двуручным оружием +{pct}% урона.", values: { pct: [10, 15, 15] } },
  { id: "hunter_p4", branch: "hunter", archetype: "duelist", kind: "passive", maxRank: 2, requires: "hunter_p2", name: "Упор",
    desc: "Атака двуручным оружием даёт +{armor} брони до начала следующего хода героя.", values: { armor: [2, 4, 4] } },
  { id: "hunter_p6", branch: "hunter", archetype: "duelist", kind: "passive", maxRank: 2, requires: "hunter_p5", name: "Ловчий",
    desc: "Срабатывание ловушки даёт {stacks} стак(а) комбо.", values: { stacks: [1, 2, 2] } },
  { id: "hunter_t1", branch: "hunter", archetype: "duelist", kind: "technique", maxRank: 1, requires: "hunter_p3", name: "Растяжка",
    desc: "Урон оружия + 1,0×ЛОВ; ставит ловушку на врага.", technique: "hunt_snare", values: {} },
  { id: "hunter_t2", branch: "hunter", archetype: "duelist", kind: "technique", maxRank: 1, requires: "hunter_p4", name: "Двуручный разрез",
    desc: "Урон оружия + 1,8×ЛОВ; если на враге ловушка — урон ×1,5.", technique: "hunt_cut", values: {} },
  { id: "hunter_t3", branch: "hunter", archetype: "duelist", kind: "technique", maxRank: 1, requires: "hunter_p6", name: "Удар в западню",
    desc: "Урон оружия + 1,6×ЛОВ; если на враге ловушка, она срабатывает в ударе, урон ×1,5.", technique: "trap_strike", values: {} },
  { id: "hunter_t4", branch: "hunter", archetype: "duelist", kind: "technique", maxRank: 1, requires: null, requiresAll: ["hunter_t1", "hunter_t2", "hunter_t3"], name: "Охотничий капкан",
    desc: "Урон оружия + 2,0×ЛОВ; ставит ловушку и сразу срабатывает; при ОЗ врага ниже 50% — дважды.", technique: "hunt_trap", values: {} },
  { id: "hunter_p7", branch: "hunter", archetype: "duelist", kind: "passive", maxRank: 1, requires: "hunter_t4", name: "Ответный залп — ловушка",
    desc: "«Ответный залп» ставит ловушку на врага.", values: {} },
];

const ARTIST_NODES: SkillNodeDef[] = [
  { id: "artist_p1", branch: "artist", archetype: "duelist", kind: "passive", maxRank: 3, requires: null, name: "Ритм",
    desc: "Контратака +{pct}% урона за каждый стак комбо.", values: { pct: [3, 5, 7] } },
  { id: "artist_p2", branch: "artist", archetype: "duelist", kind: "passive", maxRank: 3, requires: null, name: "Афиша",
    desc: "Контратака +{pct}% урона за каждый разный тип действия в этом ходу.", values: { pct: [5, 10, 15] } },
  { id: "artist_p5", branch: "artist", archetype: "duelist", kind: "passive", maxRank: 3, requires: null, name: "Случайный трюк",
    desc: "Контрудар накладывает случайный эффект с шансом {chance}%: кровотечение, яд, обморожение, горение или проклятье.", values: { chance: [20, 30, 40] } },
  { id: "artist_n1", branch: "artist", archetype: "duelist", kind: "passive", maxRank: 2, requires: "artist_p1", name: "Лёгкая рука",
    desc: "Каждый стак комбо восстанавливает {stam} выносливости в начале хода.", values: { stam: [2, 4, 4] } },
  { id: "artist_p3", branch: "artist", archetype: "duelist", kind: "passive", maxRank: 2, requires: "artist_p1", name: "Перекрёсток",
    desc: "Контрудар, давший стак комбо, с шансом {chance}% даёт ещё один стак.", values: { chance: [15, 25, 25] } },
  { id: "artist_n2", branch: "artist", archetype: "duelist", kind: "passive", maxRank: 2, requires: "artist_p2", name: "Программа",
    desc: "Первая контратака в ходу +{pct}% урона.", values: { pct: [10, 15, 15] } },
  { id: "artist_p4", branch: "artist", archetype: "duelist", kind: "passive", maxRank: 2, requires: "artist_p2", name: "Смена ролей",
    desc: "Новое действие в комбо (не первое) восстанавливает {stam} выносливости.", values: { stam: [5, 10, 10] } },
  { id: "artist_p6", branch: "artist", archetype: "duelist", kind: "passive", maxRank: 2, requires: "artist_p5", name: "Бис",
    desc: "Случайный эффект от контрудара держится на +{rounds} раунд(а) дольше.", values: { rounds: [1, 2, 2] } },
  { id: "artist_t1", branch: "artist", archetype: "duelist", kind: "technique", maxRank: 1, requires: "artist_p3", name: "Перекрёстный удар",
    desc: "Урон оружия + 1,4×ЛОВ дважды; второй удар — контрудар.", technique: "cross_strike", values: {} },
  { id: "artist_t2", branch: "artist", archetype: "duelist", kind: "technique", maxRank: 1, requires: "artist_p4", name: "Танец клинков",
    desc: "Три удара подряд: урон оружия + 1,2×ЛОВ каждый. В комбо даёт три разных типа: приём, удар и особое.", technique: "blade_dance", values: {} },
  { id: "artist_t3", branch: "artist", archetype: "duelist", kind: "technique", maxRank: 1, requires: "artist_p6", name: "Финальный номер",
    desc: "Контрудар: урон оружия + 1,8×ЛОВ, +50% урона; случайный эффект гарантирован.", technique: "final_act", values: {} },
  { id: "artist_t4", branch: "artist", archetype: "duelist", kind: "technique", maxRank: 1, requires: null, requiresAll: ["artist_t1", "artist_t2", "artist_t3"], name: "Коронный выход",
    desc: "Три удара подряд: урон оружия + 1,6×ЛОВ; каждый даёт стак комбо и случайный эффект.", technique: "grand_finale", values: {} },
  { id: "artist_p7", branch: "artist", archetype: "duelist", kind: "passive", maxRank: 1, requires: "artist_t4", name: "Ответный залп — номер",
    desc: "«Ответный залп» накладывает случайный эффект на врага; при комбо из трёх разных типов действий залп повторяется.", values: {} },
];

const DUEL_MASTER_NODES: SkillNodeDef[] = [
  { id: "duel_master_p1", branch: "duel_master", archetype: "duelist", kind: "passive", maxRank: 3, requires: null, name: "Сильный ответ",
    desc: "Контрудар +{pct}% урона.", values: { pct: [10, 15, 20] } },
  { id: "duel_master_p2", branch: "duel_master", archetype: "duelist", kind: "passive", maxRank: 3, requires: null, name: "Точный расчёт",
    desc: "Шанс крита +{pct}%.", values: { pct: [4, 6, 8] } },
  { id: "duel_master_p5", branch: "duel_master", archetype: "duelist", kind: "passive", maxRank: 3, requires: null, name: "Перехват",
    desc: "После удачного контрудара с шансом {chance}% герой получает внеочередной ход (не чаще одного раза за раунд).", values: { chance: [10, 20, 30] } },
  { id: "duel_master_n1", branch: "duel_master", archetype: "duelist", kind: "passive", maxRank: 2, requires: "duel_master_p1", name: "Ответный крит",
    desc: "Крит контрудара +{pct}% урона.", values: { pct: [10, 20, 20] } },
  { id: "duel_master_p3", branch: "duel_master", archetype: "duelist", kind: "passive", maxRank: 2, requires: "duel_master_p1", name: "Раскол-шаг",
    desc: "Контрудар накладывает раскол брони −{armor} на 2 раунда.", values: { armor: [1, 2, 2] } },
  { id: "duel_master_n2", branch: "duel_master", archetype: "duelist", kind: "passive", maxRank: 2, requires: "duel_master_p2", name: "Меткий расчёт",
    desc: "Крит +{pct}% урона.", values: { pct: [10, 15, 15] } },
  { id: "duel_master_p4", branch: "duel_master", archetype: "duelist", kind: "passive", maxRank: 2, requires: "duel_master_p2", name: "Холодный расчёт",
    desc: "Крит возвращает {stam} выносливости.", values: { stam: [5, 10, 10] } },
  { id: "duel_master_p6", branch: "duel_master", archetype: "duelist", kind: "passive", maxRank: 2, requires: "duel_master_p5", name: "Эффект раскола",
    desc: "Раскол брони снимает ещё {armor} брони.", values: { armor: [1, 2, 2] } },
  { id: "duel_master_t1", branch: "duel_master", archetype: "duelist", kind: "technique", maxRank: 1, requires: "duel_master_p3", name: "Ответный выпад",
    desc: "Урон оружия + 1,5×ЛОВ; если враг атаковал в прошлом раунде — контрудар.", technique: "counter_lunge", values: {} },
  { id: "duel_master_t2", branch: "duel_master", archetype: "duelist", kind: "technique", maxRank: 1, requires: "duel_master_p4", name: "Точный выпад",
    desc: "Урон оружия + 1,6×ЛОВ; шанс крита этого удара +20%.", technique: "precise_lunge", values: {} },
  { id: "duel_master_t3", branch: "duel_master", archetype: "duelist", kind: "technique", maxRank: 1, requires: "duel_master_p6", name: "Раскол",
    desc: "Урон оружия + 1,5×ЛОВ; раскол брони −3 на 2 раунда.", technique: "split_blow", values: {} },
  { id: "duel_master_t4", branch: "duel_master", archetype: "duelist", kind: "technique", maxRank: 1, requires: null, requiresAll: ["duel_master_t1", "duel_master_t2", "duel_master_t3"], name: "Удар мастера",
    desc: "Урон оружия + 2,0×ЛОВ; контрудар с гарантированным критом и раскол брони −3 на 2 раунда.", technique: "master_strike", values: {} },
  { id: "duel_master_p7", branch: "duel_master", archetype: "duelist", kind: "passive", maxRank: 1, requires: "duel_master_t4", name: "Ответный залп — перехват",
    desc: "«Ответный залп» после удара даёт внеочередной ход (не чаще одного раза за раунд).", values: {} },
];

const HUNTER_BRANCH: SkillBranchDef = {
  id: "hunter",
  archetype: "duelist",
  name: "Охотник",
  desc: "Двуручное оружие, контратака и ловушки на действия врага. Три под-ветки сходятся в «Охотничьем капкане».",
  nodes: HUNTER_NODES,
};

const ARTIST_BRANCH: SkillBranchDef = {
  id: "artist",
  archetype: "duelist",
  name: "Артист",
  desc: "Комбо действий и контрудары со случайным эффектом. Три под-ветки сходятся в «Коронном выходе».",
  nodes: ARTIST_NODES,
};

const DUEL_MASTER_BRANCH: SkillBranchDef = {
  id: "duel_master",
  archetype: "duelist",
  name: "Мастер боя",
  desc: "Сильные контрудары, перехват хода, криты и раскол. Три под-ветки сходятся в «Ударе мастера».",
  nodes: DUEL_MASTER_NODES,
};

// ── Архимаг (ИНТ): три ветки по 13 узлов; P1, P2, P5 — входы; T4 — сходимость; P7 — спец ──
const ELEMENT_NODES: SkillNodeDef[] = [
  { id: "element_p1", branch: "element", archetype: "archmage", kind: "passive", maxRank: 3, requires: null, name: "Пламя",
    desc: "Приёмы магией поджигают врага с шансом {chance}% на 2 раунда.", values: { chance: [10, 15, 20] } },
  { id: "element_p2", branch: "element", archetype: "archmage", kind: "passive", maxRank: 3, requires: null, name: "Мороз",
    desc: "Приёмы магией морозят врага с шансом {chance}% на 2 раунда.", values: { chance: [10, 15, 20] } },
  { id: "element_p5", branch: "element", archetype: "archmage", kind: "passive", maxRank: 3, requires: null, name: "Угасающий щит",
    desc: "Когда защита заканчивается, враг горит {rounds} раунда(ов).", values: { rounds: [2, 3, 4] } },
  { id: "element_n1", branch: "element", archetype: "archmage", kind: "passive", maxRank: 2, requires: "element_p1", name: "Жаркий след",
    desc: "Горение наносит врагу +{pct}% урона за тик.", values: { pct: [10, 20, 20] } },
  { id: "element_p3", branch: "element", archetype: "archmage", kind: "passive", maxRank: 2, requires: "element_p1", name: "Пылающий удар",
    desc: "Приёмы по горящему врагу +{pct}% урона.", values: { pct: [5, 10, 10] } },
  { id: "element_n2", branch: "element", archetype: "archmage", kind: "passive", maxRank: 2, requires: "element_p2", name: "Ледяная корка",
    desc: "Повторное обморожение продлевает его на +{rounds} раунда(ов).", values: { rounds: [1, 2, 2] } },
  { id: "element_p4", branch: "element", archetype: "archmage", kind: "passive", maxRank: 2, requires: "element_p2", name: "Стылый удар",
    desc: "Приёмы по замороженному врагу +{pct}% урона.", values: { pct: [5, 10, 10] } },
  { id: "element_p6", branch: "element", archetype: "archmage", kind: "passive", maxRank: 2, requires: "element_p5", name: "Жар угасания",
    desc: "Горение от «Угасающего щита» +{rounds} раунда(ов).", values: { rounds: [1, 2, 2] } },
  { id: "element_t1", branch: "element", archetype: "archmage", kind: "technique", maxRank: 1, requires: "element_p3", name: "Слово защиты",
    desc: "Полная защита на 2 хода. Барьер сохраняется и поглощает магический урон первым, пока защита действует.", technique: "warding_word", values: {} },
  { id: "element_t2", branch: "element", archetype: "archmage", kind: "technique", maxRank: 1, requires: "element_p4", name: "Ледяной шип",
    desc: "Урон оружия + 2,2×ИНТ; обморожение на 3 раунда.", technique: "ice_spike", values: {} },
  { id: "element_t3", branch: "element", archetype: "archmage", kind: "technique", maxRank: 1, requires: "element_p6", name: "Огненная стена",
    desc: "Урон оружия + 1,8×ИНТ; горение на 3 раунда; полная защита на 1 ход.", technique: "fire_wall", values: {} },
  { id: "element_t4", branch: "element", archetype: "archmage", kind: "technique", maxRank: 1, requires: null, requiresAll: ["element_t1", "element_t2", "element_t3"], name: "Стихийный вихрь",
    desc: "Урон оружия + 2,6×ИНТ; горение и обморожение на 3 раунда; если враг горит и заморожен одновременно, урон ×1,3.", technique: "elemental_vortex", values: {} },
  { id: "element_p7", branch: "element", archetype: "archmage", kind: "passive", maxRank: 1, requires: "element_t4", name: "Слово созидания — стихия",
    desc: "«Слово созидания» накладывает горение и обморожение на 3 раунда вместо одного эффекта.", values: {} },
];

const SCHOLAR_NODES: SkillNodeDef[] = [
  { id: "scholar_p1", branch: "scholar", archetype: "archmage", kind: "passive", maxRank: 3, requires: null, name: "Перо",
    desc: "Каждый созданный в бою свиток даёт +{pct}% магического урона до конца боя (максимум +{max}%).", values: { pct: [1, 2, 3], max: [15, 20, 25] } },
  { id: "scholar_p2", branch: "scholar", archetype: "archmage", kind: "passive", maxRank: 3, requires: null, name: "Барьерный слой",
    desc: "Каждый созданный свиток даёт +{barrier} магического барьера.", values: { barrier: [10, 20, 30] } },
  { id: "scholar_p5", branch: "scholar", archetype: "archmage", kind: "passive", maxRank: 3, requires: null, name: "Лишний свиток",
    desc: "Каждый {every}-й созданный в бою свиток создаётся дважды.", values: { every: [4, 3, 2] } },
  { id: "scholar_n1", branch: "scholar", archetype: "archmage", kind: "passive", maxRank: 2, requires: "scholar_p1", name: "Тонкое перо",
    desc: "Потолок «Пера» +{cap}%.", values: { cap: [5, 10, 10] } },
  { id: "scholar_p3", branch: "scholar", archetype: "archmage", kind: "passive", maxRank: 2, requires: "scholar_p1", name: "Вторая строка",
    desc: "Создание свитка с шансом {chance}% создаёт ещё один.", values: { chance: [20, 35, 35] } },
  { id: "scholar_n2", branch: "scholar", archetype: "archmage", kind: "passive", maxRank: 2, requires: "scholar_p2", name: "Щитовой отзвук",
    desc: "Барьер от свитка удваивается с шансом {chance}%.", values: { chance: [15, 25, 25] } },
  { id: "scholar_p4", branch: "scholar", archetype: "archmage", kind: "passive", maxRank: 2, requires: "scholar_p2", name: "Закладка",
    desc: "В начале хода барьер +{barrier}, если он уже есть.", values: { barrier: [5, 10, 10] } },
  { id: "scholar_p6", branch: "scholar", archetype: "archmage", kind: "passive", maxRank: 2, requires: "scholar_p5", name: "Вихрь",
    desc: "«Буря свитков» применяет свитки дважды с шансом {chance}%.", values: { chance: [15, 25, 25] } },
  { id: "scholar_t1", branch: "scholar", archetype: "archmage", kind: "technique", maxRank: 1, requires: "scholar_p3", name: "Слово творения",
    desc: "Урон оружия + 2,4×ИНТ; создаёт свиток и сразу применяет его. Созданный свиток получает бонус «Пера».", technique: "word_creation", values: {} },
  { id: "scholar_t2", branch: "scholar", archetype: "archmage", kind: "technique", maxRank: 1, requires: "scholar_p4", name: "Пламенная строка",
    desc: "Урон оружия + 2,2×ИНТ; создаёт свиток; если на враге горит, создаёт второй.", technique: "flame_line", values: {} },
  { id: "scholar_t3", branch: "scholar", archetype: "archmage", kind: "technique", maxRank: 1, requires: "scholar_p6", name: "Буря свитков",
    desc: "Урон оружия + 2,8×ИНТ; создаёт 2 свитка и применяет один; если «Лишний свиток» сработал в ходу, создаётся третий.", technique: "scroll_tempest", values: {} },
  { id: "scholar_t4", branch: "scholar", archetype: "archmage", kind: "technique", maxRank: 1, requires: null, requiresAll: ["scholar_t1", "scholar_t2", "scholar_t3"], name: "Большой свод",
    desc: "Урон оружия + 2,6×ИНТ; создаёт 2 свитка и применяет оба.", technique: "grand_scroll", values: {} },
  { id: "scholar_p7", branch: "scholar", archetype: "archmage", kind: "passive", maxRank: 1, requires: "scholar_t4", name: "Слово созидания — свод",
    desc: "«Слово созидания» создаёт 2 свитка и применяет оба.", values: {} },
];

const FORBIDDEN_NODES: SkillNodeDef[] = [
  { id: "forbidden_p1", branch: "forbidden", archetype: "archmage", kind: "passive", maxRank: 3, requires: null, name: "Цена знания",
    desc: "Приёмы магией стоят {pct}% макс. ОЗ героя; урон приёмов магией +{dmg}%.", values: { pct: [2, 3, 4], dmg: [5, 8, 12] } },
  { id: "forbidden_p2", branch: "forbidden", archetype: "archmage", kind: "passive", maxRank: 3, requires: null, name: "Чужая порча",
    desc: "Приёмы магией накладывают на врага проклятие с шансом {chance}% на 2 раунда.", values: { chance: [10, 15, 20] } },
  { id: "forbidden_p5", branch: "forbidden", archetype: "archmage", kind: "passive", maxRank: 3, requires: null, name: "Запретный обет",
    desc: "Герой получает кровотечение на 1 раунд при каждом приёме магией; урон приёмов магией +{dmg}%.", values: { dmg: [8, 12, 16] } },
  { id: "forbidden_n1", branch: "forbidden", archetype: "archmage", kind: "passive", maxRank: 2, requires: "forbidden_p1", name: "Тонкая плата",
    desc: "Плата приёмов −{pct}% макс. ОЗ.", values: { pct: [1, 2, 2] } },
  { id: "forbidden_p3", branch: "forbidden", archetype: "archmage", kind: "passive", maxRank: 2, requires: "forbidden_p1", name: "Отметина",
    desc: "Каждый приём магией кладёт на врага проклятие на {rounds} раунда(ов).", values: { rounds: [1, 2, 2] } },
  { id: "forbidden_n2", branch: "forbidden", archetype: "archmage", kind: "passive", maxRank: 2, requires: "forbidden_p2", name: "Тёмная слабость",
    desc: "Проклятый враг получает +{pct}% урона приёмов.", values: { pct: [5, 10, 10] } },
  { id: "forbidden_p4", branch: "forbidden", archetype: "archmage", kind: "passive", maxRank: 2, requires: "forbidden_p2", name: "Холод врага",
    desc: "Шанс обморожения врага от приёмов магией: {chance}% на 2 раунда.", values: { chance: [10, 20, 20] } },
  { id: "forbidden_p6", branch: "forbidden", archetype: "archmage", kind: "passive", maxRank: 2, requires: "forbidden_p5", name: "Сила отчаяния",
    desc: "Пока ОЗ героя ниже 50%, урон приёмов +{pct}%.", values: { pct: [5, 10, 10] } },
  { id: "forbidden_t1", branch: "forbidden", archetype: "archmage", kind: "technique", maxRank: 1, requires: "forbidden_p3", name: "Чёрная метка",
    desc: "Урон оружия + 2,2×ИНТ; проклятие на врага на 2 раунда; кровотечение на герое на 1 раунд.", technique: "black_mark", values: {} },
  { id: "forbidden_t2", branch: "forbidden", archetype: "archmage", kind: "technique", maxRank: 1, requires: "forbidden_p4", name: "Ледяная жертва",
    desc: "Урон оружия + 2,4×ИНТ; обморожение на герое и враге на 2 раунда.", technique: "frost_sacrifice", values: {} },
  { id: "forbidden_t3", branch: "forbidden", archetype: "archmage", kind: "technique", maxRank: 1, requires: "forbidden_p6", name: "Кровавая печать",
    desc: "Урон оружия + 2,0×ИНТ; герой теряет 10% макс. ОЗ; враг получает кровотечение на 3 раунда.", technique: "blood_seal", values: {} },
  { id: "forbidden_t4", branch: "forbidden", archetype: "archmage", kind: "technique", maxRank: 1, requires: null, requiresAll: ["forbidden_t1", "forbidden_t2", "forbidden_t3"], name: "Запретное слово",
    desc: "Урон оружия + 3,0×ИНТ; на героя — яд на 2 раунда; на врага — проклятие, обморожение и кровотечение на 2 раунда.", technique: "forbidden_word", values: {} },
  { id: "forbidden_p7", branch: "forbidden", archetype: "archmage", kind: "passive", maxRank: 1, requires: "forbidden_t4", name: "Слово созидания — запрет",
    desc: "«Слово созидания» накладывает на врага проклятие и обморожение на 3 раунда, на героя — кровотечение на 2 раунда.", values: {} },
];

const ELEMENT_BRANCH: SkillBranchDef = {
  id: "element",
  archetype: "archmage",
  name: "Стихийный",
  desc: "Горение и лёд: приёмы магией поджигают и морозят врага. Три под-ветки сходятся в «Стихийном вихре».",
  nodes: ELEMENT_NODES,
};

const SCHOLAR_BRANCH: SkillBranchDef = {
  id: "scholar",
  archetype: "archmage",
  name: "Ученый",
  desc: "Свитки: созданные в бою свитки усиливают магию и барьер. Три под-ветки сходятся в «Большом своде».",
  nodes: SCHOLAR_NODES,
};

const FORBIDDEN_BRANCH: SkillBranchDef = {
  id: "forbidden",
  archetype: "archmage",
  name: "Запретный",
  desc: "Урон себе и негативы на себе и враге. Три под-ветки сходятся в «Запретном слове».",
  nodes: FORBIDDEN_NODES,
};

/**
 * Тёмный отпечаток (колдун): проклятие и холод; урон по проклятому врагу. Три под-ветки сходятся в «Печати бездны».
 * Ранги: вход ветки — макс. 3, глубже — 2, сходимость и P7 — 1; приёмы — 1.
 */
const BRAND_NODES: SkillNodeDef[] = [
  { id: "brand_p1", branch: "brand", archetype: "warlock", kind: "passive", maxRank: 3, requires: null, name: "Тёмный отпечаток",
    desc: "Каждый удар по проклятому врагу +{pct}% урона приёмов.", values: { pct: [2, 3, 4] } },
  { id: "brand_p2", branch: "brand", archetype: "warlock", kind: "passive", maxRank: 3, requires: null, name: "Холодная печать",
    desc: "Приёмы магией морозят врага с шансом {chance}% на 2 раунда.", values: { chance: [10, 15, 20] } },
  { id: "brand_p5", branch: "brand", archetype: "warlock", kind: "passive", maxRank: 3, requires: null, name: "Тёмная связь",
    desc: "Каждый удар по проклятому врагу восстанавливает {pct}% макс. ОЗ.", values: { pct: [1, 2, 3] } },
  { id: "brand_n1", branch: "brand", archetype: "warlock", kind: "passive", maxRank: 2, requires: "brand_p1", name: "Глубокая печать",
    desc: "Проклятие от приёмов магией держится на +{rounds} раунд(а).", values: { rounds: [1, 2, 2] } },
  { id: "brand_p3", branch: "brand", archetype: "warlock", kind: "passive", maxRank: 2, requires: "brand_p1", name: "Сцепка",
    desc: "Удар по проклятому врагу с шансом {chance}% сокращает откат одного приёма на 1 раунд.", values: { chance: [15, 25, 25] } },
  { id: "brand_n2", branch: "brand", archetype: "warlock", kind: "passive", maxRank: 2, requires: "brand_p2", name: "Стылая печать",
    desc: "Обморожение от приёмов: враг пропускает ход с шансом {chance}%.", values: { chance: [5, 10, 10] } },
  { id: "brand_p4", branch: "brand", archetype: "warlock", kind: "passive", maxRank: 2, requires: "brand_p2", name: "Ледяной расчёт",
    desc: "Приёмы по замороженному врагу +{pct}% урона.", values: { pct: [5, 10, 10] } },
  { id: "brand_p6", branch: "brand", archetype: "warlock", kind: "passive", maxRank: 2, requires: "brand_p5", name: "Выпитая тьма",
    desc: "Пока ОЗ героя ниже 50%, «Тёмная связь» восстанавливает ещё {pct}% макс. ОЗ.", values: { pct: [1, 2, 2] } },
  { id: "brand_t1", branch: "brand", archetype: "warlock", kind: "technique", maxRank: 1, requires: "brand_p3", name: "Печать проклятия",
    desc: "Урон оружия + 2,6×ИНТ; проклятие и холод на 3 раунда. Бонус Отпечатка удваивается на этом ударе.", technique: "curse_brand", values: {} },
  { id: "brand_t2", branch: "brand", archetype: "warlock", kind: "technique", maxRank: 1, requires: "brand_p4", name: "Ледяной ключ",
    desc: "Урон оружия + 2,2×ИНТ; обморожение на 2 раунда; если на враге есть проклятие, оно продлевается на 2 раунда.", technique: "frost_key", values: {} },
  { id: "brand_t3", branch: "brand", archetype: "warlock", kind: "technique", maxRank: 1, requires: "brand_p6", name: "Проклятый взгляд",
    desc: "Урон оружия + 1,8×ИНТ; проклятие на 3 раунда; если враг уже заморожен, урон ×1,3.", technique: "cursed_gaze", values: {} },
  { id: "brand_t4", branch: "brand", archetype: "warlock", kind: "technique", maxRank: 1, requires: null, requiresAll: ["brand_t1", "brand_t2", "brand_t3"], name: "Печать бездны",
    desc: "Урон оружия + 3,0×ИНТ; проклятие и обморожение на 3 раунда; урон по проклятому врагу ×1,5.", technique: "abyss_seal", values: {} },
  { id: "brand_p7", branch: "brand", archetype: "warlock", kind: "passive", maxRank: 1, requires: "brand_t4", name: "Жертвенный пакт — отпечаток",
    desc: "«Жертвенный пакт» накладывает на врага проклятие и обморожение на 2 раунда.", values: {} },
];

/**
 * Живучесть (колдун): приёмы сильнее при малом здоровье; лечение от приёмов. Три под-ветки сходятся в «Жатве жизни».
 * Ранги: вход ветки — макс. 3, глубже — 2, сходимость и P7 — 1; приёмы — 1.
 */
const VITALITY_NODES: SkillNodeDef[] = [
  { id: "vitality_p1", branch: "vitality", archetype: "warlock", kind: "passive", maxRank: 3, requires: null, name: "Живучесть",
    desc: "При ОЗ ниже 50% урон приёмов +{pct}%.", values: { pct: [5, 8, 10] } },
  { id: "vitality_p2", branch: "vitality", archetype: "warlock", kind: "passive", maxRank: 3, requires: null, name: "Тёплая кровь",
    desc: "Лечение от приёмов +{pct}%.", values: { pct: [10, 15, 20] } },
  { id: "vitality_p5", branch: "vitality", archetype: "warlock", kind: "passive", maxRank: 3, requires: null, name: "Стойкость",
    desc: "При ОЗ ниже 50% входящий урон −{pct}%.", values: { pct: [2, 3, 4] } },
  { id: "vitality_n1", branch: "vitality", archetype: "warlock", kind: "passive", maxRank: 2, requires: "vitality_p1", name: "Скорый отклик",
    desc: "Откат «Репризы души» на {cut} раунд(а) короче.", values: { cut: [1, 2, 2] } },
  { id: "vitality_p3", branch: "vitality", archetype: "warlock", kind: "passive", maxRank: 2, requires: "vitality_p1", name: "Упорство",
    desc: "Приём по врагу при ОЗ ниже 30% даёт барьер {pct}% макс. ОЗ.", values: { pct: [2, 4, 4] } },
  { id: "vitality_n2", branch: "vitality", archetype: "warlock", kind: "passive", maxRank: 2, requires: "vitality_p2", name: "Ответ жизни",
    desc: "Обычная атака лечит {pct}% урона.", values: { pct: [2, 4, 4] } },
  { id: "vitality_p4", branch: "vitality", archetype: "warlock", kind: "passive", maxRank: 2, requires: "vitality_p2", name: "Крепкий пакт",
    desc: "Плата пакта за каждый приём −{pp} п.п. макс. ОЗ.", values: { pp: [0.5, 1, 1] } },
  { id: "vitality_p6", branch: "vitality", archetype: "warlock", kind: "passive", maxRank: 2, requires: "vitality_p5", name: "Последний бой",
    desc: "При ОЗ ниже 30% урон приёмов +{pct}%.", values: { pct: [10, 15, 15] } },
  { id: "vitality_t1", branch: "vitality", archetype: "warlock", kind: "technique", maxRank: 1, requires: "vitality_p3", name: "Реприза души",
    desc: "Урон оружия + 3,4×ИНТ сквозь броню; лечит на 35% урона и сокращает откат на 2.", technique: "soul_reprise", values: {} },
  { id: "vitality_t2", branch: "vitality", archetype: "warlock", kind: "technique", maxRank: 1, requires: "vitality_p4", name: "Жизненная нить",
    desc: "Урон оружия + 2,4×ИНТ сквозь броню; лечит 20% урона; при ОЗ ниже 50% лечение удваивается.", technique: "life_thread", values: {} },
  { id: "vitality_t3", branch: "vitality", archetype: "warlock", kind: "technique", maxRank: 1, requires: "vitality_p6", name: "Последний вздох",
    desc: "Урон оружия + 2,0×ИНТ; при ОЗ ниже 30% урон ×1,5; лечит 15% урона.", technique: "last_breath", values: {} },
  { id: "vitality_t4", branch: "vitality", archetype: "warlock", kind: "technique", maxRank: 1, requires: null, requiresAll: ["vitality_t1", "vitality_t2", "vitality_t3"], name: "Жатва жизни",
    desc: "Урон оружия + 3,0×ИНТ сквозь броню; лечит 30% урона; если ОЗ врага ниже 30%, урон ×1,5.", technique: "life_harvest", values: {} },
  { id: "vitality_p7", branch: "vitality", archetype: "warlock", kind: "passive", maxRank: 1, requires: "vitality_t4", name: "Жертвенный пакт — жизнь",
    desc: "«Жертвенный пакт» восстанавливает 5% макс. ОЗ.", values: {} },
];

const BRAND_BRANCH: SkillBranchDef = {
  id: "brand",
  archetype: "warlock",
  name: "Тёмный отпечаток",
  desc: "Проклятие и холод на враге; урон по проклятому врагу и лечение от ударов. Три под-ветки сходятся в «Печати бездны».",
  nodes: BRAND_NODES,
};

const VITALITY_BRANCH: SkillBranchDef = {
  id: "vitality",
  archetype: "warlock",
  name: "Живучесть",
  desc: "Приёмы сильнее при малом здоровье; лечение от приёмов и пакт без лишней платы. Три под-ветки сходятся в «Жатве жизни».",
  nodes: VITALITY_NODES,
};

export const SKILL_BRANCHES: SkillBranchDef[] = [BRAND_BRANCH, VITALITY_BRANCH, BLOOD_BRANCH, BERSERK_BRANCH, GIANT_BRANCH, NATURE_BRANCH, WALL_BRANCH, LIGHT_BRANCH, COMBO_BRANCH, TOXIN_BRANCH, UNSEEN_BRANCH, SCOUT_BRANCH, HUNTER_BRANCH, ARTIST_BRANCH, DUEL_MASTER_BRANCH, ELEMENT_BRANCH, SCHOLAR_BRANCH, FORBIDDEN_BRANCH];

export const SKILL_NODES: SkillNodeDef[] = SKILL_BRANCHES.flatMap((b) => b.nodes);

export function skillBranchesOf(archetype: ArchetypeId): SkillBranchDef[] {
  return SKILL_BRANCHES.filter((b) => b.archetype === archetype);
}

export function skillBranchById(id: string): SkillBranchDef | null {
  return SKILL_BRANCHES.find((b) => b.id === id) ?? null;
}

export function skillNodeById(id: string): SkillNodeDef | null {
  return SKILL_NODES.find((n) => n.id === id) ?? null;
}

/** Очки навыков, заработанные к этому уровню: по одному за каждый уровень выше 5. */
export function skillPointsEarned(level: number): number {
  const lvl = Math.max(1, Math.min(SKILL_LEVEL_CAP, Math.floor(level)));
  return Math.max(0, lvl - SKILL_BASE_LEVEL);
}

export function skillPointsSpent(ranks: Record<string, number> | undefined): number {
  if (!ranks) return 0;
  return Object.values(ranks).reduce((sum, r) => sum + Math.max(0, Math.floor(r)), 0);
}

export function skillPointsAvailable(player: Pick<Player, "level" | "skillRanks">): number {
  return skillPointsEarned(player.level) - skillPointsSpent(player.skillRanks);
}

export function skillRankOf(player: Pick<Player, "skillRanks">, nodeId: string): number {
  const cap = skillNodeById(nodeId)?.maxRank ?? SKILL_RANK_MAX;
  return Math.max(0, Math.min(cap, player.skillRanks?.[nodeId] ?? 0));
}

/** Число узла по рангу: 0, если узел не открыт. */
/** Берсерк: стаки Озлобления — +4% урона за стак приёму «Яростный размах», предел 5. */
export const BERSERK_FURY_PER_STACK = 4;
export const BERSERK_FURY_MAX = 5;
/** Природа: стихийные заряды — предел 5; «Стихийный удар» тратит их по +3% за заряд. */
export const NATURE_CHARGE_MAX = 5;
export const NATURE_CHARGE_PER_STACK = 3;

export function skillNum(ranks: Record<string, number> | undefined, nodeId: string, key: string): number {
  const node = skillNodeById(nodeId);
  const rank = Math.max(0, Math.min(node?.maxRank ?? SKILL_RANK_MAX, ranks?.[nodeId] ?? 0));
  if (rank === 0) return 0;
  const row = node?.values[key];
  return row ? row[rank - 1] : 0;
}

/**
 * Ранг узла. Прирост списывает очко; снижение возвращает его.
 * Узел требует открытого родителя; снижение до 0 сбрасывает узлы, которые от него зависят.
 * Узлы чужого архетипа и ранги вне 0–3 не меняются.
 */
export function setSkillRank(player: Player, nodeId: string, rank: number): Player {
  const node = skillNodeById(nodeId);
  if (!node || node.archetype !== player.archetype) return player;
  if (!Number.isInteger(rank) || rank < 0 || rank > node.maxRank) return player;
  const current = skillRankOf(player, nodeId);
  if (rank === current) return player;
  if (rank > current) {
    if (skillParentIds(node).some((p) => skillRankOf(player, p) < 1)) return player;
    if (skillPointsAvailable(player) < rank - current) return player;
    return { ...player, skillRanks: { ...(player.skillRanks ?? {}), [nodeId]: rank } };
  }
  const next: Record<string, number> = { ...(player.skillRanks ?? {}), [nodeId]: rank };
  if (rank === 0) {
    const dropped = new Set<string>([nodeId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const other of SKILL_NODES) {
        if (skillParentIds(other).some((p) => dropped.has(p)) && !dropped.has(other.id)) {
          dropped.add(other.id);
          changed = true;
        }
      }
    }
    for (const id of dropped) next[id] = 0;
  }
  return { ...player, skillRanks: next };
}

/** Ранги узлов основного архетипа с открытым рангом: для боя. */
export function activeSkillRanks(player: Pick<Player, "archetype" | "skillRanks">): Record<string, number> {
  const out: Record<string, number> = {};
  if (!player.archetype) return out;
  for (const node of SKILL_NODES) {
    if (node.archetype !== player.archetype) continue;
    const rank = skillRankOf(player, node.id);
    if (rank > 0) out[node.id] = rank;
  }
  return out;
}

/** Текст узла для ранга: подставляет числа ранга (для ранга 0 — числа первого ранга). */
export function skillNodeText(node: SkillNodeDef, rank: number): string {
  const r = Math.max(1, Math.min(SKILL_RANK_MAX, rank));
  return node.desc.replace(/\{(\w+)\}/g, (_, key: string) => {
    const row = node.values[key];
    if (!row) return "?";
    return String(row[r - 1]).replace(".", ",");
  });
}
