import { SHOP_STARTER_GEAR } from "./shopStarters";
import { NEW_WEAPON_TECHNIQUES, TECHNIQUES_BY_WEAPON_TYPE, techniqueFor } from "./weaponTechniques";
import type { TechniqueEffect } from "./weaponTechniques";
import { raceImmuneTo } from "./monsters";
import type { DamageElement, EffectKind, MonsterRace, MonsterType } from "./monsters";
import type { ImmunityEffect, OilKind } from "./statusEffects";
import {
  EXTRA_BOSSES,
  EXTRA_ENEMIES,
  EXTRA_GEAR,
  EXTRA_ITEMS,
  EXTRA_REAGENTS,
  STONE_REAGENTS,
  EXTRA_RECIPES,
  rollFromTable,
  SHOP_MAX_LEVEL,
  shopRarityTable,
  shopWearTable,
} from "./world";
import type {
  EnemyPassive,
  ArmorSkillId,
  EpicSkillId,
  GearItem,
  LegendaryPassiveId,
  Player,
  RareAffixId,
  GearKind,
  RarityTier,
  Slot,
  StatKey,
  WeaponType,
  Threat,
  WearTier,
} from "./types";
import { WEAR_RANGE } from "./types";
export { WEAR_RANGE } from "./types";
import {
  ACTIVE_GEAR_EFFECTS,
  effectCountForGear,
  effectPoolForGear,
  effectExcludedFor,
  passivePoolFor,
  archetypePassive,
  type GearEffectId,
  type GearPassiveId,
} from "./gearEffects";
import {
  EXTRA_AP_MIN_LEVEL,
  clampGearLevel,
  TWO_HAND_DAMAGE_SCALE,
  WEAPON_DMG_MULT_MAX,
  WEAPON_DMG_MULT_MIN,
  WEAPON_DMG_SPREAD,
  GEAR_STAT_RATE,
  levelFactor,
  weaponBaseDamage,
  epicMagnitude,
  legendaryMagnitude,
  rareAffixMagnitude,
  scaleByLevel,
  scaleMultByLevel,
  evadeCap,
  rollEffectBase,
  GEAR_EFFECT_BASE,
  techniqueIntReq,
} from "./gearScaling";
import { gearParamValue, type GearParamKey } from "./gearParams";
import { statConsumableDamage, statTechniqueDamage } from "./statFormulas";
import type { ArchetypeId } from "./archetypes";
import { migrateLegacyId } from "./archetypeMigration";
import { SET_GEAR_BASES } from "./gearSets";
export { ARCHETYPES, ARCHETYPE_ORDER, archetypeForStat, archetypeMilestoneIds, archetypeByMilestone } from "./archetypes";
export type { ArchetypeId } from "./archetypes";

/* Таблицы лавки живут в world.ts; пробрасываем их здесь для удобства. */
export { SHOP_MAX_LEVEL, shopRarityTable, shopUpgradeCost, shopWearTable } from "./world";

/* ─────────────  УРОВНИ, ОПЫТ И ОЧКИ ХАРАКТЕРИСТИК  ───────────── */

export const MAX_LEVEL = 15;
/** Последний уровень, на котором даются очки характеристик. */
export const STAT_POINT_LAST_LEVEL = 10;
export const STAT_POINTS_PER_LEVEL_GAIN = 3;

const XP_TABLE: Record<number, number> = {
  1: 60,
  2: 150,
  3: 280,
  4: 470,
  5: 720,
  6: 1050,
  7: 1480,
  8: 2020,
  9: 2700,
  /* 10→11 = 2700 × 1.3; дальше 11→12 ×1.3, 12→13 ×1.25, 13→14 ×1.15, 14→15 ×1.10; округлено до десятков. */
  10: 3510,
  11: 4560,
  12: 5700,
  13: 6560,
  14: 7220,
};

export function xpForNextLevel(level: number): number {
  /* Максимальный уровень: опыт больше не нужен, но возвращать 0 нельзя —
     любой счётчик «опыт / нужно» получил бы деление на ноль. */
  if (level >= MAX_LEVEL) return 1;
  return XP_TABLE[level] ?? 1;
}

/**
 * Цена подъёма характеристики с currentVal до currentVal+1.
 * Диапазоны считаются по целевому значению: СИЛ 1–3/4–6/7–9/10,
 * ЛОВ всегда 2, кроме 5 и 10 (3), ИНТ 1–3/4–8/9–10.
 */
export function statPointCost(stat: StatKey, currentVal: number): number {
  const next = Math.min(10, currentVal + 1);
  if (stat === "agi") return next === 5 || next === 10 ? 3 : 2;
  if (stat === "int") return next <= 3 ? 1 : next <= 8 ? 2 : 4;
  return next <= 3 ? 1 : next <= 6 ? 2 : next <= 9 ? 3 : 4;
}

/**
 * Опыт начисляется без ограничений по этажу: уровень растёт всегда.
 * Чем выше уровень, тем дороже следующий, поэтому поздние уровни требуют
 * всё больше вылазок — тем глубже, тем больше заходов.
 */
export function grantXp(p0: Player, gained: number): { player: Player; levelsGained: number } {
  if (p0.level >= MAX_LEVEL || gained <= 0) {
    return { player: p0, levelsGained: 0 };
  }
  let level = p0.level;
  let xp = p0.xp + gained;
  let statPoints = p0.statPoints;
  let levelsGained = 0;

  while (level < MAX_LEVEL) {
    const need = xpForNextLevel(level);
    if (xp < need) break;
    xp -= need;
    level += 1;
    /* Очки характеристик — только до 10 уровня; дальше герой получает очки навыков. */
    if (level <= STAT_POINT_LAST_LEVEL) statPoints += STAT_POINTS_PER_LEVEL_GAIN;
    levelsGained += 1;
  }
  if (level >= MAX_LEVEL) xp = 0;

  return {
    player: { ...p0, level, xp, statPoints },
    levelsGained,
  };
}

/* ─────────────  ХАРАКТЕРИСТИКИ И ПАССИВКИ  ───────────── */

export const STAT_META: Record<
  StatKey,
  { name: string; short: string; blurb: string; gain: string }
> = {
  str: {
    name: "Сила",
    short: "СИЛ",
    blurb: "Здоровье, плоский урон оружием и стойкость против негативных эффектов.",
    gain: "+20 ОЗ, +1 урона (база 2), +5% стойкости",
  },
  agi: {
    name: "Ловкость",
    short: "ЛОВ",
    blurb: "Ходы в раунде, уклонение, критические удары и урон расходников.",
    gain: "+1 ход, +5% уклонения, +1% крита, +0.10 крит-урона, +2 урона расходников",
  },
  int: {
    name: "Интеллект",
    short: "ИНТ",
    blurb: "Магическое сопротивление, урон приёмов и свитков, чтение и исследование.",
    gain: "+5% маг. сопротивления, +2 урона приёмов/свитков (база 10)",
  },
};

export interface Passive {
  id: string;
  name: string;
  desc: string;
}

/** Старые рубежи характеристик оставлены только для совместимости сохранений. */

export const PASSIVES: Record<StatKey, Record<"5" | "10", [Passive, Passive]>> = {
  str: {
    5: [
      { id: "stone_skin", name: "Каменная кожа", desc: "Ловушки наносят на 25% меньше урона, сопротивление эффектам +15%." },
      { id: "heavy_hand", name: "Тяжёлая рука", desc: "+3 к урону каждым ударом оружия." },
    ],
    10: [
      { id: "iron_will", name: "Железная воля", desc: "+22 к здоровью и +3 восстановления за раунд в бою." },
      { id: "relentless", name: "Неумолимый", desc: "Ниже 35% здоровья удары и приёмы бьют в полтора раза сильнее." },
    ],
  },
  agi: {
    5: [
      { id: "light_step", name: "Лёгкий шаг", desc: "+30% к шансу обезвредить ловушку без урона." },
      { id: "first_blood", name: "Форсаж", desc: "+1 дополнительный ход в первом раунде каждого боя." },
    ],
    10: [
      { id: "shadow_dance", name: "Танец теней", desc: "+15% шанс полностью уклониться от любой атаки врага." },
      { id: "saboteur", name: "Клин в броню", desc: "+20% шанс нанести двойной критический урон." },
    ],
  },
  int: {
    5: [
      { id: "scribe", name: "Тайновед", desc: "Свитки, приёмы оружия и исследование предметов требуют на 1 ИНТ меньше." },
      { id: "brewer", name: "Знаток зелий", desc: "Каждая варка в алхимии приносит на 1 предмет больше." },
    ],
    10: [
      { id: "resonance", name: "Резонанс разума", desc: "Свитки и способности снаряжения наносят и лечат на 40% сильнее." },
      { id: "echo", name: "Эхо мысли", desc: "35% шанс, что свиток не потратится, а приём оружия не уйдёт на перезарядку." },
    ],
  },
};

/* ─────────────  ИЗНОШЕННОСТЬ И КАЧЕСТВО (РЕДКОСТЬ)  ───────────── */

export const WEAR_META: Record<
  WearTier,
  { name: string; mult: number; desc: string }
> = {
  new: {
    name: "Новое",
    mult: WEAR_RANGE.new.base,
    desc: `Множитель ×${WEAR_RANGE.new.base} к характеристикам предмета.`,
  },
  worn: {
    name: "Ношенное",
    mult: WEAR_RANGE.worn.base,
    desc: `Множитель ×${WEAR_RANGE.worn.base} к характеристикам предмета.`,
  },
  battered: {
    name: "Изношенное",
    mult: WEAR_RANGE.battered.base,
    desc: `Множитель ×${WEAR_RANGE.battered.base} к характеристикам предмета.`,
  },
};

export const RARITY_META: Record<
  RarityTier,
  { name: string; tone: "mute" | "verd" | "flame" | "rubric"; summary: string }
> = {
  common: {
    name: "Обычное",
    tone: "mute",
    summary: "Только базовые характеристики (и техника оружия).",
  },
  rare: {
    name: "Редкое",
    tone: "verd",
    summary: "Базовые характеристики + 1 дополнительный параметр.",
  },
  epic: {
    name: "Эпическое",
    tone: "flame",
    summary: "Свойство Редкого + особая активная способность предмета.",
  },
  legendary: {
    name: "Легендарное",
    tone: "rubric",
    summary: "Свойства Редкого и Эпического + уникальный пассивный эффект.",
  },
};

export interface RareAffixDef {
  id: RareAffixId;
  name: string;
  desc: string;
}

export function legendaryPassiveDesc(id: LegendaryPassiveId, level = 1): string {
  const l = clampGearLevel(level);
  const n = (key: string) => legendaryMagnitude(id, key, l);
  switch (id) {
    case "executioner":
      return `По врагам с менее чем 50% здоровья весь твой урон увеличен на ${n("damage")}%.`;
    case "time_weaver":
      return `Даёт +${n("ap")} дополнительный ход только в первом раунде боя.`;
    case "immortal_pact":
      return `Один раз за бой спасает от смерти и оставляет тебя с 18 здоровья и в Защите.`;
    case "archmage_blood":
      return `Урон свитков и заклинаний +${n("spellDamage")}%; требования ИНТ снижены на ${n("intDiscount")}.`;
    case "titan_heart":
      return `+${n("hp")} максимального здоровья, +${n("armor")} брони; иммунитет к кровотечению и яду.`;
  }
}

export function rareAffixDesc(id: RareAffixId, level = 1): string {
  const l = clampGearLevel(level);
  const n = (key: string) => rareAffixMagnitude(id, key, l);
  switch (id) {
    case "vamp": return `${n("ratio")}% урона возвращается здоровьем.`;
    case "crit": return `+${n("chance")}% к шансу критического удара.`;
    case "thorns": return `+${n("damage")} урона врагу за каждый его удар по тебе.`;
    case "regen": return `+${n("heal")} здоровья в конце каждого раунда.`;
    case "pierce": return `Атаки игнорируют ${n("armor")} брони врага.`;
    case "swift": return `+${n("evade")}% к уклонению.`;
    case "might": return `+${n("damage")} к урону всеми атаками и +${n("hp")} к максимальному здоровью.`;
  }
}

export const RARE_AFFIXES: Record<RareAffixId, RareAffixDef> = {
  vamp: {
    id: "vamp",
    name: "Вампиризм",
    desc: "Исцеляет на 20% от урона, нанесённого оружием и приёмами.",
  },
  crit: {
    id: "crit",
    name: "Острота",
    desc: "+15% к шансу нанести двойной критический удар.",
  },
  thorns: {
    id: "thorns",
    name: "Шипы склепа",
    desc: "Возвращает атакующему врагу 5 ед. урона при каждом попадании по тебе.",
  },
  regen: {
    id: "regen",
    name: "Кровь тролля",
    desc: "Восстанавливает +4 здоровья в конце каждого раунда боя.",
  },
  pierce: {
    id: "pierce",
    name: "Пролом брони",
    desc: "Все твои удары игнорируют 2 ед. брони противника.",
  },
  swift: {
    id: "swift",
    name: "Ускользание",
    desc: "+8% к уклонению в бою и +12% к шансу обезвредить ловушку.",
  },
  might: {
    id: "might",
    name: "Тяжесть стали",
    desc: "+3 к урону всеми атаками и +10 к максимальному здоровью.",
  },
};

export interface EpicSkillDef {
  id: EpicSkillId;
  name: string;
  intReq: number;
  cooldown: number;
  /** От какой характеристики считается урон: как и обычный приём, он должен совпадать с требованием предмета. */
  scaleStat: StatKey;
  desc: string;
}

export const EPIC_SKILLS: Record<EpicSkillId, EpicSkillDef> = {
  fireball: {
    id: "fireball",
    name: "Огненный шар",
    intReq: 4,
    scaleStat: "int",
    cooldown: 3,
    desc: "Взрыв пламени: огненный урон от ИНТ и поджог врага (4 урона/раунд на 3 раунда).",
  },
  blood_lance: {
    id: "blood_lance",
    name: "Кровавое копьё",
    intReq: 4,
    scaleStat: "str",
    cooldown: 3,
    desc: "Пронзает броню на урон от СИЛ и восстанавливает тебе 50% от этого урона.",
  },
  ash_aegis: {
    id: "ash_aegis",
    name: "Эгида пепла",
    intReq: 3,
    scaleStat: "int",
    cooldown: 3,
    desc: "Восстанавливает здоровье от ИНТ, снимает кровотечение, проклятие и яд и ставит в Защиту.",
  },
  shadow_volley: {
    id: "shadow_volley",
    name: "Теневой росчерк",
    intReq: 4,
    scaleStat: "agi",
    cooldown: 2,
    desc: "Серия выпадов на урон от ЛОВ сквозь броню и ослабление атаки врага на 2 раунда.",
  },
  frost_nova: {
    id: "frost_nova",
    name: "Дыхание склепа",
    intReq: 5,
    scaleStat: "int",
    cooldown: 3,
    desc: "Наносит урон от ИНТ, сковывает врага холодом на 3 раунда и отнимает у него 1 ход.",
  },
};

/* ---------- Приёмы брони ----------
 * Эпическая и легендарная броня может получить приём. Каждый тип брони (класс и характеристика)
 * имеет свой набор: по 2 атакующих и 5 защитных приёмов. Какая характеристика
 * нужна предмету, такой и приём: лишь «свои» приёмы попадают в пул; без требования
 * выпадает любой приём своего класса. Эффекты собираются из уже существующих статусов,
 * поэтому бой их понимает без отдельной логики на каждый приём.
 */
export type ArmorGearClass = "light" | "medium" | "heavy";
export type ArmorSkillKind = "attack" | "defense";

/** Что приём делает с героем. Раунды — до конца текущего раунда, как у прочих защит. */
export interface ArmorSkillSelf {
  /** Защита: броня +25% до твоего следующего хода. */
  guard?: boolean;
  /** Полная защита от урона на N раундов. */
  fullGuard?: number;
  /** Иммунитет ко всем негативным эффектам на N раундов. */
  immune?: number;
  /** 100% уклонение от физических атак на N раундов. */
  evadeTurn?: number;
  /** 100% ответный удар на каждый физический удар врага, который прошёл, на N раундов. */
  counterTurn?: number;
  /** Ближайшие N атак врага проходят мимо. */
  dodgeNext?: number;
  /** Лишний ход в следующем раунде. */
  shadowStep?: number;
  /** Дымовая завеса: следующие N атак врага проходят мимо. */
  smoke?: number;
  /** Каменная кожа на N раундов: −30% урона. */
  stone?: number;
  /** Ярость на N раундов: больше урона. */
  rage?: number;
  /** +4 брони и +4 регенерации на N раундов. */
  ironTonic?: number;
  /** Снимает раны и яд. */
  cleanse?: boolean;
}

export interface ArmorSkillEnemy {
  /** Враг теряет столько ходов (до двух в очереди). */
  stun?: number;
  bleed?: number;
  poison?: number;
  chill?: number;
}

export interface ArmorSkillDef {
  id: ArmorSkillId;
  name: string;
  gearClass: ArmorGearClass;
  kind: ArmorSkillKind;
  /** От какой характеристики считаются урон и лечение; совпадает с требованием предмета. */
  scaleStat: StatKey;
  cooldown: number;
  /** Урон: база + множитель характеристики + множитель брони героя. */
  dmg?: { base: number; stat: number; armor?: number; magic?: boolean; element?: DamageElement };
  /** Лечение: база + множитель характеристики. */
  heal?: { base: number; stat: number };
  self?: ArmorSkillSelf;
  enemy?: ArmorSkillEnemy;
}

export interface ArmorSkillView extends ArmorSkillDef {
  /** Требование характеристики в очках; 0 — без требования. */
  intReq: number;
}

export const ARMOR_SKILLS: Record<ArmorSkillId, ArmorSkillDef> = {
  /* ----- Тяжёлая броня (СИЛ): атаки от брони и защита ----- */
  heavy_bash: { id: "heavy_bash", name: "Удар щитом", gearClass: "heavy", kind: "attack", scaleStat: "str", cooldown: 3, dmg: { base: 6, stat: 1, armor: 0.75 }, enemy: { stun: 1 } },
  heavy_rampart: { id: "heavy_rampart", name: "Таран бастиона", gearClass: "heavy", kind: "attack", scaleStat: "str", cooldown: 3, dmg: { base: 4, stat: 1.25, armor: 1.25 } },
  heavy_wall: { id: "heavy_wall", name: "Стена доспеха", gearClass: "heavy", kind: "defense", scaleStat: "str", cooldown: 3, self: { guard: true, ironTonic: 2 } },
  heavy_fort: { id: "heavy_fort", name: "Каменная стойкость", gearClass: "heavy", kind: "defense", scaleStat: "str", cooldown: 3, heal: { base: 6, stat: 1 }, self: { stone: 2 } },
  heavy_rage: { id: "heavy_rage", name: "Ярость доспеха", gearClass: "heavy", kind: "defense", scaleStat: "str", cooldown: 3, heal: { base: 4, stat: 0.5 }, self: { rage: 3 } },
  heavy_guard: { id: "heavy_guard", name: "Глухая оборона", gearClass: "heavy", kind: "defense", scaleStat: "str", cooldown: 2, self: { guard: true, cleanse: true } },
  heavy_ward: { id: "heavy_ward", name: "Щит предков", gearClass: "heavy", kind: "defense", scaleStat: "str", cooldown: 4, heal: { base: 3, stat: 0.5 }, self: { fullGuard: 1 } },
  /* ----- Средняя броня, ЛОВ: уклонение, подножка, выпад ----- */
  medium_feint: { id: "medium_feint", name: "Обманный выпад", gearClass: "medium", kind: "attack", scaleStat: "agi", cooldown: 2, dmg: { base: 5, stat: 1.5 }, enemy: { bleed: 2 } },
  medium_roll: { id: "medium_roll", name: "Перекат и укол", gearClass: "medium", kind: "attack", scaleStat: "agi", cooldown: 3, dmg: { base: 4, stat: 1.5 }, self: { shadowStep: 1 } },
  medium_slip: { id: "medium_slip", name: "Скользящий шаг", gearClass: "medium", kind: "defense", scaleStat: "agi", cooldown: 3, self: { dodgeNext: 1, shadowStep: 1 } },
  medium_trip: { id: "medium_trip", name: "Подножка", gearClass: "medium", kind: "defense", scaleStat: "agi", cooldown: 3, enemy: { stun: 1 } },
  medium_dance: { id: "medium_dance", name: "Танец клинка", gearClass: "medium", kind: "defense", scaleStat: "agi", cooldown: 4, self: { smoke: 2 } },
  medium_retreat: { id: "medium_retreat", name: "Ловкий отход", gearClass: "medium", kind: "defense", scaleStat: "agi", cooldown: 3, heal: { base: 3, stat: 0.5 }, self: { dodgeNext: 1 } },
  medium_hide: { id: "medium_hide", name: "Скрытый шаг", gearClass: "medium", kind: "defense", scaleStat: "agi", cooldown: 4, self: { smoke: 1, shadowStep: 1 } },
  /* ----- Средняя броня, СИЛ: как у тяжёлой, ответный замах ----- */
  medium_bash: { id: "medium_bash", name: "Щитовой удар", gearClass: "medium", kind: "attack", scaleStat: "str", cooldown: 2, dmg: { base: 4, stat: 1, armor: 0.75 } },
  medium_hammer: { id: "medium_hammer", name: "Удар навершием", gearClass: "medium", kind: "attack", scaleStat: "str", cooldown: 3, dmg: { base: 3, stat: 1.5, armor: 0.5 } },
  medium_riposte: { id: "medium_riposte", name: "Ответный замах", gearClass: "medium", kind: "defense", scaleStat: "str", cooldown: 3, self: { counterTurn: 1 } },
  medium_brace: { id: "medium_brace", name: "Упор в землю", gearClass: "medium", kind: "defense", scaleStat: "str", cooldown: 3, heal: { base: 4, stat: 0.5 }, self: { stone: 2 } },
  medium_guard: { id: "medium_guard", name: "Стойка щита", gearClass: "medium", kind: "defense", scaleStat: "str", cooldown: 2, heal: { base: 2, stat: 0.5 }, self: { guard: true } },
  medium_stand: { id: "medium_stand", name: "Удержание", gearClass: "medium", kind: "defense", scaleStat: "str", cooldown: 3, heal: { base: 3, stat: 0.5 }, self: { rage: 2 } },
  medium_shield_up: { id: "medium_shield_up", name: "Подставленный щит", gearClass: "medium", kind: "defense", scaleStat: "str", cooldown: 3, self: { guard: true, dodgeNext: 1 } },
  /* ----- Лёгкая броня, ИНТ: чары и оберег ----- */
  light_charm: { id: "light_charm", name: "Чарующий укол", gearClass: "light", kind: "attack", scaleStat: "int", cooldown: 2, dmg: { base: 4, stat: 2.5, magic: true }, self: { ironTonic: 1 } },
  light_spark: { id: "light_spark", name: "Холодная искра", gearClass: "light", kind: "attack", scaleStat: "int", cooldown: 2, dmg: { base: 3, stat: 2, magic: true, element: "ice" }, enemy: { chill: 2 }, self: { ironTonic: 1 } },
  light_ward: { id: "light_ward", name: "Рунный оберег", gearClass: "light", kind: "defense", scaleStat: "int", cooldown: 4, self: { fullGuard: 1, immune: 1 } },
  light_veil: { id: "light_veil", name: "Покров мысли", gearClass: "light", kind: "defense", scaleStat: "int", cooldown: 3, heal: { base: 3, stat: 0.5 }, self: { immune: 1, dodgeNext: 1 } },
  light_mind: { id: "light_mind", name: "Ясность", gearClass: "light", kind: "defense", scaleStat: "int", cooldown: 4, self: { immune: 2 } },
  light_runestone: { id: "light_runestone", name: "Рунный камень", gearClass: "light", kind: "defense", scaleStat: "int", cooldown: 3, heal: { base: 2, stat: 0.5 }, self: { stone: 1, ironTonic: 1 } },
  light_glimmer: { id: "light_glimmer", name: "Призрачный покров", gearClass: "light", kind: "defense", scaleStat: "int", cooldown: 3, self: { smoke: 1 } },
  /* ----- Лёгкая броня, ЛОВ: яд и уклонение ----- */
  light_venom: { id: "light_venom", name: "Ядовитый росчерк", gearClass: "light", kind: "attack", scaleStat: "agi", cooldown: 2, dmg: { base: 4, stat: 1.5 }, enemy: { poison: 3 }, self: { ironTonic: 1 } },
  light_dagger: { id: "light_dagger", name: "Выпад клинка", gearClass: "light", kind: "attack", scaleStat: "agi", cooldown: 2, dmg: { base: 3, stat: 2 }, enemy: { bleed: 2 } },
  light_evade: { id: "light_evade", name: "Неуловимость", gearClass: "light", kind: "defense", scaleStat: "agi", cooldown: 3, self: { evadeTurn: 1 } },
  light_slip: { id: "light_slip", name: "Скользкий путь", gearClass: "light", kind: "defense", scaleStat: "agi", cooldown: 3, self: { dodgeNext: 2 } },
  light_dodge2: { id: "light_dodge2", name: "Шаг за спину", gearClass: "light", kind: "defense", scaleStat: "agi", cooldown: 2, self: { dodgeNext: 1, shadowStep: 1 } },
  light_veilagi: { id: "light_veilagi", name: "Тень на миг", gearClass: "light", kind: "defense", scaleStat: "agi", cooldown: 4, self: { smoke: 2 } },
  light_quick: { id: "light_quick", name: "Отскок", gearClass: "light", kind: "defense", scaleStat: "agi", cooldown: 3, heal: { base: 3, stat: 0.5 }, self: { dodgeNext: 1 } },
  /* ----- Лёгкая броня, СИЛ: закалка ----- */
  light_cut: { id: "light_cut", name: "Рубящий удар", gearClass: "light", kind: "attack", scaleStat: "str", cooldown: 2, dmg: { base: 4, stat: 1, armor: 0.5 }, enemy: { bleed: 1 } },
  light_hook: { id: "light_hook", name: "Крюк", gearClass: "light", kind: "attack", scaleStat: "str", cooldown: 3, dmg: { base: 3, stat: 1.25 }, enemy: { stun: 1 } },
  light_brace: { id: "light_brace", name: "Закалённый покров", gearClass: "light", kind: "defense", scaleStat: "str", cooldown: 3, self: { stone: 2, ironTonic: 1 } },
  light_sturdy: { id: "light_sturdy", name: "Крепкая опора", gearClass: "light", kind: "defense", scaleStat: "str", cooldown: 3, heal: { base: 4, stat: 0.5 }, self: { stone: 2 } },
  light_resolve: { id: "light_resolve", name: "Закалка", gearClass: "light", kind: "defense", scaleStat: "str", cooldown: 3, self: { rage: 2 } },
  light_iron: { id: "light_iron", name: "Железный хват", gearClass: "light", kind: "defense", scaleStat: "str", cooldown: 2, self: { guard: true } },
  light_patch: { id: "light_patch", name: "Наспех перевязан", gearClass: "light", kind: "defense", scaleStat: "str", cooldown: 3, heal: { base: 3, stat: 0.5 }, self: { cleanse: true } },
};

export const ARMOR_SKILL_IDS = Object.keys(ARMOR_SKILLS) as ArmorSkillId[];

function roundsText(n: number): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return `${n} раунд`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${n} раунда`;
  return `${n} раундов`;
}

/** Текст приёма, собранный из его данных: числа в описании всегда совпадают с формулами. */
export function armorSkillDesc(def: ArmorSkillDef): string {
  const short = STAT_META[def.scaleStat].short;
  const parts: string[] = [];
  if (def.dmg) {
    const d = def.dmg;
    let t = `${d.magic ? "магический урон" : "урон"} ${d.base} + ${d.stat}×${short}`;
    if (d.armor) t += ` + ${d.armor}×брони`;
    parts.push(t);
  }
  if (def.heal) parts.push(`лечение ${def.heal.base} + ${def.heal.stat}×${short}`);
  const e = def.enemy ?? {};
  if (e.stun) parts.push(`враг теряет ${e.stun} ${e.stun === 1 ? "ход" : "хода"}`);
  if (e.bleed) parts.push(`кровотечение врага на ${roundsText(e.bleed)}`);
  if (e.poison) parts.push(`яд врага на ${roundsText(e.poison)}`);
  if (e.chill) parts.push(`обморожение врага на ${roundsText(e.chill)}`);
  const s = def.self ?? {};
  if (s.guard) parts.push("Защита до твоего следующего хода: броня +25%");
  if (s.fullGuard) parts.push(`полная защита от урона на ${roundsText(s.fullGuard)}`);
  if (s.immune) parts.push(`иммунитет к негативным эффектам на ${roundsText(s.immune)}`);
  if (s.evadeTurn) parts.push(`физические атаки врага проходят мимо на ${roundsText(s.evadeTurn)}`);
  if (s.counterTurn) parts.push(`каждый физический удар врага по тебе получает ответ на ${roundsText(s.counterTurn)}`);
  if (s.dodgeNext) parts.push(`следующие ${s.dodgeNext} атак врага проходят мимо`);
  if (s.shadowStep) parts.push(`+${s.shadowStep} ход в следующем раунде`);
  if (s.smoke) parts.push(`дымовая завеса: следующие ${s.smoke} атак врага проходят мимо`);
  if (s.stone) parts.push(`каменная кожа на ${roundsText(s.stone)} (−30% урона)`);
  if (s.rage) parts.push(`ярость на ${roundsText(s.rage)} (больше урона)`);
  if (s.ironTonic) parts.push(`+4 брони и +4 регенерации на ${roundsText(s.ironTonic)}`);
  if (s.cleanse) parts.push("снимает раны и яд");
  const text = parts.join("; ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

/** Пул приёмов для класса брони. С требованием — только приёмы этой характеристики; без — любой приём класса. */
export function armorSkillPool(gearClass: ArmorGearClass, stat: StatKey, noReq: boolean): ArmorSkillId[] {
  const all = ARMOR_SKILL_IDS.filter((id) => ARMOR_SKILLS[id].gearClass === gearClass);
  if (noReq) return all;
  const fits = all.filter((id) => ARMOR_SKILLS[id].scaleStat === stat);
  return fits.length ? fits : all;
}

/** Выпадает ли приём броне: легендарная — всегда, эпическая — в половине случаев, остальная — никогда. */
export function rollArmorSkill(
  rarity: RarityTier,
  gearClass: ArmorGearClass,
  stat: StatKey,
  noReq: boolean,
  rng: () => number = Math.random,
): ArmorSkillId | undefined {
  if (rarity === "legendary") return pick(armorSkillPool(gearClass, stat, noReq), rng);
  if (rarity === "epic" && rng() < 0.5) return pick(armorSkillPool(gearClass, stat, noReq), rng);
  return undefined;
}

/** Приём предмета с требованием его уровня (как у эпических приёмов). */
export function armorSkillFor(item: GearItem | null | undefined): ArmorSkillView | null {
  if (!item?.armorSkill) return null;
  const def = ARMOR_SKILLS[item.armorSkill];
  if (!def) return null;
  const noReq = GEAR_BASES[item.baseId]?.noReq === true;
  return { ...def, intReq: noReq ? 0 : techniqueIntReq(clampGearLevel(item.level), def.scaleStat) };
}

export function epicSkillDesc(id: EpicSkillId, level = 1): string {
  const l = clampGearLevel(level);
  const n = (key: string) => epicMagnitude(id, key, l);
  switch (id) {
    case "fireball":
      return `Взрыв пламени: огненный урон от ИНТ и поджог врага (${n("burn")} урона/раунд на ${n("rounds")} раунда).`;
    case "blood_lance":
      return `Пронзает броню на урон от СИЛ и восстанавливает тебе ${n("leech")}% от этого урона.`;
    case "ash_aegis":
      return `Восстанавливает здоровье от ИНТ, снимает кровотечение, проклятие и яд и ставит в Защиту.`;
    case "shadow_volley":
      return `Серия выпадов на урон от ЛОВ сквозь броню и ослабление атаки врага на ${n("rounds")} раунда.`;
    case "frost_nova":
      return `Наносит урон от ИНТ, сковывает врага холодом на ${n("rounds")} раунда и отнимает у него ${n("stun")} ход.`;
  }
}

export interface LegendaryPassiveDef {
  id: LegendaryPassiveId;
  name: string;
  desc: string;
}

export const LEGENDARY_PASSIVES: Record<LegendaryPassiveId, LegendaryPassiveDef> = {
  executioner: {
    id: "executioner",
    name: "Приговор слабым",
    desc: "По врагам с менее чем 50% здоровья весь твой урон увеличен (сила растёт с уровнем предмета).",
  },
  time_weaver: {
    id: "time_weaver",
    name: "Поступь вне времени",
    desc: "Даёт дополнительные ходы только в первом раунде боя (число растёт с уровнем предмета).",
  },
  immortal_pact: {
    id: "immortal_pact",
    name: "Печать бессмертия",
    desc: "Раз за бой смертельный удар не убивает тебя, а оставляет с 18 ОЗ и даёт Защиту.",
  },
  archmage_blood: {
    id: "archmage_blood",
    name: "Кровь архимага",
    desc: "Свитки и способности снаряжения бьют сильнее, а их требования к ИНТ снижены (сила растёт с уровнем предмета).",
  },
  titan_heart: {
    id: "titan_heart",
    name: "Сердце колосса",
    desc: "Увеличивает максимальное здоровье и броню, даёт полный иммунитет к кровотечению и яду.",
  },
};

/* ─────────────  ШАБЛОНЫ СНАРЯЖЕНИЯ И ОРУЖЕЙНЫЕ ПРИЁМЫ (ОТ ИНТ)  ───────────── */

export interface WeaponSkillDef {
  id: string;
  /** Уровень предмета, от которого масштабирован приём. */
  level?: number;
  name: string;
  intReq: number;
  cooldown: number;
  scaleStat: StatKey;
  scaleMult: number;
  effect?:
    | "bleed" | "pierce" | "guard" | "chill" | "sunder" | "stun" | "leech" | "poison"
    | "armor_damage" | "guard_wall" | "missing_hp" | "enemy_missing" | "double_attack"
    | "guaranteed_crit" | "first_strike" | "debuff_damage" | "counter_thrust"
    | "skill_leech" | "berserk_guard" | "berserk_vortex" | "giant_strike" | "giant_heavy" | "giant_stone" | "giant_weight"
    | "elemental_strike" | "elemental_blast" | "elemental_pair" | "nature_cover" | "curse_brand" | "create_scroll" | "full_guard" | "buff_break"
    | "blood_oath" | "blood_veil" | "pact_call" | "wall_shed" | "wall_unbreak"
    | "light_advance" | "sunlight_enemy" | "sunlight_self" | "sacred_judgment"
    | "combo_link" | "combo_double" | "combo_triple" | "combo_storm"
    | "toxic_strike" | "acid_spit" | "venom_fog" | "deadly_cocktail"
    | "shadow_strike" | "precise_strike" | "veiled_lunge" | "execution_dark"
    | "poison_knife" | "dagger_volley" | "precise_throw" | "blade_storm"
    | "hunt_snare" | "hunt_cut" | "trap_strike" | "hunt_trap" | "cross_strike" | "blade_dance" | "final_act" | "grand_finale"
    | "precise_lunge" | "split_blow" | "master_strike" | "nagi_sweep"
    | "ice_spike" | "fire_wall" | "elemental_vortex" | "flame_line" | "grand_scroll"
    | "black_mark" | "frost_sacrifice" | "blood_seal" | "forbidden_word"
    | "frost_key" | "cursed_gaze" | "abyss_seal" | "life_thread" | "last_breath" | "life_harvest"
    | TechniqueEffect;
  desc: string;
  /** Приём магический: урон считается магическим (посох и волшебная палочка). */
  magic?: boolean;
  /** Стихия удара: урон проходит через уязвимости и иммунитеты рода цели. */
  element?: DamageElement;
  /** Откуда приём у героя в бою: название оружия или «дерево навыков». Не из базы — ставит бой. */
  source?: string;
}

export interface GearBaseDef {
  id: string;
  name: string;
  slot: Slot;
  minFloor: number;
  /** Уровень предмета 1…10: требования исследования и ассортимент лавки. */
  level?: number;
  /** Вес/габарит снаряжения. Не определяет характеристику: нож лёгкий, но ловкий. */
  gearClass?: "light" | "medium" | "heavy";
  /** Характеристика требования, эффектов и приёмов. Заполняется явно для каждой базы. */
  stat?: StatKey;
  /** 2 — двуручное: занимает обе руки. */
  hands?: 1 | 2;
  /** Щит: надевается в левую руку. */
  shield?: boolean;
  /** Допустимые слоты (кольца влезают в оба). */
  altSlots?: Slot[];
  idIntReq: number;
  idGoldCost: number;
  dmg?: [number, number];
  armor?: number;
  hp?: number;
  evade?: number;
  desc: string;
  weaponSkill?: WeaponSkillDef;
  preferredEpic?: EpicSkillId;
  /** Боевой архетип предмета: задаёт легендарную пассивку. */
  archetype?: ArchetypeId;
  /** Тип снаряжения: оружие, броня или аксессуар. */
  kind?: GearKind;
  /** Вид оружия: кинжал, рапира, меч, копьё, топор, молот, двуручники, посох, палочка. */
  weaponType?: WeaponType;
  /** Лёгкая броня может не требовать характеристику вовсе. */
  noReq?: boolean;
  /** Сет, которому принадлежит часть: задаёт пул свойств (см. gearSets.ts). */
  set?: string;
}

/* До введения новых слотов базы использовали «weapon»/«armor»/«trinket»;
   SLOT_FIX ниже переводит их в современные ячейки. */
type LegacyGear = Omit<GearBaseDef, "slot"> & { slot: Slot | "weapon" | "armor" | "trinket" };

const CORE_GEAR_BASES: Record<string, LegacyGear> = {
  /* ── ОРУЖИЕ ── */
  knife: {
    id: "knife",
    name: "Ржавый финский нож",
    slot: "weapon",
    dmg: [4, 6],
    minFloor: 1,
    idIntReq: 2,
    idGoldCost: 30,
    desc: "Короткий клинок с зазубриной. Кто знает анатомию — режет глубже.",
    preferredEpic: "shadow_volley",
    weaponSkill: techniqueFor("snake_bite"),
  },
  rapier: {
    id: "rapier",
    name: "Рапира дуэлянта",
    slot: "weapon",
    dmg: [5, 8],
    minFloor: 1,
    idIntReq: 3,
    idGoldCost: 45,
    desc: "Узкая сталь для тех, кто считает шаги и чужие вдохи.",
    preferredEpic: "shadow_volley",
    weaponSkill: techniqueFor("lunge"),
  },
  sword: {
    id: "sword",
    name: "Меч стражи",
    slot: "weapon",
    dmg: [6, 10],
    minFloor: 1,
    idIntReq: 3,
    idGoldCost: 50,
    desc: "Прямой полуторный клинок с потёртым яблоком.",
    preferredEpic: "blood_lance",
    weaponSkill: techniqueFor("advance"),
  },
  staff: {
    id: "staff",
    name: "Боевой посох пепла",
    slot: "weapon",
    dmg: [6, 9],
    minFloor: 1,
    idIntReq: 3,
    idGoldCost: 50,
    desc: "Окованный медью ясень с рунами внутри сердцевины.",
    preferredEpic: "fireball",
    weaponSkill: techniqueFor("eruption"),
  },
  axe: {
    id: "axe",
    name: "Топор палача",
    slot: "weapon",
    dmg: [8, 13],
    minFloor: 2,
    idIntReq: 4,
    idGoldCost: 70,
    desc: "За один замах открывает не только двери, но и латы.",
    preferredEpic: "blood_lance",
    weaponSkill: techniqueFor("hew"),
  },
  hammer: {
    id: "hammer",
    name: "Молот паломника",
    slot: "weapon",
    dmg: [10, 16],
    minFloor: 3,
    idIntReq: 5,
    idGoldCost: 90,
    desc: "Освящён чем-то, что больше не канонизируют.",
    preferredEpic: "frost_nova",
    weaponSkill: techniqueFor("ring"),
  },
  abyss: {
    id: "abyss",
    name: "Клинок бездны",
    slot: "weapon",
    dmg: [12, 18],
    minFloor: 4,
    idIntReq: 6,
    idGoldCost: 115,
    desc: "Гудит, когда рядом чужая тень или чужая кровь.",
    preferredEpic: "fireball",
    weaponSkill: {
      id: "void_reap",
      name: "Жатва бездны",
      intReq: 6,
      cooldown: 2,
      scaleStat: "int",
      scaleMult: 2.8,
      effect: "leech",
      desc: "Разрез сквозь броню (урон от ИНТ), похищающий 40% нанесённого урона в здоровье.",
    },
  },

  /* ── БРОНЯ ── */
  rag: {
    id: "rag",
    name: "Рваная кольчуга",
    slot: "armor",
    armor: 1,
    hp: 6,
    minFloor: 1,
    idIntReq: 2,
    idGoldCost: 25,
    desc: "Плетена из проволоки и упрямства.",
    preferredEpic: "ash_aegis",
  },
  mail: {
    id: "mail",
    name: "Кольчуга стражи",
    slot: "armor",
    armor: 2,
    hp: 14,
    minFloor: 1,
    idIntReq: 3,
    idGoldCost: 50,
    desc: "Звучит глухо — значит, держит удар.",
    preferredEpic: "ash_aegis",
  },
  shroud: {
    id: "shroud",
    name: "Одеяние пепельных монахов",
    slot: "armor",
    armor: 2,
    hp: 16,
    evade: 0.06,
    minFloor: 2,
    idIntReq: 4,
    idGoldCost: 65,
    desc: "Шёлк, вымоченный в золе, с зашитыми в подол знаками.",
    preferredEpic: "fireball",
  },
  plate: {
    id: "plate",
    name: "Латный нагрудник",
    slot: "armor",
    armor: 4,
    hp: 28,
    minFloor: 3,
    idIntReq: 5,
    idGoldCost: 85,
    desc: "Пятнадцать килограммов холодного спокойствия.",
    preferredEpic: "ash_aegis",
  },

  /* ── УКРАШЕНИЯ / ОБЕРЕГИ ── */
  amulet: {
    id: "amulet",
    name: "Амулет живой воды",
    slot: "trinket",
    hp: 16,
    minFloor: 1,
    idIntReq: 3,
    idGoldCost: 45,
    desc: "Внутри стеклянной капли что-то всё ещё движется.",
    preferredEpic: "ash_aegis",
  },
  ring_stone: {
    id: "ring_stone",
    name: "Перстень камня",
    slot: "trinket",
    hp: 20,
    armor: 1,
    minFloor: 2,
    idIntReq: 4,
    idGoldCost: 60,
    desc: "Тёплый, будто его только что вынули из глубокой земли.",
    preferredEpic: "blood_lance",
  },
  boots: {
    id: "boots",
    name: "Сапоги ворона",
    slot: "trinket",
    hp: 10,
    evade: 0.1,
    minFloor: 2,
    idIntReq: 4,
    idGoldCost: 70,
    desc: "Подошвы не стучат по камню. Никогда.",
    preferredEpic: "shadow_volley",
  },
  seal: {
    id: "seal",
    name: "Печать звездочёта",
    slot: "trinket",
    hp: 18,
    armor: 1,
    evade: 0.06,
    minFloor: 3,
    idIntReq: 5,
    idGoldCost: 90,
    desc: "Старый астролябийный диск на кожаном шнуре.",
    preferredEpic: "frost_nova",
  },
};

/* Старым вещам проставляются современные слоты, уровни и цены. */
const SLOT_FIX: Record<string, Slot> = {
  /* оружие старого списка живёт в правой руке */
  knife: "mainHand",
  rapier: "mainHand",
  sword: "mainHand",
  staff: "mainHand",
  axe: "mainHand",
  hammer: "mainHand",
  abyss: "mainHand",
  /* броня и обереги */
  rag: "body",
  mail: "body",
  shroud: "body",
  plate: "body",
  amulet: "amulet",
  seal: "amulet",
  boots: "feet",
  ring_stone: "ring1",
};
const ALT_FIX: Record<string, Slot[]> = { ring_stone: ["ring1", "ring2"] };

/* ─────────────  ТИПЫ СНАРЯЖЕНИЯ: ОРУЖИЕ / БРОНЯ / АКСЕССУАР  ───────────── */

export interface WeaponTypeDef {
  id: WeaponType;
  name: string;
  /** Двуручное оружие всегда тяжёлое, одноручное — среднее или лёгкое. */
  gearClass: "light" | "medium" | "heavy";
  hands: 1 | 2;
  /** Рука для одноручного оружия: "either" — любая, "right" — только правая. */
  hand: "either" | "right";
  /** Сколько свойств даёт оружие этого вида (у копья и посоха — по два). */
  minEffects: number;
  /** Приёмы магические: урон считается магическим. */
  magic: boolean;
}

/**
 * Виды оружия и их правила. Вес, рука и набор свойств заданы таблицей,
 * поэтому одинаковые клинки всегда ведут себя предсказуемо.
 */
export const WEAPON_TYPE_META: Record<WeaponType, WeaponTypeDef> = {
  dagger: { id: "dagger", name: "Кинжал", gearClass: "light", hands: 1, hand: "either", minEffects: 1, magic: false },
  rapier: { id: "rapier", name: "Рапира", gearClass: "light", hands: 1, hand: "either", minEffects: 1, magic: false },
  sword: { id: "sword", name: "Меч", gearClass: "medium", hands: 1, hand: "right", minEffects: 1, magic: false },
  spear: { id: "spear", name: "Копьё", gearClass: "heavy", hands: 2, hand: "right", minEffects: 2, magic: false },
  axe: { id: "axe", name: "Топор", gearClass: "medium", hands: 1, hand: "either", minEffects: 1, magic: false },
  hammer: { id: "hammer", name: "Молот", gearClass: "medium", hands: 1, hand: "right", minEffects: 1, magic: false },
  greatsword: { id: "greatsword", name: "Двуручный меч", gearClass: "heavy", hands: 2, hand: "right", minEffects: 1, magic: false },
  greataxe: { id: "greataxe", name: "Двуручный топор", gearClass: "heavy", hands: 2, hand: "right", minEffects: 1, magic: false },
  warhammer: { id: "warhammer", name: "Двуручный молот", gearClass: "heavy", hands: 2, hand: "right", minEffects: 1, magic: false },
  staff: { id: "staff", name: "Посох", gearClass: "medium", hands: 1, hand: "right", minEffects: 2, magic: true },
  wand: { id: "wand", name: "Волшебная палочка", gearClass: "light", hands: 1, hand: "either", minEffects: 1, magic: true },
};

/** Вид оружия для каждой базы. */
const WEAPON_TYPE_FIX: Record<string, WeaponType> = {
  knife: "dagger", dagger: "dagger", start_offknife: "dagger",
  assassin_stiletto: "dagger", duelist_kusarigama: "dagger",
  rapier: "rapier",
  sword: "sword", abyss: "sword",
  spear: "spear",
  duelist_nagamaki: "spear",
  axe: "axe",
  hammer: "hammer", bulwark_mace: "hammer", start_mace: "hammer",
  greatsword: "greatsword",
  barbarian_greataxe: "greataxe",
  warhammer2: "warhammer", greataxe: "greataxe",
  staff: "staff",
  wand: "wand", start_wand: "wand", wand_ash: "wand",
  warlock_scepter: "wand", archmage_censer: "wand",
};

/** Тип снаряжения для каждой базы. */
const GEAR_KIND_FIX: Record<string, GearKind> = {
  /* Оружие */
  knife: "weapon", dagger: "weapon", rapier: "weapon", sword: "weapon", spear: "weapon", duelist_nagamaki: "weapon",
  axe: "weapon", hammer: "weapon", abyss: "weapon", staff: "weapon", greatsword: "weapon",
  warhammer2: "weapon", bulwark_mace: "weapon", barbarian_greataxe: "weapon",
  assassin_stiletto: "weapon", duelist_kusarigama: "weapon", warlock_scepter: "weapon",
  archmage_censer: "weapon", start_mace: "weapon", start_wand: "weapon", start_offknife: "weapon",
  /* Броня и щиты */
  rag: "armor", mail: "armor", shroud: "armor", plate: "armor", blood_hide: "armor",
  coif: "armor", helm: "armor", greathelm: "armor", crown_husk: "armor",
  shoes: "armor", boots: "armor", strider_boots: "armor", greaves: "armor",
  wraps: "armor", vambraces: "armor", runed_bracers: "armor",
  shield_round: "armor", shield_tower: "armor", buckler: "armor",
  start_hood: "armor", start_cap: "armor", start_circlet: "armor", start_leatherhelm: "armor",
  start_ironskull: "armor", start_jacket: "armor", start_leather: "armor", start_robe: "armor",
  start_hide: "armor", start_sandals: "armor", start_workboots: "armor", start_softshoes: "armor",
  start_ironboots: "armor", start_trailboots: "armor", start_cuffs: "armor",
  start_ironcuffs: "armor", start_runecuffs: "armor", start_chainwrists: "armor",
  start_straps: "armor", start_smallshield: "armor",
  /* Аксессуары: кольца, обереги и фокусы (фокус — в левую руку) */
  amulet: "accessory", seal: "accessory", soulstone: "accessory", icon: "accessory",
  tooth: "accessory", ring_stone: "accessory", ring_band: "accessory", ring_edge: "accessory",
  ring_ward: "accessory", ring_venom: "accessory",
  start_copperring: "accessory", start_silverring: "accessory", start_bonering: "accessory",
  start_ironring: "accessory", start_glassring: "accessory", start_pendant: "accessory",
  start_feather: "accessory", start_bead: "accessory", start_claw: "accessory",
  start_focus: "accessory", focus_rune: "accessory",
};

/** Аксессуары без требований не бывает: они всегда дают что-то по характеристике. */
export const GEAR_KIND_META: Record<GearKind, { name: string; desc: string }> = {
  weapon: { name: "Оружие", desc: "Даёт урон и свойства, но не защиту, здоровье и уклонение." },
  armor: { name: "Броня", desc: "Даёт защиту, здоровье и уклонение, но не урон." },
  accessory: { name: "Аксессуар", desc: "Кольца, обереги и фокусы: всегда одно свойство и бонус по требуемой характеристике." },
};

/**
 * Вес и габарит снаряжения. Класс не навязывает характеристику:
 * лёгкий нож и рапира используют Ловкость, лёгкий посох — Интеллект.
 */
const GEAR_CLASS_FIX: Record<string, "light" | "medium" | "heavy"> = {
  /* Лёгкое: короткие клинки, фехтовальное оружие, посох, ткань, обувь, украшения. */
  knife: "light", dagger: "light", rapier: "light", staff: "light",
  shroud: "light", boots: "light", shoes: "light", strider_boots: "light",
  wraps: "light", runed_bracers: "light", buckler: "light",
  amulet: "light", seal: "light", ring_stone: "light", ring_band: "light",
  ring_edge: "light", ring_ward: "light", ring_venom: "light",
  tooth: "light", icon: "light", soulstone: "light",
  /* Среднее: одноручный меч, копьё, кольчуга, открытые шлемы, круглый щит, магический клинок. */
  sword: "medium", spear: "heavy", abyss: "medium",
  rag: "medium", mail: "medium", coif: "medium", helm: "medium", shield_round: "medium",
  /* Тяжёлое: массивное ударное/двуручное оружие, латы, закрытые шлемы, башенный щит. */
  axe: "heavy", hammer: "heavy", greatsword: "heavy", warhammer2: "heavy",
  plate: "heavy", greathelm: "heavy", crown_husk: "heavy", shield_tower: "heavy",
  greaves: "heavy", vambraces: "heavy",
};

/** Характеристика назначения: физическое ловкое — ЛОВ, силовое — СИЛ, магическое — ИНТ. */
const GEAR_STAT_FIX: Record<string, StatKey> = {
  knife: "agi", dagger: "agi", rapier: "agi", spear: "agi",
  staff: "int", abyss: "int",
  sword: "str", axe: "str", hammer: "str", greatsword: "str", warhammer2: "str",
  rag: "str", mail: "str", coif: "str", helm: "str", plate: "str",
  greathelm: "str", crown_husk: "str", greaves: "str", vambraces: "str",
  shield_round: "str", shield_tower: "str",
  shroud: "int", runed_bracers: "int",
  boots: "agi", shoes: "agi", strider_boots: "agi", wraps: "agi", buckler: "agi",
  amulet: "int", seal: "int", soulstone: "int", icon: "int",
  ring_stone: "str", ring_band: "agi", ring_edge: "agi", ring_ward: "int", ring_venom: "agi",
  tooth: "agi",
};

/**
 * Базовые защитные свойства класса для сопоставимых слотов.
 * Порядок при одинаковых уровне/состоянии: защита Т>С>Л, ОЗ Л>Т>С, уклонение С>Л>Т.
 */
const CLASS_DEFENSE: Record<"light" | "medium" | "heavy", { armor: number; hp: number; evade: number }> = {
  light: { armor: 1, hp: 18, evade: 4 },
  medium: { armor: 3, hp: 12, evade: 7 },
  heavy: { armor: 5, hp: 15, evade: 2 },
};
const SLOT_DEFENSE_SCALE: Partial<Record<Slot, number>> = {
  mainHand: 0.55,
  offHand: 1,
  head: 0.7,
  body: 1,
  feet: 0.7,
  wrists: 0.6,
};
function classDefense(slot: Slot, gearClass: "light" | "medium" | "heavy") {
  const t = CLASS_DEFENSE[gearClass];
  const k = SLOT_DEFENSE_SCALE[slot] ?? 0;
  if (k === 0) return { armor: 0, hp: 0, evade: 0 };
  return {
    armor: Math.max(0, Math.round(t.armor * k)),
    hp: Math.max(1, Math.round(t.hp * k)),
    evade: Math.max(1, Math.round(t.evade * k)) / 100,
  };
}

function normalizeGearBases(list: LegacyGear[]): Record<string, GearBaseDef> {
  const out: Record<string, GearBaseDef> = {};
  for (const raw of list) {
    const level = raw.level ?? Math.max(1, Math.min(SHOP_MAX_LEVEL, raw.minFloor ?? 1));
    const slot = SLOT_FIX[raw.id] ?? raw.slot;
    /* Тип предмета: оружие, броня или аксессуар. Вид оружия задаёт вес и руку. */
    const kind: GearKind = raw.kind ?? GEAR_KIND_FIX[raw.id] ?? (raw.dmg ? "weapon" : "armor");
    const weaponType: WeaponType | undefined =
      kind === "weapon" ? raw.weaponType ?? WEAPON_TYPE_FIX[raw.id] ?? "sword" : undefined;
    const weaponMeta = weaponType ? WEAPON_TYPE_META[weaponType] : null;
    /* И вес, и характеристика берутся из явных таблиц; запасной путь нужен только неизвестным базам. */
    const gearClass: "light" | "medium" | "heavy" = weaponMeta
      ? weaponMeta.gearClass
      : kind === "accessory"
        ? "light"
        : raw.gearClass ?? GEAR_CLASS_FIX[raw.id] ?? "medium";
    const stat: StatKey =
      raw.stat ?? GEAR_STAT_FIX[raw.id] ?? raw.weaponSkill?.scaleStat ??
      (gearClass === "heavy" ? "str" : gearClass === "light" ? "int" : "agi");
    const hasClassTemplate = SLOT_DEFENSE_SCALE[slot] !== undefined;
    const defense = kind === "weapon" ? null : hasClassTemplate ? classDefense(slot, gearClass) : null;
    const hands = weaponMeta ? weaponMeta.hands : raw.hands;
    /* Лёгкая броня без ИНТ может не требовать характеристику вовсе. */
    const noReq = raw.noReq ?? (kind === "armor" && gearClass === "light" && stat !== "int");
    const accessoryStats =
      kind === "accessory"
        ? stat === "str"
          ? { armor: 1, hp: 4, evade: 0 }
          : stat === "agi"
            ? { armor: 0, hp: 0, evade: 0.05 }
            : { armor: 0, hp: 10, evade: 0 }
        : null;
    out[raw.id] = {
      ...raw,
      level,
      kind,
      weaponType,
      noReq,
      slot,
      gearClass,
      stat,
      hands,
      /* Оружие не даёт защиту, здоровье и уклонение: только урон и свойства. */
      armor: kind === "weapon" ? 0 : accessoryStats ? accessoryStats.armor : defense ? defense.armor : raw.armor,
      hp: kind === "weapon" ? 0 : accessoryStats ? accessoryStats.hp : defense ? defense.hp : raw.hp,
      evade: kind === "weapon" ? 0 : accessoryStats ? accessoryStats.evade : defense ? defense.evade : raw.evade,
      /* Урон оружия по формуле 5 + ХАР + вес (одно число, без своего разброса). */
      dmg: kind === "weapon" ? [weaponBaseDamage(stat, gearClass), weaponBaseDamage(stat, gearClass)] : undefined,
      altSlots: raw.altSlots ?? ALT_FIX[raw.id],
      minFloor: raw.minFloor ?? level,
    };
  }
  return out;
}

/* ─────────────  КЛАССЫ СНАРЯЖЕНИЯ И ТРЕБОВАНИЯ  ───────────── */

export const GEAR_CLASS_META: Record<
  "light" | "medium" | "heavy",
  { name: string; desc: string }
> = {
  light: {
    name: "Лёгкое",
    desc: "Малый вес: базовая защита без удвоения; удобно для ловких и магических сборок.",
  },
  medium: {
    name: "Среднее",
    desc: "Сбалансированное снаряжение: базовая защита без удвоения; среднее оружие можно взять в две руки.",
  },
  heavy: {
    name: "Тяжёлое",
    desc: "Массивное снаряжение: базовая защита удваивается; здоровье и уклонение не получают классовых бонусов.",
  },
};

export function gearClassFor(item: GearItem): "light" | "medium" | "heavy" {
  return GEAR_BASES[item.baseId]?.gearClass ?? item.gearClass ?? "medium";
}

/** Тип снаряжения по базе: оружие, броня или аксессуар. */
export function gearKindOfBase(base: GearBaseDef | undefined): GearKind {
  if (!base) return "armor";
  return base.kind ?? GEAR_KIND_FIX[base.id] ?? (base.dmg ? "weapon" : "armor");
}

export function gearKindFor(item: GearItem): GearKind {
  if (item.kind) return item.kind;
  return gearKindOfBase(GEAR_BASES[item.baseId]);
}

/** Вид оружия: только у предметов типа «оружие». */
export function weaponTypeFor(item: GearItem): WeaponType | null {
  if (gearKindFor(item) !== "weapon") return null;
  return item.weaponType ?? GEAR_BASES[item.baseId]?.weaponType ?? "sword";
}

export function weaponMetaFor(item: GearItem): WeaponTypeDef | null {
  const type = weaponTypeFor(item);
  return type ? WEAPON_TYPE_META[type] : null;
}

/** Двуручное оружие занимает обе руки и всегда относится к тяжёлым. */
export function isTwoHandedWeapon(item: GearItem): boolean {
  const meta = weaponMetaFor(item);
  return !!meta && meta.hands === 2;
}

/** Подпись типа в карточке: у аксессуаров веса нет. */
export function gearClassLabel(item: GearItem): string {
  const kind = gearKindFor(item);
  if (kind === "accessory") return GEAR_KIND_META.accessory.name;
  const cls = GEAR_CLASS_META[gearClassFor(item)].name;
  if (kind === "weapon") {
    const type = weaponTypeFor(item);
    return `${type ? WEAPON_TYPE_META[type].name : GEAR_KIND_META.weapon.name} · ${cls.toLowerCase()}`;
  }
  return cls;
}

/** Броня лёгкого веса может не требовать характеристику вовсе. */
/** Базы стартового снаряжения: нож и рубаха, с которыми герой начинает игру. */
export const STARTER_GEAR_BASES: readonly string[] = ["knife", "rag"];

/**
 * Стартовое снаряжение: вещи стартовых баз 1-го уровня.
 * Требований к характеристикам у них нет никогда — ни новых, ни из старых сохранений,
 * ни после смены редкости в мастерской.
 */
export function isStarterItem(item: { baseId: string; level?: number }): boolean {
  return STARTER_GEAR_BASES.includes(item.baseId) && (item.level ?? 1) <= 1;
}

export function gearRequiresNothing(item: GearItem): boolean {
  if (item.noReq === true) return true;
  /* Стартовые вещи надеваются без требований при любых характеристиках. */
  if (isStarterItem(item)) return true;
  /* Аксессуары: требования нет, ХАР скрыта и не проверяется (только уровень предмета). */
  if (gearKindFor(item) === "accessory") return true;
  const base = GEAR_BASES[item.baseId];
  if (!base) return false;
  return gearKindOfBase(base) === "armor" && base.noReq === true;
}

/** Характеристика предмета не выводится из веса: лёгкий нож остаётся ловким. */
export function gearAffinity(item: GearItem): StatKey {
  const base = GEAR_BASES[item.baseId];
  if (base?.stat) return base.stat;
  const cls = gearClassFor(item);
  return cls === "heavy" ? "str" : cls === "light" ? "int" : "agi";
}

/** Требуемая характеристика для надевания предмета. */
export function gearStatReq(item: GearItem): { stat: StatKey; value: number } {
  const level = item.level ?? 1;
  return { stat: gearAffinity(item), value: Math.max(1, Math.min(10, 1 + level)) };
}

/** Требование к надеванию: характеристика (может отсутствовать) и её значение. */
export function gearRequirement(item: GearItem): { stat: StatKey | null; value: number } {
  if (gearRequiresNothing(item)) return { stat: null, value: 0 };
  const req = gearStatReq(item);
  return { stat: req.stat, value: req.value };
}

/** Строка требования для карточки предмета: «СИЛ 4» или «без требований». */
export function gearStatReqLabel(item: GearItem): string {
  const { stat, value } = gearRequirement(item);
  return stat ? `${STAT_META[stat].short} ${value}` : "без требований";
}

/**
 * Надеть можно, если уровень предмета не выше уровня персонажа
 * и характеристика требования (если она есть) набрана.
 */
export function canWear(item: GearItem, player: Player): boolean {
  if ((item.level ?? 1) > player.level) return false;
  const { stat, value } = gearRequirement(item);
  if (!stat) return true;
  return (player.stats[stat] ?? 0) >= value;
}

/** Причина отказа — для сообщения интерфейсу. */
export function wearRequirementNote(item: GearItem, player: Player): string {
  const label = gearClassLabel(item);
  if ((item.level ?? 1) > player.level) {
    return `${label} ${item.level ?? 1}-го уровня: нужен персонаж ${item.level ?? 1}-го уровня.`;
  }
  const { stat, value } = gearRequirement(item);
  if (!stat) return `${label} можно надеть без требований к характеристикам.`;
  const have = player.stats[stat] ?? 0;
  return `${label} требует ${STAT_META[stat].short} ${value}, у тебя ${have}.`;
}

/** Вариативный множитель приёма по характеристике, а не по весу предмета. */
export function rollScaleMult(stat: StatKey, rng: () => number = Math.random): number {
  const ranges: Record<StatKey, [number, number]> = {
    str: [1.5, 3.5],
    agi: [1.5, 2.5],
    int: [2, 4.5],
  };
  const [lo, hi] = ranges[stat];
  return Number((lo + rng() * (hi - lo)).toFixed(1));
}

const ARCHETYPE_GEAR: GearBaseDef[] = [
  {
    id: "bulwark_mace", name: "Булава бастиона", slot: "mainHand", gearClass: "medium", stat: "str", archetype: "bulwark",
    dmg: [6, 10], armor: 1, hp: 12, level: 3, minFloor: 3, idIntReq: 4, idGoldCost: 80,
    desc: "Короткая булава для боя за щитом. Чем тяжелее доспех, тем страшнее её ответ.",
    preferredEpic: "ash_aegis",
    weaponSkill: { id: "bulwark_answer", name: "Ответ бастиона", intReq: 3, cooldown: 2, scaleStat: "str", scaleMult: 2.0, effect: "armor_damage", desc: "Удар щитом и булавой: урон оружия + 2.0×СИЛ и +50% брони к урону; включает Защиту." },
  },
  {
    id: "barbarian_greataxe", name: "Секира кровавого обета", slot: "mainHand", hands: 2, gearClass: "heavy", stat: "str", archetype: "barbarian",
    dmg: [24, 39], hp: 26, level: 5, minFloor: 5, idIntReq: 5, idGoldCost: 120,
    desc: "Двуручная секира втрое тяжелее одноручного топора. Не защищает — заставляет бить первым и последним.",
    preferredEpic: "blood_lance",
    weaponSkill: { id: "rage_sweep", name: "Яростный размах", intReq: 4, cooldown: 3, scaleStat: "str", scaleMult: 2.4, effect: "double_attack", desc: "Два обычных удара подряд без дополнительного бонуса; каждый отдельно бросает крит, оглушение и эффекты от удара. Тратит все стаки Озлобления: +4% урона за стак." },
  },
  {
    id: "blood_hide", name: "Шкура кровавого зверя", slot: "body", gearClass: "medium", stat: "str", archetype: "barbarian",
    hp: 64, level: 4, minFloor: 4, idIntReq: 4, idGoldCost: 90,
    desc: "Не держит удар — держит жизнь. Варвар выбирает мясо и кровь вместо стали.",
    preferredEpic: "blood_lance",
  },
  {
    id: "assassin_stiletto", name: "Стилет последней ночи", slot: "mainHand", gearClass: "light", stat: "agi", archetype: "assassin",
    dmg: [5, 8], level: 3, minFloor: 3, idIntReq: 4, idGoldCost: 85,
    desc: "Тонкий клинок для первого удара. В начале боя находит щель в любой броне.",
    preferredEpic: "shadow_volley",
    weaponSkill: { id: "death_mark", name: "Метка смерти", intReq: 3, cooldown: 3, scaleStat: "agi", scaleMult: 2.2, effect: "guaranteed_crit", desc: "Урон оружия + 2.2×ЛОВ; в первые 2 раунда крит гарантирован." },
  },
  {
    id: "duelist_kusarigama", name: "Кусаригама тени", slot: "mainHand", gearClass: "light", stat: "agi", archetype: "duelist",
    dmg: [5, 7], level: 3, minFloor: 3, idIntReq: 4, idGoldCost: 85,
    desc: "Серп на цепи. Не сильнее меча, но оставляет руку свободной для порохов и ядов.",
    preferredEpic: "shadow_volley",
    weaponSkill: { id: "shadow_snare", name: "Теневой захват", intReq: 3, cooldown: 2, scaleStat: "agi", scaleMult: 1.8, effect: "debuff_damage", desc: "Урон оружия + 1.8×ЛОВ; +10% урона за каждый негативный эффект на враге (до 40%)." },
  },
  {
    id: "duelist_nagamaki", name: "Нагината тени", slot: "mainHand", hands: 2, gearClass: "heavy", stat: "agi", archetype: "duelist",
    dmg: [9, 13], level: 5, minFloor: 5, idIntReq: 5, idGoldCost: 130,
    desc: "Двуручная нагината: длинное лезвие держит врага на расстоянии. Тяжёлая, зато под неё работают двуручные приёмы и ловушки.",
    preferredEpic: "shadow_volley",
    weaponSkill: { id: "nagi_sweep", name: "Размах нагинаты", intReq: 3, cooldown: 2, scaleStat: "agi", scaleMult: 1.6, effect: "nagi_sweep", desc: "Урон оружия + 1.6×ЛОВ." },
  },
  {
    id: "warlock_scepter", name: "Скипетр тёмного пакта", slot: "mainHand", gearClass: "light", stat: "int", archetype: "warlock",
    dmg: [6, 9], level: 4, minFloor: 4, idIntReq: 5, idGoldCost: 100,
    desc: "Не для удара — для печати. Каждый приём возвращает часть крови владельца.",
    preferredEpic: "fireball",
    weaponSkill: { id: "pact_drain", name: "Отток пакта", intReq: 4, cooldown: 2, scaleStat: "int", scaleMult: 3.0, effect: "skill_leech", desc: "Урон оружия + 3.0×ИНТ сквозь броню; лечит на 25% нанесённого урона." },
  },
  {
    id: "archmage_censer", name: "Кадило живого слова", slot: "mainHand", gearClass: "light", stat: "int", archetype: "archmage",
    dmg: [5, 8], level: 4, minFloor: 4, idIntReq: 5, idGoldCost: 100,
    desc: "Дым от кадла складывается в строки. Архимаг творит свитки прямо в бою.",
    preferredEpic: "ash_aegis",
    weaponSkill: { id: "word_creation", name: "Слово творения", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 2.4, effect: "create_scroll", magic: true, desc: "Урон оружия + 2.4×ИНТ; создаёт 1 случайный свиток и сразу применяет его без траты хода." },
  },
];

export const GEAR_BASES: Record<string, GearBaseDef> = normalizeGearBases([
  ...Object.values(CORE_GEAR_BASES),
  ...EXTRA_GEAR,
  ...ARCHETYPE_GEAR,
  ...SHOP_STARTER_GEAR,
  ...SET_GEAR_BASES,
]);

/* ─────────────  ВАРИАНТЫ ПРИЁМОВ ОРУЖИЯ  ───────────── */

const ARCHETYPE_TECHNIQUES: WeaponSkillDef[] = [
  { id: "bulwark_wall", name: "Стена щитов", intReq: 3, cooldown: 3, scaleStat: "str", scaleMult: 1.6, effect: "guard_wall", desc: "Урон оружия + 1.6×СИЛ; Защита на 2 хода и +4 брони до конца боя." },
  { id: "wall_shed", name: "Снятие груза", intReq: 3, cooldown: 2, scaleStat: "str", scaleMult: 1.2, effect: "wall_shed", desc: "Урон оружия и Защита. Тратит часть накопленной брони (Копящаяся броня) и снимает негативные эффекты." },
  { id: "light_advance", name: "Наступление светом", intReq: 3, cooldown: 3, scaleStat: "str", scaleMult: 1.8, effect: "light_advance", desc: "Атака светом: урон оружия и доля брони (50%) тоже светом." },
  { id: "sunlight_enemy", name: "Сияние", intReq: 4, cooldown: 3, scaleStat: "str", scaleMult: 1.4, effect: "sunlight_enemy", desc: "Урон оружия светом; на врага «Сияние» на 3 раунда: свет каждый раунд, ты лечишься на столько же." },
  { id: "sunlight_self", name: "Исцеление светом", intReq: 3, cooldown: 3, scaleStat: "str", scaleMult: 1.0, effect: "sunlight_self", desc: "Без удара. На тебя «Сияние» на 3 раунда: лечение каждый раунд." },
  { id: "sacred_judgment", name: "Священный суд", intReq: 5, cooldown: 4, scaleStat: "str", scaleMult: 2.0, effect: "sacred_judgment", desc: "Урон оружия светом; «Сияние» на врага и на тебя на 3 раунда." },
  { id: "combo_link", name: "Связка", intReq: 3, cooldown: 3, scaleStat: "str", scaleMult: 1.6, effect: "combo_link", desc: "Два удара разных видов: каждый удар — отдельный тип действия в комбо." },
  { id: "combo_double", name: "Двойная связка", intReq: 4, cooldown: 3, scaleStat: "str", scaleMult: 2.0, effect: "combo_double", desc: "Два удара и Защита: каждое — отдельный тип действия в комбо." },
  { id: "combo_triple", name: "Тройная связка", intReq: 5, cooldown: 4, scaleStat: "str", scaleMult: 2.4, effect: "combo_triple", desc: "Три удара разных видов: удар, приём и особое — отдельные типы в комбо." },
  { id: "combo_storm", name: "Ураган связок", intReq: 5, cooldown: 4, scaleStat: "str", scaleMult: 3.0, effect: "combo_storm", desc: "Четыре удара разных видов: удар, приём, особое и защита — отдельные типы в комбо." },
  { id: "wall_unbreak", name: "Неприступная стена", intReq: 4, cooldown: 3, scaleStat: "str", scaleMult: 1.0, effect: "wall_unbreak", desc: "Урон оружия и Защита; барьер, равный броне, пока он не поглотит урон." },
  { id: "toxic_strike", name: "Ядовитый удар", intReq: 3, cooldown: 3, scaleStat: "agi", scaleMult: 1.6, effect: "poison", desc: "Урон оружия + 1.6×ЛОВ и яд на врага на 3 раунда." },
  { id: "acid_spit", name: "Кислотный плевок", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 2.0, effect: "acid_spit", magic: true, desc: "Магический удар кислотой: урон оружия + 2.0×ЛОВ магией. Часть урона возвращает ОЗ по «Магическому вампиризму»." },
  { id: "venom_fog", name: "Ядовитый туман", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 1.0, effect: "venom_fog", desc: "Без удара. Яд на врага на 3 раунда и −10 брони врага до конца боя." },
  { id: "deadly_cocktail", name: "Смертельный коктейль", intReq: 5, cooldown: 4, scaleStat: "agi", scaleMult: 2.4, effect: "deadly_cocktail", desc: "Урон оружия + 2.4×ЛОВ кислотой: половина магическая. Яд на врага на 2 раунда." },
  { id: "shadow_strike", name: "Удар из тени", intReq: 3, cooldown: 3, scaleStat: "agi", scaleMult: 1.0, effect: "shadow_strike", desc: "Гарантированный крит; урон оружия + ЛОВ." },
  { id: "precise_strike", name: "Прицельный удар", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 2.0, effect: "precise_strike", desc: "Урон оружия + 2×ЛОВ; крит по обычному шансу." },
  { id: "veiled_lunge", name: "Затаённый выпад", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 2.0, effect: "veiled_lunge", desc: "Урон оружия + 2×ЛОВ; при комбо из трёх разных действий урон удваивается." },
  { id: "execution_dark", name: "Казнь во тьме", intReq: 5, cooldown: 4, scaleStat: "agi", scaleMult: 2.4, effect: "execution_dark", desc: "Гарантированный крит; при ОЗ врага ниже 50% второй удар тоже гарантированный крит." },
  { id: "poison_knife", name: "Отравленный кинжал", intReq: 3, cooldown: 3, scaleStat: "agi", scaleMult: 1.0, effect: "poison_knife", desc: "Бросает метательный кинжал (урон расходника) и накладывает яд на 2 раунда." },
  { id: "dagger_volley", name: "Залп кинжалов", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 1.0, effect: "dagger_volley", desc: "Три броска метательными кинжалами подряд; каждый тратит кинжал из сумки или созданный в бою." },
  { id: "precise_throw", name: "Точный бросок", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 1.0, effect: "precise_throw", desc: "Бросок метательного кинжала с двойным уроном." },
  { id: "blade_storm", name: "Град клинков", intReq: 5, cooldown: 4, scaleStat: "agi", scaleMult: 1.0, effect: "blade_storm", desc: "Создаёт два метательных кинжала и бросает оба." },
  { id: "bulwark_verdict", name: "Приговор лат", intReq: 4, cooldown: 2, scaleStat: "str", scaleMult: 2.2, effect: "armor_damage", desc: "Урон оружия + 2.2×СИЛ и +75% брони к урону." },
  { id: "rage_sweep", name: "Яростный размах", intReq: 4, cooldown: 3, scaleStat: "str", scaleMult: 2.4, effect: "double_attack", desc: "Два обычных удара подряд без дополнительного бонуса; каждый отдельно бросает крит, оглушение и эффекты от удара. Тратит все стаки Озлобления: +4% урона за стак." },
  { id: "skull_split", name: "Раскол черепа", intReq: 5, cooldown: 3, scaleStat: "str", scaleMult: 3.2, effect: "enemy_missing", desc: "Урон оружия + 3.2×СИЛ; за каждые 10% недостающего здоровья врага +6% урона (до 60%; «Предел раскола» поднимает потолок)." },
  { id: "berserk_guard", name: "Ярый отпор", intReq: 4, cooldown: 3, scaleStat: "str", scaleMult: 1.0, effect: "berserk_guard", desc: "Защита до начала твоего следующего хода. Пока она держится, каждый удар врага даёт 2 стака Озлобления." },
  { id: "berserk_vortex", name: "Кровавый вихрь", intReq: 5, cooldown: 4, scaleStat: "str", scaleMult: 2.4, effect: "berserk_vortex", desc: "Озлобление сразу до максимума; два обычных удара подряд, тратят стаки Озлобления." },
  { id: "giant_strike", name: "Удар великана", intReq: 4, cooldown: 3, scaleStat: "str", scaleMult: 2.0, effect: "giant_strike", desc: "Урон оружия + 2×СИЛ. На себя «Рана» на 2 раунда, на врага «Сломанная броня» на 2 раунда." },
  { id: "giant_heavy", name: "Грузовой удар", intReq: 5, cooldown: 3, scaleStat: "str", scaleMult: 2.4, effect: "giant_heavy", desc: "Урон оружия + 2.4×СИЛ. На себя «Слабость» на 1 раунд." },
  { id: "giant_stone", name: "Каменная стойка", intReq: 4, cooldown: 3, scaleStat: "str", scaleMult: 2.0, effect: "giant_stone", desc: "Защита на 2 хода и барьер на удвоенную СИЛ. На себя «Слабость» на 1 раунд." },
  { id: "giant_weight", name: "Гнёт великана", intReq: 5, cooldown: 4, scaleStat: "str", scaleMult: 2.4, effect: "giant_weight", desc: "Урон оружия + 2.4×СИЛ; +5% урона за каждый негативный эффект на герое. На себя «Рана» и на врага «Сломанная броня» на 2 раунда." },
  { id: "nature_strike", name: "Стихийный удар", intReq: 4, cooldown: 3, scaleStat: "str", scaleMult: 2.0, effect: "elemental_strike", magic: true, desc: "Урон оружия + 2×СИЛ стихийным уроном (огонь, лёд или кислота). Тратит все стихийные заряды: +3% урона за заряд. Каждый стихийный приём даёт заряд (до 5)." },
  { id: "nature_blast", name: "Стихийный взрыв", intReq: 5, cooldown: 3, scaleStat: "str", scaleMult: 2.2, effect: "elemental_blast", magic: true, desc: "Урон оружия + 2.2×СИЛ магическим стихийным уроном." },
  { id: "nature_cover", name: "Лесной покров", intReq: 4, cooldown: 4, scaleStat: "str", scaleMult: 2.0, effect: "nature_cover", desc: "Барьер на удвоенную СИЛ и +20% сопротивления магии на 2 хода." },
  { id: "nature_awaken", name: "Пробуждение", intReq: 5, cooldown: 4, scaleStat: "str", scaleMult: 2.0, effect: "elemental_pair", magic: true, desc: "Стихийный удар по врагу двумя разными стихиями подряд." },
  { id: "twin_fangs", name: "Парные клыки", intReq: 3, cooldown: 2, scaleStat: "agi", scaleMult: 1.7, effect: "double_attack", desc: "Два обычных удара подряд без дополнительного бонуса; каждый отдельно бросает крит, оглушение и эффекты от удара." },
  { id: "opening_strike", name: "Удар открытия", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 2.4, effect: "first_strike", desc: "Урон оружия + 2.4×ЛОВ; в первые 2 раунда урон приёма удваивается." },
  { id: "venom_chain", name: "Ядовитая цепь", intReq: 3, cooldown: 2, scaleStat: "agi", scaleMult: 1.6, effect: "poison", desc: "Урон оружия + 1.6×ЛОВ и отравление на 3 раунда." },
  { id: "empty_step", name: "Встречный выпад", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 1.5, effect: "counter_thrust", desc: "Урон оружия + 1.5×ЛОВ; если враг атаковал в прошлом раунде — контратака по нему." },
  { id: "hunt_snare", name: "Растяжка", intReq: 3, cooldown: 2, scaleStat: "agi", scaleMult: 1.0, effect: "hunt_snare", desc: "Урон оружия + 1.0×ЛОВ; ставит ловушку на врага." },
  { id: "hunt_cut", name: "Двуручный разрез", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 1.8, effect: "hunt_cut", desc: "Урон оружия + 1.8×ЛОВ; если на враге ловушка — урон ×1.5." },
  { id: "trap_strike", name: "Удар в западню", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 1.6, effect: "trap_strike", desc: "Урон оружия + 1.6×ЛОВ; если на враге ловушка, она срабатывает в ударе, урон ×1.5." },
  { id: "hunt_trap", name: "Охотничий капкан", intReq: 5, cooldown: 4, scaleStat: "agi", scaleMult: 2.0, effect: "hunt_trap", desc: "Урон оружия + 2.0×ЛОВ; ставит ловушку и сразу срабатывает; при ОЗ врага ниже 50% — дважды." },
  { id: "cross_strike", name: "Перекрёстный удар", intReq: 3, cooldown: 2, scaleStat: "agi", scaleMult: 1.4, effect: "cross_strike", desc: "Урон оружия + 1.4×ЛОВ дважды; второй удар — контрудар." },
  { id: "blade_dance", name: "Танец клинков", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 1.2, effect: "blade_dance", desc: "Три удара подряд: урон оружия + 1.2×ЛОВ каждый. В комбо даёт три разных типа: приём, удар и особое." },
  { id: "final_act", name: "Финальный номер", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 1.8, effect: "final_act", desc: "Контрудар: урон оружия + 1.8×ЛОВ, +50% урона; случайный эффект гарантирован." },
  { id: "grand_finale", name: "Коронный выход", intReq: 5, cooldown: 4, scaleStat: "agi", scaleMult: 1.6, effect: "grand_finale", desc: "Три удара подряд: урон оружия + 1.6×ЛОВ; каждый даёт стак комбо и случайный эффект." },
  { id: "counter_lunge", name: "Ответный выпад", intReq: 3, cooldown: 2, scaleStat: "agi", scaleMult: 1.5, effect: "counter_thrust", desc: "Урон оружия + 1.5×ЛОВ; если враг атаковал в прошлом раунде — контрудар." },
  { id: "precise_lunge", name: "Точный выпад", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 1.6, effect: "precise_lunge", desc: "Урон оружия + 1.6×ЛОВ; шанс крита этого удара +20%." },
  { id: "split_blow", name: "Раскол", intReq: 4, cooldown: 3, scaleStat: "agi", scaleMult: 1.5, effect: "split_blow", desc: "Урон оружия + 1.5×ЛОВ; раскол брони −3 на 2 раунда." },
  { id: "master_strike", name: "Удар мастера", intReq: 5, cooldown: 4, scaleStat: "agi", scaleMult: 2.0, effect: "master_strike", desc: "Урон оружия + 2.0×ЛОВ; контрудар с гарантированным критом и раскол брони −3 на 2 раунда." },
  { id: "curse_brand", name: "Печать проклятия", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 2.6, effect: "curse_brand", desc: "Урон оружия + 2.6×ИНТ; проклятие и холод на 3 раунда." },
  { id: "soul_reprise", name: "Реприза души", intReq: 5, cooldown: 4, scaleStat: "int", scaleMult: 3.4, effect: "skill_leech", desc: "Урон оружия + 3.4×ИНТ сквозь броню; лечит на 35% урона и сокращает откат на 2." },
  { id: "warding_word", name: "Слово защиты", intReq: 4, cooldown: 4, scaleStat: "int", scaleMult: 2.0, effect: "full_guard", desc: "Урон оружия + 2.0×ИНТ; полная защита от урона на 2 хода." },
  { id: "scroll_tempest", name: "Буря свитков", intReq: 5, cooldown: 4, scaleStat: "int", scaleMult: 2.8, effect: "create_scroll", desc: "Урон оружия + 2.8×ИНТ; создаёт 2 случайных свитка и сразу применяет один." },
  /* Архимаг: ветки «Стихийный» (горение и лёд), «Ученый» (свитки), «Запретный» (урон себе и негативы). */
  { id: "ice_spike", name: "Ледяной шип", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 2.2, effect: "ice_spike", magic: true, desc: "Урон оружия + 2.2×ИНТ; обморожение на 3 раунда." },
  { id: "fire_wall", name: "Огненная стена", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 1.8, effect: "fire_wall", magic: true, desc: "Урон оружия + 1.8×ИНТ; горение на 3 раунда; полная защита на 1 ход." },
  { id: "elemental_vortex", name: "Стихийный вихрь", intReq: 5, cooldown: 4, scaleStat: "int", scaleMult: 2.6, effect: "elemental_vortex", magic: true, desc: "Урон оружия + 2.6×ИНТ; горение и обморожение на 3 раунда; если враг уже горит и заморожен, урон ×1.3." },
  { id: "flame_line", name: "Пламенная строка", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 2.2, effect: "flame_line", magic: true, desc: "Урон оружия + 2.2×ИНТ; создаёт свиток; если на враге горит, создаёт второй." },
  { id: "grand_scroll", name: "Большой свод", intReq: 5, cooldown: 4, scaleStat: "int", scaleMult: 2.6, effect: "grand_scroll", magic: true, desc: "Урон оружия + 2.6×ИНТ; создаёт 2 свитка и сразу применяет оба." },
  { id: "black_mark", name: "Чёрная метка", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 2.2, effect: "black_mark", magic: true, desc: "Урон оружия + 2.2×ИНТ; проклятие на враге на 2 раунда; кровотечение на герое на 1 раунд." },
  { id: "frost_sacrifice", name: "Ледяная жертва", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 2.4, effect: "frost_sacrifice", magic: true, desc: "Урон оружия + 2.4×ИНТ; обморожение на герое и враге на 2 раунда." },
  { id: "blood_seal", name: "Кровавая печать", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 2.0, effect: "blood_seal", magic: true, desc: "Урон оружия + 2.0×ИНТ; герой теряет 10% макс. ОЗ; кровотечение на враге на 3 раунда." },
  { id: "forbidden_word", name: "Запретное слово", intReq: 5, cooldown: 4, scaleStat: "int", scaleMult: 3.0, effect: "forbidden_word", magic: true, desc: "Урон оружия + 3.0×ИНТ; яд на герое на 2 раунда; на враге проклятие, обморожение и кровотечение на 2 раунда." },
  /* Колдун: ветки «Тёмный отпечаток» (проклятие и холод) и «Живучесть» (лечение от приёмов). */
  { id: "frost_key", name: "Ледяной ключ", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 2.2, effect: "frost_key", magic: true, desc: "Урон оружия + 2.2×ИНТ; обморожение на 2 раунда; если на враге есть проклятие, оно продлевается на 2 раунда." },
  { id: "cursed_gaze", name: "Проклятый взгляд", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 1.8, effect: "cursed_gaze", magic: true, desc: "Урон оружия + 1.8×ИНТ; проклятие на 3 раунда; если враг уже заморожен, урон ×1.3." },
  { id: "abyss_seal", name: "Печать бездны", intReq: 5, cooldown: 4, scaleStat: "int", scaleMult: 3.0, effect: "abyss_seal", magic: true, desc: "Урон оружия + 3.0×ИНТ; проклятие и обморожение на 3 раунда; урон по проклятому врагу ×1.5." },
  { id: "life_thread", name: "Жизненная нить", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 2.4, effect: "life_thread", desc: "Урон оружия + 2.4×ИНТ сквозь броню; лечит 20% урона; при ОЗ ниже 50% лечение удваивается." },
  { id: "last_breath", name: "Последний вздох", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 2.0, effect: "last_breath", desc: "Урон оружия + 2.0×ИНТ; при ОЗ ниже 30% урон ×1.5; лечит 15% урона." },
  { id: "life_harvest", name: "Жатва жизни", intReq: 5, cooldown: 4, scaleStat: "int", scaleMult: 3.0, effect: "life_harvest", desc: "Урон оружия + 3.0×ИНТ сквозь броню; лечит 30% урона; если ОЗ врага ниже 30%, урон ×1.5." },
  /* Кровавый путь (колдун). Эффекты пока не реализованы в бою: приём пока наносит обычный урон. */
  { id: "blood_oath", name: "Клятва крови", intReq: 4, cooldown: 3, scaleStat: "int", scaleMult: 1.5, effect: "blood_oath", desc: "Урон оружия; снимает 25% текущего ОЗ, атака +25% на 3 хода." },
  { id: "blood_veil", name: "Кровяной покров", intReq: 4, cooldown: 4, scaleStat: "int", scaleMult: 2.0, effect: "blood_veil", desc: "Барьер на 2 хода, величина — удвоенный ИНТ. Стоит 5% макс. ОЗ." },
  { id: "pact_call", name: "Призыв пакта", intReq: 4, cooldown: 1, scaleStat: "int", scaleMult: 1.0, effect: "pact_call", desc: "Не тратит концентрацию, даёт 2 концентрации. Стоит 15% макс. ОЗ." },
];

export const WEAPON_TECHNIQUES: Record<string, WeaponSkillDef> = Object.fromEntries([
  ...Object.values(GEAR_BASES)
    .filter((b) => b.weaponSkill)
    .map((b) => [b.weaponSkill!.id, b.weaponSkill!]),
  ...ARCHETYPE_TECHNIQUES.map((s) => [s.id, s]),
  ...NEW_WEAPON_TECHNIQUES.map((s) => [s.id, { ...s }]),
]);

/**
 * Линейки приёмов по моделям. В линейке только приёмы с одним множителем —
 * тем самым, что требуется предмету: клинок на СИЛ не получит приём на ЛОВ.
 */
/** Базы, которые получают линейку своего типа оружия (вид берётся из WEAPON_TYPE_FIX). */
const NEW_POOL_BASE_TYPE: Record<string, WeaponType> = {
  knife: "dagger", dagger: "dagger", start_offknife: "dagger", rapier: "rapier", sword: "sword", staff: "staff", axe: "axe",
  hammer: "hammer", greatsword: "greatsword", greataxe: "greataxe", spear: "spear", warhammer2: "warhammer", wand_ash: "wand",
};

/** Линейки новых приёмов по базам: база получает приёмы своего типа оружия. */
const NEW_POOL_BY_BASE: Record<string, string[]> = Object.fromEntries(
  Object.entries(NEW_POOL_BASE_TYPE).map(([baseId, type]) => [baseId, TECHNIQUES_BY_WEAPON_TYPE[type]]),
);

/** «Отток пакта» с открытым узлом «Отток пакта» (колдун, Кровавый путь): своё описание, без лечения. */
const PACT_DRAIN_BLOOD_DESC =
  "Урон оружия + 3.0×ИНТ: половина сквозь броню, половина магическая. Снимает кровотечение с врага. Своего лечения нет: лечит только «Возврат пакта». Стоит 5% макс. ОЗ.";

/** Описание приёма с учётом открытых узлов героя: у «Оттока пакта» меняется от узла T2 «Кровавого пути». */
export function weaponTechniqueDesc(ws: WeaponSkillDef, ranks?: Record<string, number>): string {
  if (ws.id === "pact_drain" && (ranks?.blood_t2 ?? 0) > 0) return PACT_DRAIN_BLOOD_DESC;
  return ws.desc;
}

export const TECHNIQUE_POOL: Record<string, string[]> = {
  abyss: ["void_reap", "pact_drain", "soul_reprise", "blood_veil"],
  bulwark_mace: ["bulwark_answer", "bulwark_wall", "bulwark_verdict", "wall_shed", "wall_unbreak", "light_advance", "sunlight_enemy", "sunlight_self", "sacred_judgment", "combo_link", "combo_double", "combo_triple", "combo_storm"],
  barbarian_greataxe: ["rage_sweep", "skull_split", "berserk_vortex", "berserk_guard", "giant_strike", "giant_heavy", "giant_stone", "giant_weight", "nature_strike", "nature_blast", "nature_cover", "nature_awaken"],
  assassin_stiletto: ["death_mark", "twin_fangs", "opening_strike", "toxic_strike", "acid_spit", "venom_fog", "deadly_cocktail", "shadow_strike", "precise_strike", "veiled_lunge", "execution_dark", "poison_knife", "dagger_volley", "precise_throw", "blade_storm"],
  duelist_kusarigama: ["shadow_snare", "venom_chain", "empty_step", "hunt_snare", "hunt_cut", "trap_strike", "hunt_trap", "cross_strike", "blade_dance", "final_act", "grand_finale", "counter_lunge", "precise_lunge", "split_blow", "master_strike"],
  duelist_nagamaki: ["nagi_sweep", "hunt_snare", "hunt_cut", "trap_strike", "hunt_trap", "cross_strike", "blade_dance", "final_act", "grand_finale", "counter_lunge", "precise_lunge", "split_blow", "master_strike"],
  warlock_scepter: ["pact_drain", "curse_brand", "soul_reprise", "blood_oath", "pact_call", "frost_key", "cursed_gaze", "abyss_seal", "life_thread", "last_breath", "life_harvest"],
  archmage_censer: ["word_creation", "warding_word", "scroll_tempest", "ice_spike", "fire_wall", "elemental_vortex", "flame_line", "grand_scroll", "black_mark", "frost_sacrifice", "blood_seal", "forbidden_word"],
  ...NEW_POOL_BY_BASE,
};

/**
 * Приёмы, которые может получить предмет: из линейки берутся только те,
 * чей множитель совпадает с характеристикой, которую предмет требует.
 * Если подходящих нет — остаётся родной приём модели.
 */
export function techniquePoolFor(baseId: string, stat: StatKey): string[] {
  const base = GEAR_BASES[baseId];
  if (!base?.weaponSkill) return [];
  const pool = TECHNIQUE_POOL[baseId] ?? [base.weaponSkill.id];
  const fits = pool.filter((id) => WEAPON_TECHNIQUES[id]?.scaleStat === stat);
  return fits.length ? fits : [base.weaponSkill.id];
}

export function weaponSkillFor(item: GearItem | null | undefined): WeaponSkillDef | null {
  if (!item) return null;
  const base = GEAR_BASES[item.baseId] ?? GEAR_BASES.knife;
  const raw = item.skillId && WEAPON_TECHNIQUES[item.skillId]
    ? WEAPON_TECHNIQUES[item.skillId]
    : base.weaponSkill;
  if (!raw) return null;

  /* Посох и волшебная палочка бьют приёмами магией, а не сталью. */
  const magic = weaponTypeOfBase(item) === "staff" || weaponTypeOfBase(item) === "wand";
  return techniqueDefFor(raw, clampGearLevel(item.level), gearAffinity(item), magic);
}

/**
 * Приём для уровня и характеристики: сила, требование ИНТ, описание.
 * Тот же расчёт нужен и приёму оружия, и приёму из дерева навыков (он работает с любым оружием).
 */
export function techniqueDefFor(raw: WeaponSkillDef, level: number, scaleStat: StatKey, magic: boolean): WeaponSkillDef {
  const range: [number, number] =
    scaleStat === "int" ? [2, 4.5] : scaleStat === "str" ? [1.5, 3.5] : [1.5, 2.5];
  const mid = (range[0] + range[1]) / 2;
  const deviation = Math.max(-0.5, Math.min(0.5, raw.scaleMult - mid));
  const baseMult = Number(Math.max(range[0], Math.min(range[1], mid + deviation)).toFixed(1));
  const scaleMult = scaleMultByLevel(baseMult, level);
  const intReq = techniqueIntReq(level, scaleStat);
  const short = STAT_META[scaleStat].short;
  const desc = techniqueDescText(raw, scaleMult, short);
  return { ...raw, level, scaleStat, scaleMult, intReq, desc, magic };
}

/**
 * Описание приёма: «+ N×СТАТ» заменяется на «бонус приёма», а формула пишется с текущим множителем.
 * У двойного удара бонуса приёма нет — текст оставляем как есть.
 */
function techniqueDescText(raw: WeaponSkillDef, scaleMult: number, short: string): string {
  if (raw.effect === "double_attack") return raw.desc;
  const body = raw.desc
    .replace(/\(\+ ?\d+(?:\.\d+)?×(?:ЛОВ|СИЛ|ИНТ)\)/g, "(бонус приёма)")
    .replace(/\+ ?\d+(?:\.\d+)?×(?:ЛОВ|СИЛ|ИНТ)/g, "+ бонус приёма");
  return `${body} Бонус приёма: ${short} × (${short} + ${scaleMult} + бонус навыков) / 2; ${short} не выше 10.`;
}

/** Вид оружия предмета: нужен, чтобы отметить магические приёмы. */
function weaponTypeOfBase(item: GearItem): WeaponType | null {
  const base = GEAR_BASES[item.baseId];
  if (!base) return null;
  if (gearKindOfBase(base) !== "weapon") return null;
  return base.weaponType ?? null;
}

let gearSeq = 100;

export function canTwoHandGrip(item: GearItem): boolean {
  const meta = weaponMetaFor(item);
  if (!meta) return false;
  /* Среднее одноручное оружие можно взять двумя руками; магические посохи и палочки — нет. */
  return meta.hands === 1 && meta.gearClass === "medium" && !meta.magic;
}

export function effectiveHands(item: GearItem): 1 | 2 {
  if (canTwoHandGrip(item) && item.grip === "two") return 2;
  return (GEAR_BASES[item.baseId]?.hands ?? 1) >= 2 ? 2 : 1;
}

/** Оружие не даёт ни здоровья, ни брони, ни уклонения — у него остаётся только урон. */
export function canItemHaveArmor(base: GearBaseDef): boolean {
  return gearKindOfBase(base) !== "weapon";
}

/**
 * Броски параметров предмета: по каждому параметру целое −1, 0 или +1 (разброс от таблицы).
 * Оружие — только урон, поэтому у него нулевые броски. Значение на предмете применяет gearParams.ts.
 */
export function rollItemStatRolls(
  base: GearBaseDef,
  _gearClass: "light" | "medium" | "heavy",
  rng: () => number = Math.random,
): { hp: number; armor: number; evade: number; barrier?: number; regen?: number } {
  const kind = gearKindOfBase(base);
  if (kind === "weapon") return { hp: 0, armor: 0, evade: 0 };
  const roll = () => Math.floor(rng() * 3) - 1;
  return { hp: roll(), armor: roll(), evade: roll(), barrier: roll(), regen: roll() };
}

/** Плоский бонус за каждый уровень, начиная с первого (статическое значение, не масштабируется). */
const LEVEL_FLAT_HP: Partial<Record<ArmorGearClass | "accessory", number>> = { heavy: 3, medium: 1, light: 5, accessory: 3 };
const LEVEL_FLAT_ARMOR: Partial<Record<ArmorGearClass | "accessory", number>> = { heavy: 2, medium: 1, accessory: 1 };
const LEVEL_FLAT_BARRIER: Partial<Record<ArmorGearClass, number>> = { medium: 1, light: 3 };

export function scaledGearStats(item: GearItem) {
  const base = GEAR_BASES[item.baseId] ?? GEAR_BASES.knife;
  const kind = gearKindOfBase(base);
  const m = item.wearMult ?? WEAR_META[item.wear].mult;
  const level = clampGearLevel(item.level);
  /* Урон: база × износ × (1 + 0.5 × уровень) × R; двуручное ×2; хват двумя руками ×1.5.
     Разброс ±10% считается последним — от итогового значения. */
  let dmg: [number, number] | undefined;
  if (kind === "weapon" && base.dmg) {
    let v = base.dmg[0] * m * levelFactor(level, GEAR_STAT_RATE) * (item.dmgMult ?? 1);
    if (base.hands === 2 || base.weaponType === "spear") v *= TWO_HAND_DAMAGE_SCALE;
    if (canTwoHandGrip(item) && item.grip === "two") v *= 1.5;
    dmg = [
      Math.max(1, Math.round(v * (1 - WEAPON_DMG_SPREAD))),
      Math.max(2, Math.round(v * (1 + WEAPON_DMG_SPREAD))),
    ];
  }
  const cls = gearClassFor(item);
  const rolls = item.statRolls ?? rollItemStatRolls(base, cls, () => 0.5);
  const reqStat = gearAffinity(item);
  /* Броня, здоровье, уклонение, барьер и регенерация: таблица типа и слота (gearParams.ts), износ, разброс ±1.
     Оружие не даёт защиту, здоровье, уклонение, барьер и регенерацию — только свойства. */
  const param = (key: GearParamKey) => (kind === "weapon" ? 0 : gearParamValue(key, cls, base.slot, level, rolls[key], m));
  /* Старые плоские бонусы за каждый уровень складываются поверх таблицы; у нулевого параметра их нет. */
  const flatClass = kind === "accessory" ? "accessory" : cls;
  let armor = param("armor");
  if (armor > 0) armor += (LEVEL_FLAT_ARMOR[flatClass] ?? 0) * level;
  let hp = param("hp");
  if (hp > 0) hp += (LEVEL_FLAT_HP[flatClass] ?? 0) * level;
  /* Маг. барьер — только у брони на ИНТ (уклонение у неё тоже по таблице). */
  let barrier = kind === "armor" && reqStat === "int" ? param("barrier") : 0;
  if (barrier > 0) barrier += (LEVEL_FLAT_BARRIER[cls] ?? 0) * level;
  /* Потолок уклонения (лёгкая броня — 7%, средняя — 5%, растёт с уровнем) ограничивает результат, не бросок. */
  const cap = kind === "weapon" ? 0 : evadeCap(cls, level);
  const evadeRaw = param("evade");
  const evadePp = cap ? Math.min(evadeRaw, cap) : evadeRaw;
  const evade = Math.min(0.5, evadePp / 100);
  const regen = kind === "armor" || kind === "accessory" ? param("regen") : 0;
  return { base, kind, dmg, armor, hp, evade, evadePp, barrier, regen, skill: weaponSkillFor(item), level, wearMult: m };
}

/** Золото за исследование: 20 за каждый уровень предмета. */
export const IDENTIFY_GOLD_PER_LEVEL = 20;

/**
 * Сколько Интеллекта реально нужно на исследование: требование предмета минус
 * снижение от «Тайноведа» и легендарной крови. Все проверки обязаны считать
 * через эту функцию — иначе авто-исследование расходится с кнопкой в арсенале.
 */
export function identifyIntReq(item: GearItem, intDiscount = 0): number {
  return Math.max(1, identifyReqs(item).int - Math.max(0, intDiscount));
}

/**
 * Требования исследования предмета: Интеллект растёт с уровнем (1 + уровень, не выше 8),
 * золото — 20 × уровень предмета.
 */
export function identifyReqs(item: GearItem): { int: number; gold: number } {
  const lvl = clampGearLevel(item.level ?? 1);
  return { int: Math.min(8, 1 + lvl), gold: IDENTIFY_GOLD_PER_LEVEL * lvl };
}

/**
 * План кнопки «Исследовать все»: сколько вещей в арсенале не исследовано и сколько
 * золота нужно за те, что Интеллект не открывает. Вещи, доступные по ИНТ, идут бесплатно.
 */
export function identifyAllPlan(player: Player, intDiscount = 0): { count: number; free: number; gold: number } {
  const pending = player.armory.filter((g) => !g.identified);
  let free = 0;
  let gold = 0;
  for (const g of pending) {
    if (player.stats.int >= identifyIntReq(g, intDiscount)) free++;
    else gold += identifyReqs(g).gold;
  }
  return { count: pending.length, free, gold };
}

/** Разброс урона конкретного клинка: узкий (3–5) или размашистый (2–7). */
/** Случайный разброс параметров брони и украшений: −10% … +10%. */
export function rollStatSpread(rng: () => number = Math.random): number {
  return Number((0.9 + rng() * 0.2).toFixed(2));
}

/**
 * Множитель состояния предмета:
 * изношенное 0.75 (0.70–0.80), ношенное 1.0 (0.90–1.10), новое 1.25 (1.30–1.35).
 */
export function rollWearMult(wear: WearTier, rng: () => number = Math.random): number {
  const range = WEAR_RANGE[wear];
  return Number((range.lo + rng() * (range.hi - range.lo)).toFixed(3));
}

/* ─────────────  ОЧКИ ПОЛЕЗНОСТИ И ЦЕНА  ───────────── */

/** Золота за одно очко полезности. */
export const GEAR_POINT_GOLD = 3;

/**
 * Веса очков полезности. Очки считаются по фактическим значениям предмета,
 * поэтому уровень, состояние и качество входят в цену сами.
 */
export const GEAR_POINT_WEIGHTS = {
  /** за единицу среднего урона */
  damage: 1,
  /** за единицу брони */
  armor: 2,
  /** за единицу здоровья */
  hp: 0.3,
  /** за 1% уклонения */
  evade: 3,
  /** за эффект или свойство на 1 уровне; дальше растёт вместе со значением эффекта */
  effect: 5,
  /** приём оружия: база + за масштаб − за откат, но не ниже минимума */
  techniqueBase: 8,
  techniqueScale: 3,
  techniqueCooldown: 1.5,
  techniqueMin: 3,
  /** приём брони */
  armorSkill: 6,
  /** эпический приём */
  epicSkill: 20,
  /** пассивка архетипа */
  passive: 15,
  /** легендарная пассивка */
  legendaryPassive: 25,
} as const;

/** Очки полезности по частям предмета. */
export interface GearPointParts {
  damage: number;
  armor: number;
  hp: number;
  evade: number;
  barrier: number;
  effects: number;
  technique: number;
  armorSkill: number;
  epicSkill: number;
  passive: number;
  legendaryPassive: number;
}

/** Очки эффекта: класс × (значение на уровне предмета / значение на 1 уровне). */
function effectPoints(id: GearEffectId, level: number): number {
  const w = GEAR_POINT_WEIGHTS.effect;
  const def = GEAR_EFFECT_BASE[id];
  if (!def || def.value <= 0) return w;
  const p = def.precision ?? 1;
  return w * (scaleByLevel(def.value, level, p) / scaleByLevel(def.value, 1, p));
}

/** Разбивка очков полезности по частям предмета. */
export function gearPointParts(item: GearItem): GearPointParts {
  const w = GEAR_POINT_WEIGHTS;
  const s = scaledGearStats(item);
  const level = item.level ?? 1;
  const skill = weaponSkillFor(item);
  const damage = s.dmg ? (s.dmg[0] + s.dmg[1]) / 2 : 0;
  return {
    damage: w.damage * damage,
    armor: w.armor * (s.armor ?? 0),
    hp: w.hp * (s.hp ?? 0),
    evade: w.evade * (s.evadePp ?? 0),
    /* Маг. барьер стоит как здоровье: тот же вес за единицу. */
    barrier: w.hp * (s.barrier ?? 0),
    effects: (item.effects ?? []).reduce((sum, id) => sum + effectPoints(id, level), 0),
    technique: skill
      ? Math.max(w.techniqueMin, w.techniqueBase + w.techniqueScale * skill.scaleMult - w.techniqueCooldown * skill.cooldown)
      : 0,
    armorSkill: item.armorSkill ? w.armorSkill : 0,
    epicSkill: item.epicSkill ? w.epicSkill : 0,
    passive: item.passive ? w.passive : 0,
    legendaryPassive: item.legendaryPassive ? w.legendaryPassive : 0,
  };
}

/** Итог очков полезности предмета. */
export function gearUtilityPoints(item: GearItem): number {
  return Object.values(gearPointParts(item)).reduce((a, b) => a + b, 0);
}

/** Покупка: очки × золото за очко, округлено до 5, не ниже 20. */
export function gearBuyPrice(item: GearItem): number {
  return Math.max(20, Math.round((gearUtilityPoints(item) * GEAR_POINT_GOLD) / 5) * 5);
}

/** Продажа: 45% от цены покупки, не ниже 10. */
export function gearSellPrice(item: GearItem): number {
  return Math.max(10, Math.round((gearUtilityPoints(item) * GEAR_POINT_GOLD * 0.45) / 5) * 5);
}


const ALL_EPIC_IDS = Object.keys(EPIC_SKILLS) as EpicSkillId[];
const ALL_LEG_IDS = Object.keys(LEGENDARY_PASSIVES) as LegendaryPassiveId[];

/**
 * Свойство дополнительного хода — только у эпических и легендарных предметов
 * с 5 уровня: «Ускорение» не должно появляться на обычной вещи.
 */
export function canRollExtraAp(rarity: RarityTier, level: number): boolean {
  return (rarity === "epic" || rarity === "legendary") && (level ?? 1) >= EXTRA_AP_MIN_LEVEL;
}

/**
 * Ролл качества по весам. Нулевой вес означает «не может выпасть никогда»,
 * поэтому такие ступени пропускаются: иначе при rng() === 0 вычитание нуля
 * не сдвигало бы бросок и возвращалась запрещённая ступень.
 */
export function rollRarity(
  weights: Record<RarityTier, number>,
  rng: () => number = Math.random,
): RarityTier {
  const order: RarityTier[] = ["legendary", "epic", "rare", "common"];
  const total = order.reduce((s, tier) => s + Math.max(0, weights[tier] ?? 0), 0);
  if (total <= 0) return "common";
  let r = rng() * total;
  for (const tier of order) {
    const w = Math.max(0, weights[tier] ?? 0);
    if (w <= 0) continue;
    r -= w;
    if (r <= 0) return tier;
  }
  return "common";
}

export function createGearItem(opts: {
  baseId: string;
  wear?: WearTier;
  rarity?: RarityTier;
  identified?: boolean;
  floor?: number;
  level?: number;
  rarityWeights?: Record<RarityTier, number>;
  skillId?: string;
  rng?: () => number;
}): GearItem {
  const rng = opts.rng ?? Math.random;
  const base = GEAR_BASES[opts.baseId] ?? GEAR_BASES.knife;

  const wear: WearTier =
    opts.wear ??
    (() => {
      const r = rng();
      if (r < 0.32) return "battered";
      if (r < 0.76) return "worn";
      return "new";
    })();

  /* Веса обязательны: без них предмет идёт как из сундука. */
  const rarity: RarityTier = opts.rarity ?? rollRarity(opts.rarityWeights ?? CHEST_RARITY_WEIGHTS, rng);
  const gearClass: "light" | "medium" | "heavy" =
    base.gearClass ?? (["plate", "shield_tower", "greathelm"].includes(base.id) ? "heavy" : "medium");

  /* Характеристика назначения важнее веса: лёгкий нож получает ловкие свойства. */
  const reqStat = base.stat ?? (gearClass === "heavy" ? "str" : gearClass === "light" ? "int" : "agi");

  const itemLevelForAp = opts.level ?? base.level ?? 1;
  const legacyPool = ALL_LEG_IDS.filter((id) => id !== "time_weaver" || itemLevelForAp >= 3);
  const legacyPassive: LegendaryPassiveId | undefined =
    rarity === "legendary" ? pick(legacyPool, rng) : undefined;

  /* Множитель состояния: изношенное 0.75±0.05, ношенное 1.0±0.10, новое 1.25±0.05…0.10 */
  const wearMult = rollWearMult(wear, rng);
  /* Множитель урона R: только у оружия, от 1 до 1.5. */
  const dmgMult = base.dmg ? Number((WEAPON_DMG_MULT_MIN + rng() * (WEAPON_DMG_MULT_MAX - WEAPON_DMG_MULT_MIN)).toFixed(3)) : undefined;
  const statRolls = rollItemStatRolls(base, gearClass, rng);

  /* Свойства по типу предмета: оружие — пул вида клинка, броня — пул веса,
     аксессуары — пул требуемой характеристики (и всегда хотя бы одно свойство).
     Редкость добавляет свойства: обычное — базовый набор, редкое +1, эпическое и легендарное +2. */
  const kind = gearKindOfBase(base);
  const weaponType = kind === "weapon" ? base.weaponType ?? "sword" : undefined;
  const pool = effectPoolForGear({
    kind,
    slot: base.slot,
    weaponType,
    gearClass,
    stat: reqStat,
    requiresNothing: base.noReq === true,
    archetype: base.archetype,
    setId: base.set ?? null,
  }).filter((id) => id !== "ap" || canRollExtraAp(rarity, itemLevelForAp));
  const effects: GearEffectId[] = [];
  const effectCount = Math.min(pool.length, effectCountForGear({ kind, rarity, weaponType, stat: reqStat }));
  const rest = [...pool];
  for (let i = 0; i < effectCount && rest.length; i++) {
    effects.push(rest.splice(Math.floor(rng() * rest.length), 1)[0]);
  }

  /* Приём есть у каждой модели оружия; в линейку попадают только приёмы «своей» характеристики. */
  const techniquePool = techniquePoolFor(base.id, reqStat);
  const hasTechnique = techniquePool.length > 0;
  let epicSkill: EpicSkillId | undefined;

  if ((rarity === "epic" || rarity === "legendary") && hasTechnique) {
    /* Эпический и легендарный предмет получают боевой приём вдобавок к свойствам.
       Как и обычный приём, он берётся только из «своей» характеристики. */
    const epicPool = ALL_EPIC_IDS.filter((id) => EPIC_SKILLS[id].scaleStat === reqStat);
    const epicChoices = epicPool.length ? epicPool : ALL_EPIC_IDS;
    if (rarity === "legendary" || rng() < 0.5) {
      epicSkill = base.preferredEpic && epicChoices.includes(base.preferredEpic) && rng() < 0.6
        ? base.preferredEpic
        : pick(epicChoices, rng);
    }
  }

  const passivePool = passivePoolFor(reqStat, base.archetype).filter((id) => id !== "assassin_shadow" || itemLevelForAp >= 3);
  const passive: GearPassiveId | undefined =
    rarity === "legendary"
      ? base.archetype && (archetypePassive(base.archetype) !== "assassin_shadow" || itemLevelForAp >= 3)
        ? archetypePassive(base.archetype)
        : pick(passivePool.length ? passivePool : passivePoolFor(reqStat), rng)
      : undefined;

  const effectRolls: Partial<Record<GearEffectId, number>> = {};
  for (const id of effects) effectRolls[id] = rollEffectBase(id, rng);

  /* Последний бросок: остальные выпадения не меняются. */
  const armorQuality = rng();
  return {
    uid: `g_${Date.now().toString(36)}_${++gearSeq}_${rng().toString(36).slice(2, 8)}`,
    wearMult,
    effects,
    effectRolls,
    statRolls,
    armorQuality,
    passive,
    baseId: base.id,
    kind,
    weaponType,
    slot: base.slot,
    /* Потолок уровня предмета — 10; выше не бывает ни у покупки, ни у находки. */
    level: clampGearLevel(opts.level ?? base.level ?? 1),
    gearClass: base.gearClass ?? "medium",
    wear,
    rarity,
    identified: opts.identified ?? false,
    dmgMult,
    statMult: rollStatSpread(rng),
    skillId: base.weaponSkill
      ? opts.skillId && techniquePool.includes(opts.skillId)
        ? opts.skillId
        : pick(techniquePool, rng)
      : undefined,
    epicSkill,
    /* Приём брони: у предмета с приёмом оружия его нет, у остальных — по редкости. */
    armorSkill: base.weaponSkill ? undefined : rollArmorSkill(rarity, gearClass, reqStat, base.noReq === true, rng),
    legendaryPassive: legacyPassive,
  };
}

/** Детерминированный RNG для миграции старых сохранений. */
function seededRng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Переводит старый предмет на новый набор характеристик и свойств. */
export function migrateGearItem(source: GearItem): GearItem {
  /* Переименованные базы и пассивы переводим до любого поиска по baseId. */
  const item: GearItem = {
    ...source,
    baseId: migrateLegacyId(source.baseId),
    passive: source.passive ? (migrateLegacyId(source.passive) as GearItem["passive"]) : source.passive,
  };
  const base = GEAR_BASES[item.baseId] ?? GEAR_BASES.knife;
  const gearClass = base.gearClass ?? item.gearClass ?? "medium";
  const kind = gearKindOfBase(base);
  const weaponType = kind === "weapon" ? base.weaponType ?? "sword" : undefined;
  const rng = seededRng(item.uid || item.baseId);
  const statRolls = item.statRolls ?? rollItemStatRolls(base, gearClass, rng);
  const reqStat = base.stat ?? gearAffinity(item);
  /* Приём старого сохранения мог остаться от чужой характеристики — переводим на свою. */
  const techniquePool = techniquePoolFor(base.id, reqStat);
  const skillId = techniquePool.length
    ? (item.skillId && techniquePool.includes(item.skillId) ? item.skillId : pick(techniquePool, rng))
    : item.skillId;
  const slot = base.slot ?? item.slot;
  const pool = effectPoolForGear({
    kind,
    slot,
    weaponType,
    gearClass,
    stat: reqStat,
    requiresNothing: base.noReq === true,
    archetype: base.archetype,
    setId: base.set ?? null,
  }).filter((id) => id !== "ap" || canRollExtraAp(item.rarity ?? "common", item.level ?? 1));
  /* Свойство, запрещённое для слота, заменяется случайным из пула сета или характеристики. */
  const effects: GearEffectId[] = [];
  for (const id of item.effects ?? []) {
    if (ACTIVE_GEAR_EFFECTS.includes(id) && !effectExcludedFor(id, kind, slot) && !effects.includes(id)) effects.push(id);
  }
  /* Старые предметы догоняют новый минимум свойств: аксессуар — одно, копьё и посох — два. */
  const minEffects = effectCountForGear({
    kind,
    rarity: item.rarity ?? "common",
    weaponType,
    stat: reqStat,
  });
  /* «Ускорение» на неподходящей вещи снимаем: оно больше не выпадает ниже эпики 5 уровня. */
  const allowedEffects = effects.filter((id) => id !== "ap" || canRollExtraAp(item.rarity ?? "common", item.level ?? 1));
  effects.length = 0;
  effects.push(...allowedEffects);
  const legacyCount = Math.max((item.effects ?? []).length + (item.rareAffix ? 1 : 0), minEffects);
  while (effects.length < Math.min(4, legacyCount)) {
    const avail = pool.filter((id) => !effects.includes(id));
    if (!avail.length) break;
    effects.push(avail[Math.floor(rng() * avail.length)]);
  }
  const effectRolls: Partial<Record<GearEffectId, number>> = { ...(item.effectRolls ?? {}) };
  for (const id of Object.keys(effectRolls) as GearEffectId[]) {
    if (!effects.includes(id)) delete effectRolls[id];
  }
  for (const id of effects) {
    if (effectRolls[id] == null) effectRolls[id] = rollEffectBase(id, rng);
  }
  return {
    ...item,
    kind,
    weaponType,
    skillId,
    slot: base.slot ?? item.slot,
    gearClass,
    statRolls,
    armorQuality: item.armorQuality ?? seededRng(`${item.uid || item.baseId}:armor`)(),
    effects,
    effectRolls,
    rareAffix: undefined,
  };
}

/**
 * Ассортимент лавки: только предметы уровня ≤ уровня лавки.
 * Изношенность и редкость берутся из таблиц уровня лавки.
 * Уровень 1: изношенность 5/25/70, редкость 80/15/5/0.
 * Уровень 10: изношенность 40/60/0, редкость 40/25/20/15.
 */
export const SHOP_OFFERS_PER_SLOT = 6;

/** Шанс, что каждая позиция витрины выходит уровня лавки. База при этом любая не выше уровня лавки. */
export const SHOP_LEVEL_OFFER_CHANCE = 0.15;

/**
 * Ассортимент лавки: не меньше 6 вариантов на каждый слот, только уровни ≤ уровня лавки.
 * Каждый вызов заново выбирает модели, изношенность, редкость и свойства — не перемешивает старый список.
 */
export function rollShopStock(shopLevel: number, floor = 1, rng: () => number = Math.random): GearItem[] {
  const lvl = Math.max(1, Math.min(SHOP_MAX_LEVEL, shopLevel));
  const pool = Object.values(GEAR_BASES).filter((b) => (b.level ?? 1) <= lvl);
  const wearTable = shopWearTable(lvl);
  const rarityTable = shopRarityTable(lvl);
  const bySlot = new Map<Slot, GearBaseDef[]>();
  for (const b of pool) {
    const list = bySlot.get(b.slot) ?? [];
    list.push(b);
    bySlot.set(b.slot, list);
  }
  const out: GearItem[] = [];
  for (const list of bySlot.values()) {
    const shuffled = [...list];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    for (let i = 0; i < SHOP_OFFERS_PER_SLOT; i++) {
      const b = shuffled[i % shuffled.length];
      if (!b) continue;
      /* Как в подземелье: уровень предмета может быть выше уровня базы. */
      const atShopLevel = rng() < SHOP_LEVEL_OFFER_CHANCE;
      out.push(createGearItem({
        baseId: b.id,
        level: atShopLevel ? lvl : b.level ?? 1,
        wear: rollFromTable(wearTable, rng),
        rarityWeights: rarityTable,
        floor: Math.max(1, floor),
        identified: false,
        rng,
      }));
    }
  }
  // Порядок витрины случайный.
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ─────────────  СЛОТЫ СНАРЯЖЕНИЯ: руки, броня, кольца  ───────────── */

export function slotsForItem(item: GearItem): Slot[] {
  const base = GEAR_BASES[item.baseId];
  if (!base) return [item.slot];
  const kind = gearKindOfBase(base);
  if (kind !== "weapon") return base.altSlots ?? [base.slot];
  const meta = weaponMetaFor(item);
  if (!meta) return [base.slot];
  /* Двуручное оружие — только правая рука, одноручное «в любую руку» — обе. */
  if (meta.hands === 2) return ["mainHand"];
  return meta.hand === "either" ? ["mainHand", "offHand"] : ["mainHand"];
}

export interface EquipResult {
  player: Player;
  /** Человекочитаемое примечание: что было вытеснено. */
  note?: string;
}

/**
 * Надеть предмет. Учитывает двуручное оружие (занимает обе руки),
 * парное оружие, щиты и два слота под кольца.
 */
export function equipItem(player: Player, uid: string, slot: Slot, grip?: "one" | "two"): EquipResult {
  const item = player.armory.find((g) => g.uid === uid);
  if (!item) return { player, note: "Предмет не найден в арсенале." };

  if (!canWear(item, player)) {
    return { player, note: wearRequirementNote(item, player) };
  }

  const allowed = slotsForItem(item);
  if (!allowed.includes(slot)) return { player, note: "Этот предмет не влезет в этот слот." };

  const base = GEAR_BASES[item.baseId];
  const byUid = new Map(player.armory.map((g) => [g.uid, g]));
  const equip: Record<Slot, string | null> = { ...player.equip };
  let armory = player.armory;
  let note: string | undefined;

  /* Среднее оружие можно взять двумя руками: левая рука освобождается, урон ×1.5. */
  if (slot === "mainHand" && canTwoHandGrip(item)) {
    const nextGrip = grip ?? item.grip ?? "one";
    armory = player.armory.map((g) => (g.uid === uid ? { ...g, grip: nextGrip } : g));
    if (nextGrip === "two" && equip.offHand) {
      note = `Левая рука освобождена: ${base?.name ?? "оружие"} взято двумя руками.`;
      equip.offHand = null;
    }
  }

  /* Двуручное оружие вытесняет левую руку. */
  if (slot === "mainHand" && base?.hands === 2 && equip.offHand) {
    const off = equip.offHand ? byUid.get(equip.offHand) : null;
    note = `Левая рука освобождена: двуручник вытесняет ${off ? GEAR_BASES[off.baseId]?.name ?? "предмет" : "щит"}.`;
    equip.offHand = null;
  }
  /* Вторая рука вытесняет двуручное оружие или требует сменить хват. */
  if (slot === "offHand" && equip.mainHand) {
    const main = byUid.get(equip.mainHand);
    if (main && canTwoHandGrip(main) && main.grip === "two") {
      return { player, note: "Правая рука держит оружие двумя руками. Смените хват на одноручный, чтобы занять левую руку." };
    }
    if (main && GEAR_BASES[main.baseId]?.hands === 2) {
      note = `Двуручник снят в пользу ${base?.name ?? "предмета"} во второй руке.`;
      equip.mainHand = null;
    }
  }

  (Object.keys(equip) as Slot[]).forEach((s) => {
    if (equip[s] === uid) equip[s] = null;
  });
  equip[slot] = uid;

  /* Здоровье подрезает вызывающая сторона: в контенте нет derived, чтобы не было цикла импортов. */
  return { player: { ...player, armory, equip }, note };
}

export function unequipSlot(player: Player, slot: Slot): Player {
  if (!player.equip[slot]) return player;
  return { ...player, equip: { ...player.equip, [slot]: null } };
}

/* ─────────────  РАСХОДНИКИ, СВИТКИ И РЕАГЕНТЫ (БЕЗ МАНЫ)  ───────────── */

export type ItemKind = "potion" | "scroll" | "reagent" | "throwable" | "special";

export type ReagentCat = "mineral" | "plant" | "cloth" | "monster";

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  desc: string;
  price?: number;
  /** Категория реагента: в магазине реагенты идут отдельным отделом. */
  reagentCat?: ReagentCat;
  /** Уровень припаса = минимальный этаж, с которого он выпадает. */
  level?: number;
  minFloor?: number;
  use?: {
    type:
      | "heal" | "damage" | "cleanse" | "rage" | "flee" | "chill" | "sunder_damage"
      | "throw" | "poison" | "smoke" | "explosion" | "fear"
      | "terror" | "stun_enemy" | "acid" | "stone"
      | "scroll_creation" | "resist" | "vamp" | "sure_hit"
      | "bleed" | "blight" | "wither" | "buff_break" | "oil" | "immunity"
      | "burn_flask" | "crystal_freeze" | "seal_moves"
      | "stamina" | "antidote"
      | "special_kit" | "special_lockpick" | "special_map" | "special_water" | "special_torch" | "special_food";
    power?: number;
    /** Сколько ударов действует эффект (для похищения жизни). */
    hits?: number;
    /** Эликсиры: сила ярости за каждые 10% недостающего ОЗ (в процентах). */
    rageStep?: number;
    /** Эликсиры вампиризма: вид урона, который возвращает здоровье. */
    vampKind?: "phys" | "magic";
    /** Масла: сколько раундов смазка держится на клинке. */
    coat?: number;
    /** Масло льда: доля снижения атак врага. */
    cut?: number;
    scale?: number;
    /** Характеристика масштабирования: зелья без множителя, урон зелий и свитки — ИНТ, метательное — ЛОВ. */
    scaleStat?: StatKey;
    intReq?: number;
    fleeRate?: number;
    rounds?: number;
    /** Против какого рода существ усилен эффект. */
    vs?: MonsterRace;
    /** Стихия урона: уязвимости и иммунитеты рода считаются по ней. */
    element?: DamageElement;
    /** Вид масла: какой урон получают удары смазанным оружием. */
    oil?: OilKind;
    /** Какой негативный эффект снимает иммунитет зелья. */
    effect?: ImmunityEffect;
    /** Зелье-противоядие: какие негативные эффекты снимает (для типа antidote). */
    effects?: ImmunityEffect[];
    /** Снимает все негативные эффекты героя. */
    cleanseAll?: boolean;
    /** Шанс (0–1), что накладываемый из effects эффект не подействует. */
    resist?: number;
  };
}

const I = (d: ItemDef) => d;

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(
  [
    /* зелья и расходники */
    I({ id: "potion_s", name: "Малое зелье лечения", kind: "potion", price: 30, use: { type: "heal", power: 30 }, desc: "Восстанавливает 30 здоровья." }),
    I({ id: "potion_m", name: "Зелье лечения", kind: "potion", price: 65, use: { type: "heal", power: 80 }, desc: "Восстанавливает 80 здоровья." }),
    I({ id: "potion_l", name: "Большое зелье лечения", kind: "potion", price: 100, use: { type: "heal", power: 160 }, desc: "Восстанавливает 160 здоровья." }),
    I({ id: "potion_xl", name: "Великое зелье лечения", kind: "potion", price: 135, use: { type: "heal", power: 320 }, desc: "Восстанавливает 320 здоровья." }),
    I({ id: "stamina_s", name: "Малое зелье выносливости", kind: "potion", price: 60, use: { type: "stamina", power: 30 }, desc: "Восстанавливает 30 выносливости. Можно выпить один раз в ход." }),
    I({ id: "stamina_m", name: "Среднее зелье выносливости", kind: "potion", price: 90, use: { type: "stamina", power: 60 }, desc: "Восстанавливает 60 выносливости. Можно выпить один раз в ход." }),
    I({ id: "stamina_l", name: "Большое зелье выносливости", kind: "potion", price: 120, use: { type: "stamina", power: 90 }, desc: "Восстанавливает 90 выносливости. Можно выпить один раз в ход." }),
    I({ id: "antidote", name: "Горечь полыни", kind: "potion", price: 30, use: { type: "antidote", power: 5, effects: ["poison", "curse"] }, desc: "Возвращает 5 здоровья и снимает яд и проклятье." }),
    I({ id: "antidote_poison", name: "Зелье от яда", kind: "potion", price: 50, use: { type: "antidote", effects: ["poison"], resist: 0.3, rounds: 1 }, desc: "Снимает яд. На 1 раунд яд не накладывается с шансом 30%." }),
    I({ id: "antidote_fear", name: "Зелье от страха", kind: "potion", price: 50, use: { type: "antidote", effects: ["fear"], resist: 0.3, rounds: 1 }, desc: "Снимает страх. На 1 раунд страх не накладывается с шансом 30%." }),
    I({ id: "antidote_curse", name: "Зелье от проклятья", kind: "potion", price: 50, use: { type: "antidote", effects: ["curse"], resist: 0.3, rounds: 1 }, desc: "Снимает проклятье. На 1 раунд проклятье не накладывается с шансом 30%." }),
    I({ id: "antidote_full", name: "Зелье очищения", kind: "potion", price: 150, use: { type: "antidote", cleanseAll: true }, desc: "Снимает все негативные эффекты." }),
    /* оружейные расходники не требуют Интеллекта */
    I({ id: "throwing_knife", name: "Метательный кинжал", kind: "throwable", price: 28, use: { type: "throw", power: 10, scale: 1.5, scaleStat: "agi" }, desc: "Быстрый бросок: 15 + 2×ЛОВ физического урона." }),
    I({ id: "poison_dart", name: "Отравленный дротик", kind: "throwable", price: 48, use: { type: "poison", power: 5, scale: 1, scaleStat: "agi", rounds: 3 }, desc: "Прокалывает кожу и травит живую цель 3 раунда. Нежить, конструкты и призраки невосприимчивы." }),
    I({ id: "smoke_bomb", name: "Дымовая бомба", kind: "throwable", price: 78, use: { type: "smoke", rounds: 2 }, desc: "Густой дым не даёт врагу попасть по тебе в следующие 2 атаки. Это не побег." }),
    I({ id: "blast_bomb", name: "Взрывная бомба", kind: "throwable", price: 95, use: { type: "explosion", power: 24, scale: 1.5, scaleStat: "agi" }, desc: "Взрыв наносит 15 + 2×ЛОВ урона, игнорируя броню." }),
    I({ id: "fear_vial", name: "Зелье ужаса", kind: "potion", price: 70, use: { type: "fear", rounds: 2 }, desc: "Живая цель 2 хода автоматически держит защиту. Нежить, конструкты и призраки страха не знают." }),
    /* свитки (требуют Интеллект) */
    I({ id: "scroll_spark", name: "Свиток искры", kind: "scroll", price: 60, use: { type: "damage", power: 16, scale: 3, scaleStat: "int", intReq: 2, element: "fire" }, desc: "10 + 2×ИНТ урона. Короткая формула поджога; чтение требует ИНТ 2." }),
    I({ id: "scroll_fire", name: "Свиток огня", kind: "scroll", price: 85, use: { type: "damage", power: 24, scale: 4, scaleStat: "int", intReq: 3, element: "fire" }, desc: "10 + 2×ИНТ урона. Буквы в нём дописаны от руки, спеша; чтение требует ИНТ 3." }),
    I({ id: "scroll_heal", name: "Свиток исцеления", kind: "scroll", price: 90, use: { type: "heal", power: 32, intReq: 3 }, desc: "32 здоровья и снимает кровотечение. Чтение требует ИНТ 3." }),
    I({ id: "scroll_shadow", name: "Свиток тени", kind: "scroll", price: 155, use: { type: "flee", fleeRate: 0, intReq: 4 }, desc: "Тень не теряет добычу — уносит из боя без потерь." }),
    I({ id: "scroll_frost", name: "Свиток ледяных оков", kind: "scroll", price: 135, use: { type: "chill", power: 20, scale: 3, scaleStat: "int", intReq: 5, rounds: 3, element: "ice" }, desc: "10 + 2×ИНТ урона и обморожение на 3 раунда: лечение −50% и периодический урон. Чтение требует ИНТ 5." }),
    I({ id: "scroll_bolt", name: "Свиток молнии", kind: "scroll", price: 175, use: { type: "sunder_damage", power: 38, scale: 5, scaleStat: "int", intReq: 6 }, desc: "10 + 2×ИНТ урона сквозь броню и раскол защиты (−2 брони). Чтение требует ИНТ 6." }),
    /* реагенты */
    I({ id: "moss", name: "Кровавый мох", kind: "reagent", reagentCat: "plant", price: 28, desc: "Растёт на том, что не похоронили." }),
    I({ id: "bone", name: "Костяная пыль", kind: "reagent", reagentCat: "monster", price: 28, desc: "Растёртые ошмётки чьего-то упрямства." }),
    I({ id: "fire", name: "Огненный гриб", kind: "reagent", reagentCat: "plant", price: 34, desc: "Тёплый на ощупь даже в холодной ладони." }),
    I({ id: "tear", name: "Слеза банши", kind: "reagent", reagentCat: "monster", price: 65, desc: "Собрана в полночь. Не высыхает." }),
    ...EXTRA_ITEMS,
    /* Эликсиры: срок и сопротивление по списку магазина. Сопротивление — шанс, что эффект не наложится. */
    I({ id: "elixir_antidote_weak", name: "Слабый эликсир противоядия", kind: "potion", price: 35, level: 1, use: { type: "resist", effects: ["poison"], resist: 0.25, rounds: 1 }, desc: "На раунд: 25% сопротивления яду." }),
    I({ id: "elixir_fire_weak", name: "Слабый эликсир огнестойкости", kind: "potion", price: 35, level: 1, use: { type: "resist", effects: ["burn"], resist: 0.25, rounds: 1 }, desc: "На раунд: 25% сопротивления горению." }),
    I({ id: "elixir_rage_weak", name: "Слабый эликсир ярости", kind: "potion", price: 60, level: 3, use: { type: "rage", rounds: 3, rageStep: 5 }, desc: "На 3 раунда: +5% урона за каждые 10% недостающего здоровья." }),
    I({ id: "elixir_courage_weak", name: "Слабый эликсир отваги", kind: "potion", price: 45, level: 3, use: { type: "resist", effects: ["fear"], resist: 0.3, rounds: 1 }, desc: "На раунд: 30% сопротивления страху." }),
    I({ id: "elixir_skin_weak", name: "Слабый эликсир каменной кожи", kind: "potion", price: 70, level: 3, use: { type: "stone", power: 0.1, rounds: 3 }, desc: "На 3 раунда: входящий урон −10%." }),
    I({ id: "elixir_vamp", name: "Эликсир вампира", kind: "potion", price: 85, level: 4, use: { type: "vamp", power: 25, rounds: 3, vampKind: "phys" }, desc: "На 3 раунда: 25% урона оружием возвращается здоровьем." }),
    I({ id: "elixir_spirit", name: "Эликсир духа", kind: "potion", price: 85, level: 4, use: { type: "vamp", power: 25, rounds: 3, vampKind: "magic" }, desc: "На 3 раунда: 25% магического урона возвращается здоровьем." }),
    I({ id: "elixir_accuracy", name: "Эликсир точности", kind: "potion", price: 130, level: 5, use: { type: "sure_hit", rounds: 1 }, desc: "На ход: атака героя не промахивается." }),
    I({ id: "elixir_antidote", name: "Эликсир противоядия", kind: "potion", price: 60, level: 5, use: { type: "resist", effects: ["poison"], resist: 0.5, rounds: 1 }, desc: "На раунд: 50% сопротивления яду." }),
    I({ id: "elixir_fire", name: "Эликсир огнестойкости", kind: "potion", price: 60, level: 5, use: { type: "resist", effects: ["burn"], resist: 0.5, rounds: 1 }, desc: "На раунд: 50% сопротивления горению." }),
    I({ id: "elixir_skin", name: "Эликсир каменной кожи", kind: "potion", price: 130, level: 6, use: { type: "stone", power: 0.2, rounds: 3 }, desc: "На 3 раунда: входящий урон −20%." }),
    I({ id: "elixir_cold", name: "Эликсир от холода", kind: "potion", price: 60, level: 6, use: { type: "resist", effects: ["chill"], resist: 0.5, rounds: 1 }, desc: "На раунд: 50% сопротивления льду." }),
    I({ id: "elixir_courage", name: "Эликсир от отваги", kind: "potion", price: 60, level: 6, use: { type: "resist", effects: ["fear"], resist: 0.5, rounds: 1 }, desc: "На раунд: 50% сопротивления страху." }),
    I({ id: "elixir_antidote_great", name: "Большой эликсир противоядия", kind: "potion", price: 135, level: 7, use: { type: "resist", effects: ["poison"], resist: 1, rounds: 1 }, desc: "На раунд: 100% сопротивления яду." }),
    I({ id: "elixir_fire_great", name: "Большой эликсир огнестойкости", kind: "potion", price: 135, level: 7, use: { type: "resist", effects: ["burn"], resist: 1, rounds: 1 }, desc: "На раунд: 100% сопротивления горению." }),
    I({ id: "elixir_cold_great", name: "Большой эликсир от холода", kind: "potion", price: 135, level: 7, use: { type: "resist", effects: ["chill"], resist: 1, rounds: 1 }, desc: "На раунд: 100% сопротивления льду." }),
    I({ id: "elixir_courage_great", name: "Большой эликсир отваги", kind: "potion", price: 135, level: 7, use: { type: "resist", effects: ["fear"], resist: 1, rounds: 1 }, desc: "На раунд: 100% сопротивления страху." }),
    I({ id: "elixir_rage", name: "Эликсир ярости", kind: "potion", price: 135, level: 8, use: { type: "rage", rounds: 3, rageStep: 12 }, desc: "На 3 раунда: +12% урона за каждые 10% недостающего здоровья." }),
    I({ id: "elixir_vamp_great", name: "Большой эликсир вампира", kind: "potion", price: 185, level: 8, use: { type: "vamp", power: 45, rounds: 3, vampKind: "phys" }, desc: "На 3 раунда: 45% урона оружием возвращается здоровьем." }),
    I({ id: "elixir_spirit_great", name: "Большой эликсир духа", kind: "potion", price: 185, level: 8, use: { type: "vamp", power: 45, rounds: 3, vampKind: "magic" }, desc: "На 3 раунда: 45% магического урона возвращается здоровьем." }),
    I({ id: "elixir_goddess_tear", name: "Эликсир слеза богини", kind: "potion", price: 255, level: 9, use: { type: "resist", effects: ["poison", "burn", "chill", "bleed", "curse", "fear", "stun", "sunder", "noHeal", "darkness", "sealItems", "sealSkills", "sealAttack"], resist: 1, rounds: 3 }, desc: "На 3 раунда: 100% сопротивления всем негативным эффектам." }),
    /* Масла: тратят ход, смазывают оружие. Удар накладывает эффект на врага на 3 раунда. */
    I({ id: "oil_fire_bad", name: "Плохое масло огня", kind: "potion", price: 75, level: 2, use: { type: "oil", oil: "fire", power: 5, coat: 3 }, desc: "Смазка на 3 раунда. Удар накладывает горение: 5 урона за раунд, 3 раунда." }),
    I({ id: "oil_sunder_bad", name: "Плохое масло раскола", kind: "potion", price: 75, level: 2, use: { type: "oil", oil: "sunder", power: 2, coat: 3 }, desc: "Смазка на 3 раунда. Удар накладывает раскол: броня врага −2 на 3 раунда." }),
    I({ id: "oil_edge_bad", name: "Плохое масло остроты", kind: "potion", price: 75, level: 2, use: { type: "oil", oil: "edge", power: 10, coat: 3 }, desc: "Смазка на 3 раунда: урон атак героя +10%." }),
    I({ id: "oil_ice", name: "Масло льда", kind: "potion", price: 175, level: 4, use: { type: "oil", oil: "ice", power: 5, cut: 0.1, coat: 3 }, desc: "Смазка на 3 раунда. Удар накладывает лёд: 5 урона за раунд и атаки врага −10%." }),
    I({ id: "oil_fire", name: "Масло огня", kind: "potion", price: 175, level: 4, use: { type: "oil", oil: "fire", power: 10, coat: 3 }, desc: "Смазка на 3 раунда. Удар накладывает горение: 10 урона за раунд." }),
    I({ id: "oil_weak", name: "Масло слабости", kind: "potion", price: 175, level: 4, use: { type: "oil", oil: "weak", power: 0.05, coat: 3 }, desc: "Смазка на 3 раунда. Удар накладывает разрушение: броня врага −5%." }),
    I({ id: "oil_fatigue", name: "Масло усталости", kind: "potion", price: 175, level: 4, use: { type: "oil", oil: "fatigue", power: 5, coat: 3 }, desc: "Смазка на 3 раунда. Удар снимает 5 выносливости врагу (в дуэли)." }),
    I({ id: "oil_magic", name: "Масло магии", kind: "potion", price: 225, level: 6, use: { type: "oil", oil: "magic", power: 30, coat: 3 }, desc: "Смазка на 3 раунда. Каждый удар наносит 30 магического урона." }),
    I({ id: "oil_drain", name: "Масло иссушения", kind: "potion", price: 255, level: 6, use: { type: "oil", oil: "drain", coat: 2 }, desc: "Смазка на 2 раунда. Удар накладывает запрет лечения на 3 раунда." }),
    I({ id: "oil_ice_good", name: "Хорошее масло льда", kind: "potion", price: 275, level: 8, use: { type: "oil", oil: "ice", power: 10, cut: 0.2, coat: 3 }, desc: "Смазка на 3 раунда. Удар накладывает лёд: 10 урона за раунд и атаки врага −20%." }),
    I({ id: "oil_fire_good", name: "Хорошее масло огня", kind: "potion", price: 275, level: 8, use: { type: "oil", oil: "fire", power: 15, coat: 3 }, desc: "Смазка на 3 раунда. Удар накладывает горение: 15 урона за раунд." }),
    I({ id: "oil_edge_good", name: "Хорошее масло остроты", kind: "potion", price: 375, level: 8, use: { type: "oil", oil: "edge", power: 25, coat: 3 }, desc: "Смазка на 3 раунда: урон атак героя +25%." }),
    I({ id: "oil_exhaust", name: "Масло истощения", kind: "potion", price: 450, level: 10, use: { type: "oil", oil: "exhaust", coat: 1 }, desc: "Смазка на 1 раунд. Удар снимает случайный положительный эффект врага и не даёт ему вернуться 3 раунда." }),
    I({ id: "scroll_creation", name: "Свиток сотворения", kind: "scroll", price: 160,
      use: { type: "scroll_creation", intReq: 5 },
      desc: "Архимаг: создаёт 2 случайных свитка в рюкзак и сразу применяет один из них." }),
  ].map((it) => [it.id, it]),
);

/** Снятые с игры расходники. В старых сохранениях их молча убирают при загрузке. */
export const REMOVED_ITEM_IDS: ReadonlySet<string> = new Set([
  "heal_elixir", "nectar", "salt", "phoenix",
  "immune_bleed", "immune_poison", "immune_burn", "immune_curse", "immune_fear", "immune_stun",
  "immune_sunder", "immune_noHeal", "immune_darkness", "immune_sealItems", "immune_sealSkills", "immune_sealAttack",

  /* Старые эликсиры и масла, заменённые новым списком магазина. */
  "rage", "iron_tonic", "blood_rage", "quickblade_oil", "pact_elixir", "oil_acid", "oil_light", "oil_poison", "potion_haste", "potion_stone", "regen_potion", "resist_potion", "vamp_potion", "weaken",
]);

/** Уровень припаса = минимальный этаж дропа. */
export const SUPPLY_LEVELS: Record<string, number> = {
  /* Общие расходники: по четыре на уровень, уровни 1–10 (как у лавки). */
  potion_s: 1, antidote: 1, stamina_s: 2, throwing_knife: 1, poison_dart: 1,
  acid_vial: 2, serrated_knife: 2, dispel_powder: 2,
  potion_m: 3, antidote_poison: 3, antidote_fear: 3, antidote_curse: 3, blast_bomb: 3, fear_vial: 3,
  stamina_m: 4, antidote_full: 6, potion_l: 6,
  smoke_bomb: 4, frost_bomb: 4,
  holy_water: 5, bomb_flash: 5,
  shard_bomb: 6, blight_powder: 6,
  wither_dust: 7,
  ice_gust: 8, vine_net: 8,
  stamina_l: 9, potion_xl: 9, dragon_powder: 9,
  hell_var: 10, frost_crystal: 10, seal_silence: 10,
  /* эликсиры и масла: уровень = уровень магазина */
  elixir_antidote_weak: 1, elixir_fire_weak: 1, elixir_rage_weak: 3, elixir_courage_weak: 3,
  elixir_skin_weak: 3, elixir_vamp: 4, elixir_spirit: 4, elixir_accuracy: 5, elixir_antidote: 5,
  elixir_fire: 5, elixir_skin: 6, elixir_cold: 6, elixir_courage: 6, elixir_antidote_great: 7,
  elixir_fire_great: 7, elixir_cold_great: 7, elixir_courage_great: 7, elixir_rage: 8,
  elixir_vamp_great: 8, elixir_spirit_great: 8, elixir_goddess_tear: 9,
  oil_fire_bad: 2, oil_sunder_bad: 2, oil_edge_bad: 2, oil_ice: 4, oil_fire: 4, oil_weak: 4,
  oil_fatigue: 4, oil_magic: 6, oil_drain: 6, oil_ice_good: 8, oil_fire_good: 8, oil_edge_good: 8,
  oil_exhaust: 10,
  /* свитки (не менялись) */
  scroll_spark: 1, scroll_fire: 2, scroll_heal: 2, scroll_shadow: 3, scroll_frost: 3,
  scroll_bolt: 4, scroll_terror: 3, scroll_snare: 4, scroll_creation: 5, scroll_dispel: 3,
  /* реагенты и особые предметы (не менялись) */
  sapper_kit: 2, lockpicks: 1, tattered_map: 2, water_skin: 1, field_torch: 1,
  parchment: 1, magic_ink: 2, scrap_metal: 1, vial: 1,
  moss: 1, bone: 1, fire: 1, tear: 3, powder: 2, cloth: 2, root: 1, herb: 1,
  silk: 3, fang: 2, gland: 3, ember: 3,
};
for (const it of Object.values(ITEMS)) {
  if (it.level == null) it.level = SUPPLY_LEVELS[it.id] ?? 1;
  if (it.minFloor == null) it.minFloor = it.level;
}
export function supplyLevel(id: string): number {
  return ITEMS[id]?.level ?? SUPPLY_LEVELS[id] ?? 1;
}

/** Припасы и реагенты можно купить, только если их уровень не выше уровня лавки. */
export function canBuySupply(id: string, shopLevel: number): boolean {
  return supplyLevel(id) <= Math.max(1, Math.floor(shopLevel));
}

/** Припасы продаются за 45% цены, округлённой до 5. Реагенты продаются вдвое дешевле такой цены. */
export function supplySellPrice(def: ItemDef): number {
  const base = Math.max(1, Math.round(((def.price ?? 0) * 0.45) / 5) * 5);
  return def.kind === "reagent" ? Math.max(1, Math.round(base / 2)) : base;
}

/** Только свитки требуют Интеллекта; зелья и метательные расходники доступны без него. */
export function consumableIntReq(def: ItemDef, intDiscount = 0): number {
  if (def.kind !== "scroll") return 0;
  return Math.max(0, (def.use?.intReq ?? 0) - intDiscount);
}

const DAMAGE_CONSUMABLE_TYPES = new Set(["damage", "chill", "sunder_damage", "throw", "poison", "explosion", "acid", "bleed", "blight", "wither", "burn_flask", "crystal_freeze"]);

export function consumableScaleStat(def: ItemDef): StatKey | null {
  const u = def.use;
  if (!u) return null;
  if (def.kind === "special" || def.kind === "reagent") return null;
  if (!DAMAGE_CONSUMABLE_TYPES.has(u.type)) return null;
  return def.kind === "scroll" ? "int" : "agi";
}

/** Расходники: 15 + 2×ЛОВ; свитки и приёмы: 10 + 2×ИНТ. Лечебные/вспомогательные зелья без множителя. */
/** Метательные и взрывные расходники растут с уровнем: +10% за каждый уровень выше первого (на 10-м ×1,9). */
export function consumableLevelMult(level: number): number {
  return 1 + 0.1 * (Math.max(1, Math.floor(level)) - 1);
}

export function consumablePower(def: ItemDef, stats: Record<StatKey, number>): number {
  const u = def.use;
  if (!u) return 0;
  const stat = consumableScaleStat(def);
  if (stat === "int") return statTechniqueDamage(stats.int);
  if (stat === "agi") return Math.round(statConsumableDamage(stats.agi) * consumableLevelMult(def.level ?? 1));
  return u.power ?? 0;
}

export function consumableScaleLabel(def: ItemDef): string {
  const stat = consumableScaleStat(def);
  if (stat === "int") return "10 + 2×ИНТ";
  if (stat === "agi") return "15 + 2×ЛОВ";
  return "";
}

export type CraftStation = "alchemy" | "workshop";

export interface Recipe {
  id: string;
  out: string;
  count: number;
  need: string[];
  intReq: number;
  price: number;
  /** Алхимия варит зелья и свитки, мастерская собирает метательные расходники. */
  station?: CraftStation;
}

export const RECIPES: Recipe[] = [
  { id: "r1", out: "potion_s", count: 1, need: ["moss", "fire"], intReq: 1, price: 35 },
  { id: "r2", out: "antidote", count: 1, need: ["bone", "moss"], intReq: 2, price: 45 },
  { id: "r3", out: "scroll_spark", count: 1, need: ["fire", "bone"], intReq: 2, price: 55 },
  { id: "r5", out: "potion_l", count: 1, need: ["moss", "stone_hematite", "tear"], intReq: 4, price: 95 },
  { id: "r6", out: "scroll_fire", count: 1, need: ["fire", "stone_onyx", "bone"], intReq: 4, price: 95 },
  { id: "r7", out: "scroll_frost", count: 1, need: ["tear", "bone"], intReq: 5, price: 110 },
  { id: "r8", out: "scroll_bolt", count: 1, need: ["tear", "fire", "bone"], intReq: 6, price: 140 },
  ...EXTRA_RECIPES,
  { id: "r20", out: "scroll_creation", count: 1, need: ["cloth", "tear", "bone"], intReq: 6, price: 140 },
];

// Новые реагенты обязательны для своих категорий: пергамент+чернила для свитков,
// фляга для зелий, металлолом для боеприпасов.
for (const recipe of RECIPES) {
  const out = ITEMS[recipe.out];
  if (!out) continue;
  if (out.kind === "scroll") recipe.need.push("parchment", "magic_ink");
  else if (out.kind === "potion") recipe.need.push("vial");
  else if (out.kind === "throwable") recipe.need.push("scrap_metal");
}

export const BREW_FAILURE_CHANCE = 0.2;

export function hasIngredients(bag: Record<string, number>, need: string[]): boolean {
  const counts: Record<string, number> = {};
  need.forEach((id) => (counts[id] = (counts[id] ?? 0) + 1));
  return Object.entries(counts).every(([id, count]) => (bag[id] ?? 0) >= count);
}

export function attemptBrew(
  player: Player,
  recipe: Recipe,
  roll = Math.random(),
): { player: Player; success: boolean } | null {
  if (!player.knownRecipes.includes(recipe.id) || player.stats.int < recipe.intReq) return null;
  if (!hasIngredients(player.bag, recipe.need)) return null;

  const bag = { ...player.bag };
  recipe.need.forEach((id) => {
    bag[id] -= 1;
    if (bag[id] === 0) delete bag[id];
  });

  const success = roll >= BREW_FAILURE_CHANCE;
  if (success) {
    const amount = recipe.count + (player.passives.includes("brewer") ? 1 : 0);
    bag[recipe.out] = (bag[recipe.out] ?? 0) + amount;
  }
  return { player: { ...player, bag }, success };
}

/* ─────────────  ВРАГИ И БОССЫ ПЕРЕД ЛЕСТНИЦЕЙ  ───────────── */

/** Устаревшее имя рода: осталось для совместимости импортов. */
export type CreatureType = MonsterRace;

/**
 * Иммунитет рода к эффекту. Состояния «кровотечение» и «страх» тоже
 * проверяются здесь, поэтому одна функция закрывает и оружие, и приёмы.
 */
export function isImmuneTo(race: MonsterRace, effect: EffectKind): boolean {
  return raceImmuneTo(race, effect);
}

export type EnemyMove =
  | "attack"
  | "heavy"
  | "guard"
  | "wound"
  | "curse"
  | "drain"
  | "sunder"
  | "bell_stun"
  | "poison"
  | "multi"
  | "terror"
  | "seal_items"
  | "seal_skills"
  | "seal_attack"
  | "intimidate"
  | "darkness"
  | "roar"
  | "fire_breath"
  | "cold_touch"
  | "hell_force"
  | "fire_arrow"
  | "mark"
  | "heat"
  | "riddle"
  | "web"
  | "spit"
  | "prepare"
  | "trick"
  | "trick_strike";

export interface EnemyDef {
  id: string;
  name: string;
  /** Род: нежить, конструкт, вампир, призрак, зверь, демон, дракон или никакой. */
  race: MonsterRace;
  /** Боевой тип: сильный, ловкий или умный. */
  type: MonsterType;
  title?: string;
  isBoss?: boolean;
  art: string;
  hp: number;
  ap: number;
  atk: [number, number];
  armor: number;
  gold: [number, number];
  xp: number;
  minFloor: number;
  /** Ярус обитания: 1 — низкие, 2 — средние, 3 — высокие. */
  tier?: 1 | 2 | 3;
  flavor: string;
  moves: EnemyMove[];
  abilitiesDesc?: string[];
  /** Пассивный эффект (боссам задаётся вручную, катастрофам выпадает случайно) */
  passiveId?: string;
}

export const ENEMIES: EnemyDef[] = [
  {
    id: "vermin",
    name: "Крысиный поводырь",
    race: "beast",
    type: "agile",
    art: "images/foe-vermin.jpg",
    hp: 24,
    ap: 2,
    atk: [3, 6],
    armor: 0,
    gold: [14, 28],
    xp: 6,
    minFloor: 1,
    flavor: "За ним идут те, кто мельче. Он их и не считает.",
    moves: ["attack", "wound", "attack"],
  },
  {
    id: "husk",
    name: "Гнилой ходок",
    race: "undead",
    type: "strong",
    art: "images/foe-husk.jpg",
    hp: 32,
    ap: 2,
    atk: [4, 8],
    armor: 1,
    gold: [18, 34],
    xp: 8,
    minFloor: 1,
    flavor: "Идёт на запах свечи и не устаёт.",
    moves: ["attack", "heavy", "attack", "wound"],
  },
  {
    id: "bone",
    name: "Костяной воин",
    race: "undead",
    type: "strong",
    art: "images/foe-bone.jpg",
    hp: 40,
    ap: 3,
    atk: [5, 9],
    armor: 2,
    gold: [26, 48],
    xp: 10,
    minFloor: 2,
    flavor: "Держит строй, которого давно никто не отдаёт.",
    moves: ["attack", "guard", "heavy", "attack"],
  },
  {
    id: "wraith",
    name: "Плачущая тень",
    race: "ghost",
    type: "smart",
    art: "images/foe-wraith.jpg",
    hp: 36,
    ap: 3,
    atk: [6, 11],
    armor: 0,
    gold: [30, 54],
    xp: 11,
    minFloor: 2,
    flavor: "Сначала плачет, потом спрашивает твоё имя.",
    moves: ["attack", "curse", "drain", "attack"],
  },
  {
    id: "brute",
    name: "Огр-мясник",
    race: "none",
    type: "strong",
    art: "images/foe-brute.jpg",
    hp: 62,
    ap: 3,
    atk: [9, 15],
    armor: 2,
    gold: [46, 82],
    xp: 15,
    minFloor: 3,
    flavor: "Считает трупы. У него пока мало.",
    moves: ["attack", "heavy", "guard", "sunder"],
  },
  {
    id: "seer",
    name: "Ослеплённый пророк",
    race: "none",
    type: "smart",
    art: "images/foe-wraith.jpg",
    hp: 54,
    ap: 4,
    atk: [8, 13],
    armor: 1,
    gold: [52, 95],
    xp: 17,
    minFloor: 4,
    flavor: "Видит, куда придёшь, но не когда.",
    moves: ["curse", "attack", "drain", "heavy"],
  },
  {
    id: "golem",
    name: "Страж из шлака",
    race: "construct",
    type: "strong",
    art: "images/foe-brute.jpg",
    hp: 68,
    ap: 2,
    atk: [9, 14],
    armor: 4,
    gold: [38, 68],
    xp: 16,
    minFloor: 3,
    flavor: "Огонь в трещинах не согревает камень.",
    moves: ["heavy", "guard", "sunder", "attack", "heat"],
  },
  {
    id: "imp",
    name: "Угольный бес",
    race: "demon",
    type: "agile",
    art: "images/foe-wraith.jpg",
    hp: 47,
    ap: 4,
    atk: [7, 12],
    armor: 1,
    gold: [42, 75],
    xp: 14,
    minFloor: 4,
    flavor: "Смеётся, когда слышит панику в твоём дыхании.",
    moves: ["attack", "heavy", "curse", "attack"],
  },
];

export const BOSSES: EnemyDef[] = [
  {
    id: "boss_warden",
    name: "Смотритель Катакомб",
    race: "undead",
    type: "strong",
    title: "Страж лестницы I яруса",
    isBoss: true,
    art: "images/foe-boss.jpg",
    hp: 58,
    ap: 3,
    atk: [6, 10],
    armor: 2,
    gold: [65, 95],
    xp: 24,
    minFloor: 1,
    flavor: "Ключи от нижних ступеней прикованы к его кадилу.",
    moves: ["attack", "curse", "heavy", "guard", "sunder"],
    passiveId: "stone_hide",
    abilitiesDesc: [
      "Кадило пепла — накладывает проклятие (−30% к твоему урону)",
      "Раскол лат — пробивает и снижает твою броню",
      "Железный заслон — уходит в глухую оборону",
    ],
  },
  {
    id: "boss_prelate",
    name: "Костяной Архиерей",
    race: "undead",
    type: "smart",
    title: "Страж лестницы II яруса",
    isBoss: true,
    art: "images/foe-boss.jpg",
    hp: 76,
    ap: 3,
    atk: [7, 12],
    armor: 2,
    gold: [90, 135],
    xp: 34,
    minFloor: 2,
    flavor: "Читает отходную по тем, кто ещё пытается дышать.",
    moves: ["drain", "curse", "bell_stun", "attack", "heavy"],
    passiveId: "regen",
    abilitiesDesc: [
      "Погребальный звон — оглушает, отнимая 1 ход в следующем раунде",
      "Жатва дыхания — вытягивает здоровье и лечит себя",
      "Анафема — накладывает тяжёлое проклятие",
    ],
  },
  {
    id: "boss_inquisitor",
    name: "Пепельный Инквизитор",
    race: "none",
    type: "smart",
    title: "Страж лестницы III яруса",
    isBoss: true,
    art: "images/foe-boss.jpg",
    hp: 96,
    ap: 4,
    atk: [9, 14],
    armor: 3,
    gold: [125, 180],
    xp: 46,
    minFloor: 3,
    flavor: "Его приговор всегда один — спускаться ниже живым запрещено.",
    moves: ["wound", "sunder", "heavy", "bell_stun", "drain"],
    passiveId: "frenzy",
    abilitiesDesc: [
      "Клеймо еретика — глубокое кровотечение",
      "Судный колокол — лишает 1 хода в раунде",
      "Сокрушение — раскалывает броню и бьёт в 1.7× силы",
    ],
  },
];

/* Бестиарий: прежние обитатели + три новых яруса. */
ENEMIES.push(...EXTRA_ENEMIES);
BOSSES.push(...EXTRA_BOSSES);

/** Подписи и объяснения приёмов врагов — их читают в кодексе противника. */
export const ENEMY_MOVE_META: Record<EnemyMove, { name: string; desc: string }> = {
  attack: { name: "Обычная атака", desc: "Стандартный удар: урон равен броску оружия, минус твоя броня." },
  heavy: { name: "Сокрушительный удар", desc: "Бьёт в 1.7× силы. Медленно замахивается — заметно на два хода вперёд." },
  guard: { name: "Глухая защита", desc: "Уходит в щит: броня +25%, пока он в обороне." },
  wound: { name: "Рваная рана", desc: "0.9× урона и попытка открыть кровотечение на 3 раунда; сила сопротивляется." },
  curse: { name: "Проклятие", desc: "0.7× урона и накладывает порчу: твой урон −30% на 3 раунда." },
  drain: { name: "Похищение жизни", desc: "Бьёт по духу (игнорирует броню) и лечится половиной нанесённого." },
  sunder: { name: "Раскол брони", desc: "Удар по швам доспеха: −1 к твоей броне до конца боя." },
  bell_stun: { name: "Оглушающий звон", desc: "Бьёт по рассудку: −1 ход тебе в следующем раунде." },
  roar: { name: "Рёв", desc: "Немота на 2 раунда и твой физический урон −50% на то же время." },
  fire_breath: { name: "Огненное дыхание", desc: "Готовит выдох: в начале своего следующего хода жжёт 20 × уровень и накладывает горение 5 × уровень на 3 раунда." },
  poison: { name: "Ядовитый удар", desc: "Ранит и вводит яд: раунды 4 урона за каждый пройденный раунд." },
  multi: { name: "Двойной выпад", desc: "Два удара по 65% урона подряд — броня считается каждый раз." },
  terror: { name: "Насмешка и заслон", desc: "Накладывает проклятие на 2 раунда и тут же уходит в защиту." },
  seal_items: { name: "Печать немоты", desc: "Запрещает игроку использовать расходники в его следующий ход." },
  seal_skills: { name: "Печать забвения", desc: "Запрещает игроку использовать приёмы в его следующий ход." },
  seal_attack: { name: "Печать оков", desc: "Запрещает игроку обычную атаку в его следующий ход." },
  intimidate: { name: "Запугивание", desc: "Вбивает страх в прицел: в следующий ход тебе нельзя ни атаковать, ни пользоваться приёмами." },
  darkness: { name: "Мрак", desc: "Сгущает тьму вокруг: до конца раунда меткость твоих атак −50%." },
  cold_touch: { name: "Холодное касание", desc: "Бьёт сквозь броню и любое сопротивление, попадает всегда. Два хода нельзя восстанавливать здоровье." },
  hell_force: { name: "Сила ада", desc: "Двойной урон и четыре слоя горения." },
  fire_arrow: { name: "Огненная стрела", desc: "Атака и 10 × уровень урона огнём; горение на 3 хода." },
  mark: { name: "Метка", desc: "Два следующих хода монстр не может промахнуться." },
  heat: { name: "Накал шлака", desc: "Три хода: каждая атака добавляет огонь 5 × уровень, броня врага вдвое ниже." },
  riddle: { name: "Загадка", desc: "Накладывает проклятие на героя и даёт барьер 10 × уровень. Снятый барьер снимает проклятие." },
  web: { name: "Опутывание", desc: "0.6× урона и паутина: герой может только выбраться, на это тратится 25 выносливости." },
  spit: { name: "Харчок", desc: "0.6× урона и яд на 3 раунда. Пока яд держится, действия героя стоят +5 выносливости." },
  prepare: { name: "Подготовка", desc: "Орк готовится: если ты не ушёл в защиту, его следующий удар не промахнётся." },
  trick: { name: "Тупая хитрость", desc: "Замах: в следующий ход огр бьёт ×2 (×3, если ты не защищался) или кидает камень: половина урона и оглушение. Перезарядка 3 раунда." },
  trick_strike: { name: "Тупая хитрость", desc: "Удар или камень после замаха." },
};

export const STAT_ORDER: StatKey[] = ["str", "agi", "int"];

export function randInt(lo: number, hi: number, rng: () => number = Math.random) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export function pick<T>(arr: T[], rng: () => number = Math.random): T {
  return arr[Math.floor(rng() * arr.length)];
}

export const REAGENTS = ["moss", "bone", "fire", "tear", ...EXTRA_REAGENTS, ...STONE_REAGENTS];

/** Реагенты, которые могут выпасть на этаже: камень своего уровня и ниже, остальные — всегда. */
export function reagentPoolForFloor(floor: number): string[] {
  const pool = REAGENTS.filter((id) => !STONE_REAGENTS.includes(id) || supplyLevel(id) <= floor);
  return pool.length ? pool : REAGENTS;
}

/* ─────────────  УГРОЗЫ, УРОВНИ МОНСТРОВ, ТАБЛИЦЫ ВЫПАДЕНИЯ  ───────────── */

/** Босс: в 1.75 раза сильнее обычного монстра по ОЗ, атаке и броне (ОЗ: обычный ×1.3 → 2.275). */
export const BOSS_META = { hpMult: 2.275, atkMult: 1.75, armorMult: 1.75 };

export const THREAT_META: Record<
  Threat,
  { name: string; desc: string; hpMult: number; atkMult: number; armorMult: number; gearOnly: boolean }
> = {
  normal: {
    name: "Обычный",
    desc: "Стандартная угроза своего этажа. Дроп по общим правилам.",
    hpMult: 1.3,
    atkMult: 1,
    armorMult: 1,
    gearOnly: false,
  },
  horror: {
    name: "Ужас",
    desc: "Крепче и злее обычного, с дополнительным приёмом — но без печатей. Пустых рук не оставляет: доля «ничего» уходит в снаряжение.",
    hpMult: 1.625,
    atkMult: 1.25,
    armorMult: 1.25,
    gearOnly: true,
  },
    catastrophe: {
    name: "Катастрофа",
    desc: "Мини-босс: не меньше двух особых приёмов, пассивный эффект и одна печать. Чаще всех оставляет снаряжение.",
    hpMult: 1.95,
    atkMult: 1.5,
    armorMult: 1.5,
    gearOnly: false,
  },
};

export const ENEMY_PASSIVES: Record<string, EnemyPassive> = {
  stone_hide: {
    id: "stone_hide",
    name: "Каменная шкура",
    desc: "Физический урон по нему снижен на 25%.",
  },
  regen: {
    id: "regen",
    name: "Регенерация",
    desc: "Восстанавливает 4 ОЗ в конце каждого раунда.",
  },
  venom: {
    id: "venom",
    name: "Ядовитый",
    desc: "Его удары отравляют тебя на 2 раунда.",
  },
  frenzy: {
    id: "frenzy",
    name: "Исступление",
    desc: "Действует на один ход больше.",
  },
};

/** Уровень монстра на этаже N: N−1 (20%), N (55%), N+1 (25%). На 1-м этаже возможен уровень 0. */
export function monsterLevelForRoll(floor: number, roll: number): number {
  const f = Math.max(1, Math.floor(floor));
  const delta = roll < 0.2 ? -1 : roll < 0.75 ? 0 : 1;
  return Math.max(0, f + delta);
}

export function rollMonsterLevel(floor: number, rng: () => number = Math.random): number {
  return monsterLevelForRoll(floor, rng());
}

/** С этого этажа начинается сдвиг угроз: до него действуют базовые 80 / 15 / 5. */
export const THREAT_RAMP_FLOOR = 10;
/** Этажей после 10-го, за которые обычные монстры исчезают (4 п.п. за этаж). */
const THREAT_NORMAL_RAMP_STEPS = 20;

export interface ThreatChances {
  normal: number;
  horror: number;
  catastrophe: number;
}

/**
 * Шансы угроз на этаже, в процентах; сумма всегда 100.
 * После 10-го этажа: обычные −4 п.п., ужас +3 п.п., катастрофа +1 п.п. за этаж.
 * Когда обычные исчезли (30-й этаж), каждый следующий этаж переносит 1 п.п. с ужаса на катастрофу,
 * пока ужас не уйдёт в ноль (катастрофа станет 100% на 105-м этаже).
 */
/** На первых этажах катастрофы не бывает: её шанс уходит обычным монстрам. */
export const THREAT_NO_CATASTROPHE_MAX_FLOOR = 2;

export function threatChances(floor: number): ThreatChances {
  const c = rampedThreatChances(floor);
  if (Math.floor(floor) > THREAT_NO_CATASTROPHE_MAX_FLOOR) return c;
  return { normal: c.normal + c.catastrophe, horror: c.horror, catastrophe: 0 };
}

function rampedThreatChances(floor: number): ThreatChances {
  const n = Math.max(0, Math.floor(floor) - THREAT_RAMP_FLOOR);
  const a = Math.min(n, THREAT_NORMAL_RAMP_STEPS);
  const k = Math.max(0, n - THREAT_NORMAL_RAMP_STEPS);
  const normal = 80 - 4 * a;
  const horror = Math.max(0, 15 + 3 * a - k);
  return { normal, horror, catastrophe: 100 - normal - horror };
}

export function threatForRoll(roll: number, floor = 1): Threat {
  const c = threatChances(floor);
  if (roll < c.normal / 100) return "normal";
  if (roll < (c.normal + c.horror) / 100) return "horror";
  return "catastrophe";
}

export function rollThreat(rng: () => number = Math.random, floor = 1): Threat {
  return threatForRoll(rng(), floor);
}

/**
 * Шансы наград с обычного монстра, в процентах. Каждая категория выпадает
 * отдельным броском: монстр может отдать золото, реагент и снаряжение сразу
 * или не отдать ничего.
 */
export interface LootTable {
  gold: number;
  reagents: number;
  supplies: number;
  gear: number;
}

/**
 * Базовые шансы обычного монстра: золото 75%, реагенты 50%, припасы 25%, снаряжение 5%.
 * За каждый уровень монстра выше этажа каждая категория получает +1 п.п., ниже — −1 п.п.
 * Ужас: +30 п.п. к снаряжению. Катастрофа: дополнительно переводит треть золота, реагентов
 * и припасов в снаряжение.
 */
export function lootTableFor(level: number, floor: number, threat: Threat): LootTable {
  const delta = level - floor;
  const t: LootTable = {
    gold: Math.max(0, 75 + delta),
    reagents: Math.max(0, 50 + delta),
    supplies: Math.max(0, 25 + delta),
    gear: Math.max(0, 5 + delta),
  };

  if (threat === "horror") {
    // Ужас оставляет снаряжение чаще: +30 п.п., как было при прежних базовых шансах.
    t.gear += 30;
  }
  if (threat === "catastrophe") {
    // Мини-босс: треть золота, реагентов и припасов переходит в снаряжение.
    const moved = (t.gold + t.reagents + t.supplies) * 0.3;
    t.gold *= 0.7;
    t.reagents *= 0.7;
    t.supplies *= 0.7;
    t.gear += moved;
  }
  return t;
}

/** Шанс (в процентах), что с монстра не выпадет ничего: все четыре броска провалились. */
export function lootNoneChance(t: LootTable): number {
  const miss = (chance: number) => 1 - Math.min(100, Math.max(0, chance)) / 100;
  return miss(t.gold) * miss(t.reagents) * miss(t.supplies) * miss(t.gear) * 100;
}

/** Независимый бросок на категорию: выпадает, если случайное число меньше шанса в процентах. */
function lootHit(chance: number, rng: () => number): boolean {
  return rng() * 100 < chance;
}

/**
 * Доля золота, которую подземелье отдаёт на руки.
 * Все источники дохода в забеге (монстры, босс, сундуки, находки) урезаны вдвое.
 */
export const DUNGEON_GOLD_SHARE = 0.5;

/** Применяет долю подземелья к сумме золота: минимум одна монета. */
export function dungeonGold(value: number): number {
  return Math.max(1, Math.floor(value * DUNGEON_GOLD_SHARE));
}

/** Золото с монстров и боссов: сумма удвоена поверх доли подземелья. Сундуки и находки не затрагивает. */
export const MONSTER_GOLD_MULT = 2;

export function monsterGold(value: number): number {
  return dungeonGold(value) * MONSTER_GOLD_MULT;
}

/**
 * Качество добычи с монстров: шансы на ступень при условии, что предмет вообще выпал.
 * Легендарного у обычных тварей нет вовсе, эпическое — только у ужаса и катастрофы.
 */
export const MONSTER_RARITY_WEIGHTS: Record<Threat, Record<RarityTier, number>> = {
  normal: { common: 95, rare: 5, epic: 0, legendary: 0 },
  horror: { common: 84, rare: 15, epic: 1, legendary: 0 },
  catastrophe: { common: 70, rare: 25, epic: 5, legendary: 0 },
};

/** Босс: 39% обычное, 50% редкое, 10% эпическое, 1% легендарное. */
export const BOSS_RARITY_WEIGHTS: Record<RarityTier, number> = {
  common: 39,
  rare: 50,
  epic: 10,
  legendary: 1,
};

/** Сундуки и события карты: 49% обычное, 50% редкое, 1% эпическое, легендарного нет. */
export const CHEST_RARITY_WEIGHTS: Record<RarityTier, number> = {
  common: 49,
  rare: 50,
  epic: 1,
  legendary: 0,
};

export function rarityWeightsFor(threat: Threat): Record<RarityTier, number> {
  return { ...MONSTER_RARITY_WEIGHTS[threat] };
}

/**
 * Изношенность находки в подземелье: нового там не бывает.
 * 75% изношенное (×0.75), 25% ношенное (×1.0).
 */
export function rollDungeonWear(rng: () => number = Math.random): WearTier {
  return rng() < 0.75 ? "battered" : "worn";
}

const SUPPLY_POOL = [
  "potion_s",
  "potion_l",
  "potion_m",
  "potion_xl",
  "stamina_s",
  "stamina_m",
  "stamina_l",
  "antidote_poison",
  "antidote_fear",
  "antidote_curse",
  "antidote_full",
  "shard_bomb",
  "ice_gust",
  "vine_net",
  "dragon_powder",
  "hell_var",
  "frost_crystal",
  "seal_silence",
  "antidote",
  "scroll_spark",
  "scroll_fire",
  "scroll_heal",
  "scroll_terror",
  "scroll_snare",
  "throwing_knife",
  "poison_dart",
  "smoke_bomb",
  "blast_bomb",
  "bomb_flash",
  "acid_vial",
  "holy_water",
  "oil_fire",
  "oil_ice",
  "oil_magic",
  "scroll_creation",
  "serrated_knife",
  "frost_bomb",
  "blight_powder",
  "wither_dust",
  "sapper_kit", "lockpicks", "tattered_map", "water_skin", "field_torch",
  "elixir_antidote_weak",
  "elixir_fire_weak",
  "elixir_rage_weak",
  "elixir_courage_weak",
  "elixir_skin_weak",
  "elixir_vamp",
  "elixir_spirit",
  "elixir_accuracy",
  "elixir_antidote",
  "elixir_fire",
  "elixir_skin",
  "elixir_cold",
  "elixir_courage",
  "elixir_antidote_great",
  "elixir_fire_great",
  "elixir_cold_great",
  "elixir_courage_great",
  "elixir_rage",
  "elixir_vamp_great",
  "elixir_spirit_great",
  "elixir_goddess_tear",
  "oil_fire_bad",
  "oil_sunder_bad",
  "oil_edge_bad",
  "oil_ice",
  "oil_fire",
  "oil_weak",
  "oil_fatigue",
  "oil_magic",
  "oil_drain",
  "oil_ice_good",
  "oil_fire_good",
  "oil_edge_good",
  "oil_exhaust",
];

function pickGearBase(level: number, rng: () => number = Math.random): string {
  const pool = Object.values(GEAR_BASES).filter((b) => b.minFloor <= level + 1);
  const usable = pool.length ? pool : Object.values(GEAR_BASES);
  // Чем глубже, тем реже попадает простая сталь.
  const weighted = usable.map((b) => ({ b, w: 1 + b.minFloor * 0.6 }));
  const total = weighted.reduce((s, x) => s + x.w, 0);
  let r = rng() * total;
  for (const { b, w } of weighted) {
    r -= w;
    if (r <= 0) return b.id;
  }
  return usable[0].id;
}

/**
 * Дроп с обычного монстра: золото, реагенты, припасы и снаряжение выпадают каждое
 * своим броском с шансом из lootTableFor. Вместе они могут выпасть все сразу.
 */
export function rollEnemyLoot(
  level: number,
  floor: number,
  threat: Threat,
  rng: () => number = Math.random,
): { gold: number; items: string[]; gear: GearItem[] } {
  const table = lootTableFor(level, floor, threat);
  const out: { gold: number; items: string[]; gear: GearItem[] } = { gold: 0, items: [], gear: [] };

  if (lootHit(table.gold, rng)) {
    out.gold = monsterGold(randInt(6 + level * 3, 14 + level * 6, rng));
  }
  if (lootHit(table.reagents, rng)) {
    const pool = reagentPoolForFloor(floor);
    out.items.push(pick(pool, rng));
    if (rng() < 0.25) out.items.push(pick(pool, rng));
  }
  if (lootHit(table.supplies, rng)) {
    const pool = SUPPLY_POOL.filter((id) => supplyLevel(id) <= floor);
    out.items.push(pick(pool.length ? pool : SUPPLY_POOL, rng));
  }
  if (lootHit(table.gear, rng)) {
    /* Уровень вещи равен уровню монстра, с которого она выпала.
       Нового в подземелье не бывает: 75% изношенное, 25% ношенное. */
    const itemLevel = clampGearLevel(Math.max(1, Math.floor(level)));
    out.gear.push(
      createGearItem({
        baseId: pickGearBase(level, rng),
        level: itemLevel,
        floor: level,
        wear: rollDungeonWear(rng),
        rarityWeights: rarityWeightsFor(threat),
        rng,
      }),
    );
  }
  return out;
}

/** Припасы, которые может дать награда задания: не выше этажа задания. */
export function questSupplyPool(floor: number): string[] {
  const pool = SUPPLY_POOL.filter((id) => supplyLevel(id) <= floor);
  return pool.length ? pool : [...SUPPLY_POOL];
}

/** Снаряжение из награды задания: уровень по этажу, состояние — как у добычи подземелья. */
export function rollQuestGear(level: number, rng: () => number = Math.random): GearItem {
  const lvl = clampGearLevel(Math.max(1, Math.floor(level)));
  return createGearItem({
    baseId: pickGearBase(lvl, rng),
    level: lvl,
    floor: lvl,
    wear: rollDungeonWear(rng),
    rarityWeights: rarityWeightsFor("normal"),
    rng,
  });
}
