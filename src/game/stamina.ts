import type { StatKey } from "./types";

/* Выносливость героя: пул на бой. Действия тратят её, между раундами не восстанавливается; восстанавливается только в начале каждого хода героя. */

/** Базовая выносливость героя. */
export const STAMINA_BASE = 90;
/** Прибавка за очко ЛОВ. */
export const STAMINA_PER_AGI = 10;
/** Прибавка за очко СИЛ. */
export const STAMINA_PER_STR = 5;

/** Стоимость удара по весу оружия: лёгкое 10, среднее 15, тяжёлое 25. */
export const STAMINA_BY_WEIGHT: Record<"light" | "medium" | "heavy", number> = { light: 10, medium: 15, heavy: 25 };
/** Удар без оружия считается как лёгкое оружие. */
export const STAMINA_UNARMED = STAMINA_BY_WEIGHT.light;
/** Приём = вес оружия (или брони) + эта добавка. */
export const STAMINA_TECHNIQUE_EXTRA = 10;
/** Второе дыхание: фиксированная стоимость, не зависит от веса оружия. */
export const SECOND_WIND_COST = 5;
/** Защита: тратит выносливость и заканчивает ход. */
export const STAMINA_GUARD = 10;
/** Предмет из рюкзака. Предмет из сумки (слоты зелий, свитков и расходников) бесплатен. */
export const STAMINA_BACKPACK = 5;
/** Выбраться из паутины: тратит ход и выносливость. */
export const STAMINA_STRUGGLE = 25;

/** Еда на карте: выносливости за одну единицу. Съедается сколько угодно единиц, но не больше, чем нужно до полной. */
export const FOOD_STAMINA = 2;
/** Восстановление в начале каждого хода героя, не выше максимума. Между раундами выносливость не восстанавливается. */
export const STAMINA_TURN_RECOVERY = 20;

/** Самая дешёвая платная трата: если выносливости меньше, ход заканчивается сам. */
export const STAMINA_MIN_PAID = STAMINA_BACKPACK;

export function staminaMax(stats: Record<StatKey, number>): number {
  return STAMINA_BASE + STAMINA_PER_AGI * Math.max(0, stats.agi) + STAMINA_PER_STR * Math.max(0, stats.str);
}

export function weaponStaminaCost(gearClass: "light" | "medium" | "heavy"): number {
  return STAMINA_BY_WEIGHT[gearClass];
}
