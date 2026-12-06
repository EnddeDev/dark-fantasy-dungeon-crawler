import {
  SLOW_ROUNDS, SHATTER_ROUNDS, MUTE_ROUNDS, DEPLETE_ROUNDS, BEAT_ROUNDS, WEAKEN_ROUNDS, DRAIN_ROUNDS,
  SHATTER_MULT, drainTick, depleteRemove, slowedTurns, beatenDamage, weakenedMult, BEAT_MULT,
} from "./newEffects";
import {
  BOSSES,
  ENEMIES,
  ENEMY_PASSIVES,
  EPIC_SKILLS,
  GEAR_BASES,
  ARMOR_SKILLS,
  STAT_META,
  armorSkillDesc,
  armorSkillFor,
  type ArmorSkillView,
  ITEMS,
  REAGENTS,
  BOSS_RARITY_WEIGHTS,
  CHEST_RARITY_WEIGHTS,
  THREAT_META,
  BOSS_META,
  monsterGold,
  consumableIntReq,
  consumablePower,
  canRollExtraAp,
  createGearItem,
  isImmuneTo,
  pick,
  randInt,
  rollDungeonWear,
  rollEnemyLoot,
  rollMonsterLevel,
  rollThreat,
  scaledGearStats,
  effectiveHands,
  gearAffinity,
  gearClassFor,
  supplyLevel,

  type EnemyDef,
  type ItemDef,
  type EnemyMove,
  type EpicSkillDef,
  type WeaponSkillDef,
  WEAPON_TECHNIQUES,
  techniqueDefFor,
  isTwoHandedWeapon,
} from "./content";
import {
  GOLEM_FIRE_MULT,
  GOLEM_REFLECT_SHARE,
  MONSTER_RULES,
  MOVE_LABELS,
  RAT_CALL_HEAL_SHARE,
  ROT_MAX_STACKS,
  ROT_ROUNDS,
  SEER_REPEAT_DODGE,
  boneShieldUp,
  nextRotStacks,
  ogreRageMult,
  piercingArmorCap,
  ratCallDue,
} from "./monsterRules";
import {
  ELEMENT_NAMES,
  MONSTER_RACE_META,
  MONSTER_TYPE_META,
  coerceMonsterType,
  monsterEvade,
  NONE_AGILE_COUNTER_CHANCE,
  NONE_SMART_MOVE,
  REVIVE_DEBUFF,
  WEAKNESS_STEP,
  ATK_SPREAD,
  BASE_ATK,
  BASE_HP,
  raceArmorMult,
  rollRaceAtkMult,
  rollRaceAtkMultOpposite,
  raceHpIsHigh,
  rollRaceHpMult,
  raceBonusMoves,
  raceCannotHeal,
  raceEffectResist,
  raceElementMult,
  raceFortify,
  raceImmuneTo,
  noneStrongRegen,
  raceRevives,
  raceWeakens,
  type DamageElement,
  type MonsterType,
} from "./monsters";
import { SLOT_ORDER } from "./types";
import { enemyLevelMult, scaledEnemyXp } from "./enemyScaling";
import { isBattleCurse } from "./traps";
import { rollEnemy } from "./enemyPool";
export { rollEnemy };
import {
  FIRE_BURN_STEP,
  ICE_TURN_DAMAGE,
  biomeHealingAmount,
  biomeMissChance,
  biomeStrikeMult,
  fireBurnDamage,
  normalizeBiome,
  type BiomeId,
} from "./biomes";
import { blessingEffect } from "./blessings";
import { BOSS_EFFECT_RESIST, enemyChance, enemyEffectPower, rollEnemyEffects } from "./enemyEffects";
import { combatChance, combineChances, emptyChanceLayers, staticChance, type ChanceKey, type ChanceLayers } from "./chances";
import {
  NO_MONSTER_STATS,
  monsterActionsBonus,
  monsterCritChance,
  monsterCritDamageBonus,
  monsterDamageBonus,
  monsterEvasionBonus,
  monsterHealthBonus,
  monsterMagicResist,
  monsterTechniqueBonus,
  monsterTenacity,
  rollMonsterStats,
  type MonsterStats,
} from "./monsterStats";
import {
  statActions,
  statCritChance,
  statCritDamage,
  statDamage,
  statEvasion,
  statHealth,
  statMagicResist,
  statTechniqueDamage,
  statTenacity,
} from "./statFormulas";
import { GEAR_EFFECTS } from "./gearEffects";
import {
  CHILL_HEAL_MULT,
  IMMUNITY_EFFECTS,
  IMMUNITY_NAMES,
  IMMUNITY_ROUNDS,
  type ImmunityEffect,
  OIL_NAMES,
  OIL_ROUNDS,
  EXHAUST_ROUNDS,
  bossDotTick,
  dotBaseTick,
  dotSkillTick,
  dotTickSpan,
  type DotKind,
  skillDotTick,
  magicTickFrom,
  oilTickDamage,
  refreshedTick,
  type OilKind,
} from "./statusEffects";
import { ARCHETYPES, type ArchetypeId } from "./archetypes";
import type { GearEffectId, GearPassiveId } from "./gearEffects";
import { pouchIds, usableFromPouchInBattle } from "./pouch";
import {
  STAMINA_GUARD,
  STAMINA_STRUGGLE,
  STAMINA_MIN_PAID,
  STAMINA_TURN_RECOVERY,
  STAMINA_BACKPACK,
  STAMINA_TECHNIQUE_EXTRA,
  SECOND_WIND_COST,
  STAMINA_UNARMED,
  staminaMax,
  weaponStaminaCost,
  STAMINA_BY_WEIGHT,
} from "./stamina";
import { heroItemEffects, type TabEffect } from "./effectEntries";
import {
  GEAR_PASSIVE_BASE,
  MAX_EXTRA_AP,
  effectMagnitude,
  effectTickMagnitude,
  epicMagnitude,
  legendaryMagnitude,
  passiveMagnitude,
  rareAffixMagnitude,
  scaleByLevel,
  scaleIntegerByLevel,
  techniqueIntReq,
  clampGearLevel,
} from "./gearScaling";
import type {
  EnemyPassive,
  EpicSkillId,
  GearClass,
  GearItem,
  LegendaryPassiveId,
  Player,
  RareAffixId,
  Slot,
  StatKey,
  Threat,
} from "./types";
import {
  BERSERK_FURY_MAX,
  BERSERK_FURY_PER_STACK,
  NATURE_CHARGE_MAX,
  NATURE_CHARGE_PER_STACK,
  activeSkillRanks,
  skillBranchesOf,
  skillNum,
  skillRankOf,
} from "./archetypeSkills";
import { techniqueHitKind } from "./damageModel";
import type { DamageNumberType } from "./damageNumbers";
import { FLEE_BATTLE_LOSS_RATE } from "./runLoss";

export interface LogLine {
  id: number;
  text: string;
  kind: "p" | "e" | "sys";
  /** Стихия удара: журнал показывает её иконку. */
  dmg?: DamageElement;
}

/** Число над персонажем: урон (с типом для цвета), промах, блок, лечение. */
export type BattleFlash = { id: number; target: "p" | "e"; kind: "hit" | "guard" | "miss" | "heal"; amount: number; dmg?: DamageNumberType };

export interface BattleState {
  floor: number;
  /** Активный факел с карты: снимает штраф мрака на время действия. */
  torchTurns?: number;
  /** Удар врага в этом ходу уклонён (героем): нужен преследованию паука-охотника. */
  strikeEvaded?: boolean;

  /** Правило среды текущего этажа. */
  biome: BiomeId;
  isBoss: boolean;
  enemy: {
    def: EnemyDef;
    /** Уровень монстра: этаж −1 … этаж +1 */
    level: number;
    /** Угроза: обычный, ужас, катастрофа */
    threat: Threat;
    /** Пассивный эффект врага (у катастроф и боссов) */
    passive: EnemyPassive | null;
    /** Итоговый боевой тип (с учётом ограничений рода). */
    mtype: MonsterType;
    /** Характеристики СИЛ/ЛОВ/ИНТ: дают ОЗ, урон, выносливость или ходы, уклонение, крит и сопротивления. */
    stats: MonsterStats;
    /** Сколько твоих попаданий выдержал дракон (для «залпа»). */
    hitsTaken: number;
    /** Ярость дракона приходит один раз за бой. */
    furyUsed: boolean;
    /** Раунды ярости дракона: двойной урон и лечение в конце хода. */
    fury: number;
    /** Нежить: воскресла (полное ОЗ, урон и броня −50%). */
    revived?: boolean;
    /** Нежить: воскрешение уже было в этом бою. */
    reviveUsed?: boolean;
    /**
     * Ходы истощения: положительные эффекты врага (укрепление, шипы, лечение,
     * сопротивление, ярость) не работают. Броня, урон, ходы и стойка — обычные
     * параметры, истощение их не трогает.
     */
    depleted: number;
    /** Набор приёмов с учётом угрозы */
    moves: EnemyMove[];
    /** Эффекты «как у снаряжения» у боссов и катастроф. */
    effects: GearEffectId[];
    effectPower: Partial<Record<GearEffectId, number>>;
    hp: number;
    maxHp: number;
    ap: number;
    atk: [number, number];
    armor: number;
    gold: [number, number];
    xp: number;
    statuses: {
      chill: number; bleed: number; poison: number; fear: number; stunAp: number;
      /** Бонусный тик проков рубежа 5 (Единение стихий): горение ×5 и обморожение ×3 от уровня героя. */
      archBurn?: number; archChill?: number;
      blight: number; wither: number; burning: number; burn: number; curse: number;
      /** Тик периодического урона, задан источником наложения (у каждого свой). */
      bleedTick: number; poisonTick: number; burnTick: number; chillTick: number; curseTick: number; blightTick: number;
      /** Тик масла: 10% от удара, которым масло наложено. */
      oilTick: number;
      /** Печать тишины: враг применяет только атаку и стойку. */
      sealMoves: number;
      breakExtra?: number;
      cursePower: number; sundered: number;
      /** Наложения кровотечения и яда: урон за тик складывается. */
      bleedStacks?: number;
      poisonStacks?: number;
      /** Урон масла с клинка: один слот, новое масло заменяет старое. */
      oilType: OilKind | null;
      oilRounds: number;
      /** Сила масла: тик огня и льда, разовый урон магии, −броня раскола, % остроты. */
      oilPower?: number;
      /** Доля снижения атак врага (масло льда). */
      oilCut?: number;
      /** Раскол врага: плоское снижение брони и доля брони, раунды. Приёмы первой партии. */
      breakFlat?: number;
      breakPct?: number;
      breakRounds?: number;
      /** Снижения брони по источникам: разные складываются, повтор того же источника обновляет срок и значение. */
      breaks?: { source: string; flat: number; pct: number; rounds: number }[];
      /** Ловушка Охотника на врага: срабатывает на действие выбранного типа. */
      trap?: "any" | "attack" | "guard" | "special" | null;
      /** Побои: прибавка к получаемому врагом урону (накапливается), раунды. */
      beatMult?: number;
      beatRounds?: number;
      /** Слабое место (Тихий шаг): враг получает больше урона от ударов героя; % и раунды. */
      vulnRounds?: number;
      vulnPct?: number;
      /** Приёмы первой партии и второй: таймеры и флаги врага. */
      noGuard?: number; throwDown?: number; shatterRounds?: number; skipTurn?: number; feint?: number; noEvade?: number; markRounds?: number;
      swingDmg?: number; echoDue?: number; eruptRounds?: number; eruptTick?: number; eruptDown?: number; eruptWither?: number;
      drainRounds?: number; drainTick?: number;
      /** Сияние (Священный свет): раунды и величина тика — свет врагу и лечение герою. */
      shineRounds?: number; shineTick?: number;
      /** Накал шлака: раунды; горгулья в окаменении: 1 до её следующего хода. */
      heat?: number; petrified?: number; regenBlock?: number;
      /** Орк: подготовка — следующий удар не промахивается, пока герой не в защите. Огр: замах тупой хитрости. Разведчик: уклонение после отступа. */
      prepRounds?: number; trickWindup?: number; retreatEvade?: number;
      /** Призрачный огонёк: неосязаем до конца хода героя; удар героя проходит сквозь него, а бьёт его атака. */
      intangible?: number;
      /** Огненное дыхание: выдох в начале следующего хода дракона. */
      breathWindup?: number;
    };
    guard: boolean;
    /** Раунды, в которые враг вынужден держать защиту (свиток ужаса, бомба). */
    forceGuard: number;
    /** Прошлый ход врага закончился промахом: следующий ход — приём. */
    lastMiss: boolean;
    /** Ход, который враг выполнил в прошлый раз. Тот же приём подряд не повторяется, кроме обычной атаки. */
    lastMove?: EnemyMove | null;
    /** Крыса: зов стаи уже был за этот бой. */
    ruleUsed?: boolean;
    /** Костяной воин: щит поднят в этом раунде. */
    shield?: boolean;
    /** Пророк: ход, объявленный в начале раунда. */
    announced?: EnemyMove | null;
    /** Маг. барьер врага: поглощает удары героя первым (есть у Архиерея и Владыки Урны). */
    barrier?: number;
    barrierMax?: number;
    /** Скелет-страж: сколько ударов героя уже попало в него. Каждый третий полностью блокируется. */
    heroHits?: number;
    /** Полководец: броня после перерождения и сколько ходов героя она ещё действует. */
    warlordArmor?: number;
    warlordArmorTurns?: number;
    /** Маршал: тип действия героя, который он загадал в этом раунде. */
    guessAction?: "attack" | "guard" | "skill" | "item" | null;
    /** Ход героя должен закончиться после текущего действия (перерождение Лича, контрудар Маршала). */
    endHeroTurn?: boolean;
    /** Пожиратель Сводов: сколько порогов по 20% ОЗ уже сыграли. */
    quakesDone?: number;
    /** Скелет-страж: постоянная броня за заблокированные удары. */
    blockArmor?: number;
    /**
     * Общая перезарядка приёмов с негативными эффектами: номер раунда,
     * с которого приёмы снова доступны. 0 — приёмы не на перезарядке.
     */
    specialCooldown?: number;
    /** Раунд, до которого приём врага на личной перезарядке (тупая хитрость огра, атака воина). */
    moveUntil?: Partial<Record<EnemyMove, number>>;
    /** Следующий удар врага критический: гоблин-разведчик после промаха героя. */
    critNext?: boolean;
    /** Гоблин-разведчик уже отступал за бой. */
    retreatUsed?: boolean;
    /** Кобольд: сколько действий героя накопилось в злость на шум. */
    noise?: number;
    /** Сколько действий уже сделал враг: для приёмов, расписанных по ходам (орк, огр). */
    actsTaken?: number;
    /** Мимик-малыш спит, пока не получит первый урон. */
    dormant?: boolean;
    /** Засада (мимики-сундуки): первая атака врага не уклоняется. */
    ambushFirst?: boolean;
    /** Текущий ход врага — та самая засадная атака. */
    ambushLive?: boolean;
    /** Горгулья: окаменение уже применено за бой. */
    petrifyUsed?: boolean;
    /** Железный голем: боевой или защитный режим, переключается в начале хода врага. */
    ironMode?: "combat" | "defense";
    /** Голем-колосс: бонусная броня, которую герой снимает атаками. */
    colossusArmor?: number;
    /** Хранитель Загадок: сколько раз герой угадал его действие (каждый раз −25% к сопротивлению и укреплению). */
    sphinxDown?: number;
    /** Волколак: сколько ходов прожил; в каждый третий — перевоплощение. */
    turnsTaken?: number;
    rageTurn?: boolean;
  };
  p: {
    hp: number;
    maxHp: number;
    /** Эффекты надетых исследованных вещей для вкладки «Эффекты». Не меняются в бою. */
    itemEffects?: TabEffect[];
    /** Уровень героя: от него зависит множитель опыта за монстра. */
    level: number;
    armor: number;
    evade: number;
    ap: number;
    /** Выносливость: тратится действиями, восстанавливается в начале каждого хода героя (+20); между раундами не восстанавливается. */
    stamina: number;
    staminaMax: number;
    /** Маг. барьер сейчас и максимум на бой: поглощает урон первым, кроме ядов и кровотечения. */
    barrier: number;
    barrierMax: number;
    /** Удары по рукам для атаки; пусто — кулаки. */
    hands: HandStrike[];
    firstRoundApBonus: number;
    stats: Record<StatKey, number>;
    passives: string[];
    /** Навыки архетипа: ранги узлов дерева (узел → 1–3). */
    skillRanks: Record<string, number>;
    /** Счётчики навыков в бою: стаки, накопленная броня Стены, флаги хода и раунда. */
    skillState: Record<string, number>;
    hit: [number, number];
    /** Итоговый шанс крита без боевых эффектов (для ведомости). */
    critChance: number;
    critDamage: number;
    tenacity: number;
    magicResist: number;
    fortify: number;
    chanceLayers: Record<ChanceKey, ChanceLayers>;
    weaponName: string;
    /** Основное оружие лёгкое и с ЛОВ: ЛОВ идёт в плоский урон оружия. */
    weaponAgi: boolean;
    weaponSkill: WeaponSkillDef | null;
    /** Все приёмы героя в бою: приёмы надетых оружий и открытые узлы «Приём» дерева. */
    techniques: WeaponSkillDef[];
    /** Перезарядка каждого приёма по его id (в раундах). */
    techCds: Record<string, number>;
    epicSkills: EpicSkillDef[];
    epicCds: Record<string, number>;
    rareAffixes: RareAffixId[];
    legendaryPassives: LegendaryPassiveId[];
    gearEffects: GearEffectId[];
    gearPassives: GearPassiveId[];
    effectPower: Partial<Record<GearEffectId, number>>;
    /** Величина срабатывания яда, кровотечения, раскола, жара и обморожения (тик за ход или броня за удар). */
    effectValue: Partial<Record<GearEffectId, number>>;
    passivePower: Partial<Record<GearPassiveId, Record<string, number>>>;
    rareAffixPower: Partial<Record<RareAffixId, Record<string, number>>>;
    legendaryPower: Partial<Record<LegendaryPassiveId, Record<string, number>>>;
    epicSkillLevels: Partial<Record<EpicSkillId, number>>;
    /** Приёмы брони из надетых эпических и легендарных предметов. */
    armorSkills: ArmorSkillView[];
    armorCds: Record<string, number>;
    archetype: ArchetypeId | null;
    gearHands: 1 | 2;
    gearArchetype: ArchetypeId | null;
    intDiscount: number;
    immortalUsed: boolean;
    /** Счётчики за текущий ход героя: сбрасываются, когда очередь переходит дальше. */
    turnConsumables: number;
    turnScrolls: number;
    /** Предмет из сумки: не тратит выносливость. */
    turnPouch: number;
    /** Концентрация 0–7: мощная атака −1, обычная 0, безопасная +1, приём −1, расходник +1, защита +2; при 5 — спец-приём архетипа. */
    concentration: number;
    /** Регенерация за ход героя из снаряжения (срабатывает в начале каждого хода). */
    regenTurn?: number;
    statuses: {
      wound: number;
      /** Проклятие от загадки Сфинкса: снимается вместе с барьером. */
      riddleCurse?: number;
      /** Наложения кровотечения: урон за тик складывается. */
      woundStacks?: number;
      curse: number;
      cursePower?: number;
      poison: number;
      /** Наложения яда: урон за тик складывается. */
      poisonStacks?: number;
      rage: number;
      sundered: number;
      /** Гниение: слои брони (не больше двух) и раунды до конца. */
      rot?: number;
      rotRounds?: number;
      stunAp: number;
      smoke: number;
      /** Ветки навыков: щит Стены щитов и раунд, в котором он выдан. */
      /** Тень 5: раунд, в котором уже был контрудар. Уклонение в раунде: dodgedRound. */
      shadowCounterRound?: number;
      dodgedRound?: number;
      /** Опутан паутиной: кроме «выбраться» ничего нельзя. */
      webbed?: number;
      /** Харчок тролля: яд держится, и действия героя стоят +5 выносливости. */
      spit?: number;
      /** Непреклонность 5: использован ли «Последний рубеж». */
      lastStandUsed?: number;
      /** Чтение вслух (Списки B): первый созданный свиток в бою уже применён дважды. */
      readAloudUsed?: number;
      /** Раунды действия зелья скорости: +1 ход в раунде. */
      haste: number;
      /** Приёмы героя: таймеры и флаги между ходами (живут в statuses, клонируются вместе с ним). */
      fencingTurns?: number; counterNext?: number; counterTurns?: number; shadowCharges?: number;
      /** Комбо Дуэлянта: стаки 0–5 и раунд, в котором герой последний раз бил. */
      comboStacks?: number; comboRound?: number;
      /** Раунд, в котором враг последний раз атаковал героя (приём «Встречный выпад»). */
      incomingRound?: number;
      wallRounds?: number; prepRounds?: number; prepared?: number; bubbleTurns?: number; bubbleAbsorbed?: number;
      rainRounds?: number; halfDmg?: number; roarRounds?: number; noEvade?: number; nextPierce?: number; gripTurn?: number;
      throwPending?: number; turnActs?: number; turnDealt?: number; ignoreArmorNow?: number;
      /** Кровавый путь: Клятва крови (+25% атаки, ходы), Кровяной покров (барьер, ходы и величина), Призыв пакта (+концентрация), Короткий пакт (следующая атака). */
      bloodOathTurns?: number; bloodVeilTurns?: number; bloodVeilAmt?: number; pactCallGain?: number; shortPactNext?: number;
      /** Раунды каменной кожи: входящий урон −30%. */
      stone: number;
      /** Бастион: тоник железной кожи. */
      ironTonic: number;
      /** Каменная стойка (Великан, T3): защита держится ещё один ход героя. */
      stoneRounds?: number;
      /** Сияние на герое (Исцеление светом): раунды и величина лечения за раунд. */
      shineRounds?: number; shineTick?: number;
      /** Лесной покров (Природа, T3): +20% сопротивления магии. */
      coverRounds?: number;
      /** Зелье регенерации: +5 здоровья за раунд. */
      regenPotion: number;
      /** Зелье стойкости: +25% к сопротивлению эффектам. */
      resistPotion: number;
      /** Вампирская кровь: сколько ударов ещё похищают жизнь. */
      vampHits: number;
      /** Зелья иммунитета: сколько ходов защищает от каждого эффекта. */
      immune: Partial<Record<ImmunityEffect, number>>;
      /** Сопротивление эффекту: шанс (0–1), что эффект не наложится, и сколько раундов действует. */
      resistFx?: Partial<Record<ImmunityEffect, { chance: number; rounds: number }>>;
      /** Слот очереди (раунд × 1000 + индекс), в котором уже пили зелье выносливости. */
      staminaPotionSlot?: number;
      /** Эликсиры с таймером: вампиризм и точность. Значение и раунды. */
      buffs?: Partial<Record<"vamp" | "magic_vamp" | "sure_hit", { value: number; rounds: number }>>;
      /** Каменная кожа: доля снижения входящего урона (по умолчанию 0.3). */
      stonePct?: number;
      /** Ярость: прибавка за каждые 10% недостающего ОЗ, в процентах (по умолчанию 10). */
      rageStep?: number;
      /** Варвар: кровавая ярость (вампиризм оружием). */
      bloodRage: number;
      /** Ассасин: масло быстрого клинка. */
      quickblade: number;
      /** Смазанный клинок: вид урона масла и раунды, в которые оружие смазано (1). */
      oilType: OilKind | null;
      oilRounds: number;
      /** Сила масла: тик огня и льда, разовый урон магии, −броня раскола, % остроты. */
      oilPower?: number;
      /** Доля снижения атак врага (масло льда). */
      oilCut?: number;
      /** Колдун: эликсир пакта (урон приёмов). */
      pactElixir: number;
      /** Полная защита от урона (свитки/приёмы архимага). */
      fullGuard: number;
      /** Неуязвимость (спец-приём колдуна): поглощает удары, приёмы и периодический урон. */
      invulnerable: number;
      /** Броня стойки, которая добавится к следующей обычной атаке бастиона (один раз). */
      bulwarkStrike: number;
      /** Неуловимость: физические атаки врага проходят мимо, раунды. */
      evadeTurn: number;
      /** Ответный замах: каждый физический удар врага, который прошёл, получает ответ, раунды. */
      counterTurn: number;
      /** Временная броня от приёмов бастиона. */
      tempArmor: number;
      /** Гарантированное уклонение от следующей атаки. */
      dodgeNext: number;
      /** Дополнительные ходы в следующем раунде. */
      shadowStep: number;
      /** Слои горения огненных недр: усилиются в начале каждого своего хода. */
      burning: number;
      /** Тик периодического урона героя, задан источником. */
      woundTick: number; poisonTick: number; burnTick: number; chillTick: number; curseTick: number;
      /** Горение как негативный эффект: периодический урон, величину задаёт источник. */
      burn: number;
      /** Обморожение: лечение −50% и периодический урон. */
      chill: number;
      /** Страх: автоматическая защита в ход цели. Не обновляется, пока держится. */
      fear: number;
      /** Иммунитет к страху после окончания: 1 раунд. */
      fearImmune: number;
      /** Увядание: лечение переходит в магический урон. */
      wither: number;
      /** Холодное касание призрака: раунды, в которые лечение не действует. */
      noHeal: number;
      /** Мрак вампира: до конца раунда половина твоих атак уходит мимо. */
      darkness: number;
      /** Слабость вампира: наложения за бой; твой урон от обычных атак −WEAKNESS_STEP за каждое. */
      weakness?: number;
      /** Печати босса: запрет действий в следующий ход игрока. */
      sealItems: number;
      sealSkills: number;
      sealAttack: number;
      /** Новые эффекты: замедление, побои, ослабление, разрушение, иссушение (раунды). */
      slow: number; beat: number; weaken: number; shatter: number; drain: number;
    };
    guard: boolean;
    firstAttackDone: boolean;
  };
  bag: Record<string, number>;
  /** Предметы из сумки (до пяти слотов): не тратят выносливость. */
  pouch: string[];
  /** Созданное в бою (свитки архимага, расходники дуэлянт): лежит в bag, герою после боя не переходит. */
  conjured: Record<string, number>;
  queue: ("p" | "e")[];
  idx: number;
  round: number;
  /** Пророк: последний приём героя и повтор подряд. */
  lastSkill?: string | null;
  /** Повторение: последний приём героя или свиток. */
  lastRepeat?: { kind: "tech"; ws: WeaponSkillDef } | { kind: "item"; id: string } | null;
  /** Ветки навыков: удар не промахивается и не уклоняется (Тень 3, Зверь 5). Ставится на один ход атаки. */
  skillNoMiss?: boolean;
  /** Ветки навыков: доля брони врага, которую игнорирует атака (Таран 3). */
  armorIgnore?: number;
  /** Созданные в бою свитки (Пожар B: горение от свитков +1 за каждый, до 5). */
  scrollsMade?: number;
  repeatSkill?: boolean;
  /** Плачущая тень: броня поглощает не больше половины удара. */
  piercing?: boolean;
  log: LogLine[];
  over: null | "win" | "lose" | "flee";
  fleeRate: number;
  loot: { gold: number; items: string[]; gear: GearItem[]; xp: number };
  /** Вспышки чисел за текущий шаг боя: все тики и удары, сбрасываются перед ходом героя. */
  flashes: BattleFlash[];
}

/** Вид атаки: рискованная — максимум урона и меткость −15, обычная — как раньше, безопасная — минимум и меткость +15. */
export type AttackKind = "risky" | "normal" | "safe";
export const ATTACK_KINDS: AttackKind[] = ["risky", "normal", "safe"];
export const ATTACK_KIND_META: Record<AttackKind, { name: string; short: string; desc: string; accuracy: number }> = {
  risky: { name: "Рискованная", short: "Мощный", desc: "Максимум урона оружия, меткость −15%.", accuracy: -15 },
  normal: { name: "Обычная", short: "Обычный", desc: "Обычный разброс урона, меткость не меняется.", accuracy: 0 },
  safe: { name: "Безопасная", short: "Точный", desc: "Минимум урона оружия, меткость +15%.", accuracy: 15 },
};

/** Базовая меткость по весу оружия; кулаки бьют как лёгкое оружие. */
export const WEAPON_ACCURACY: Record<GearClass, number> = { light: 80, medium: 75, heavy: 65 };
/** Меткость героя не выходит за эти пределы (в процентах). */
export const ACCURACY_MIN = 5;
export const ACCURACY_MAX = 95;

export type PlayerAction =
  | { type: "attack"; kind?: AttackKind }
  | { type: "weapon_skill"; id?: string }
  | { type: "epic_skill"; id: EpicSkillId }
  | { type: "armor_skill"; id: string }
  | { type: "item"; id: string }
  | { type: "guard" }
  | { type: "archetype_skill" }
  | { type: "flee"; rate?: number }
  | { type: "struggle" }
  | { type: "end_turn" }
  /** Дуэлянт (Охотник): тип действия врага для ловушки; ход не тратится. */
  | { type: "trap_pick"; index: number };

let flashSeq = 0;

export function getEquippedGear(pl: Player): Record<Slot, GearItem | null> {
  const byUid = new Map(pl.armory.map((g) => [g.uid, g]));
  const out = {} as Record<Slot, GearItem | null>;
  for (const slot of SLOT_ORDER) {
    const uid = pl.equip[slot];
    out[slot] = uid ? (byUid.get(uid) ?? null) : null;
  }
  return out;
}

/** Снаряжение во всех ячейках (для сводки характеристик). */
export function equippedList(pl: Player): GearItem[] {
  const eq = getEquippedGear(pl);
  return SLOT_ORDER.map((s) => eq[s]).filter((g): g is GearItem => !!g);
}

/** Один удар оружия в руке: отдельная атака со своим броском, стоимостью и эффектами. */
export interface HandStrike {
  lo: number;
  hi: number;
  /** ЛОВ идёт в плоский урон этого удара (лёгкое оружие с основной ЛОВ). */
  agi: boolean;
  /** Выносливость за удар. */
  cost: number;
  /** Средний урон: по нему выбирается сильнейшее оружие для приёмов. */
  power: number;
  name: string;
  /** Вес оружия: от него базовая меткость удара. */
  cls: GearClass;
}

export interface DerivedStats {
  maxHp: number;
  ap: number;
  /** Выносливость на раунд (максимум). */
  staminaMax: number;
  /** Удары по рукам; пусто — кулаки. */
  hands: HandStrike[];
  /** Дополнительные ходы первого раунда от пассивов/легендарных свойств, не от ускорения предметов. */
  firstRoundApBonus: number;
  armor: number;
  evade: number;
  hit: [number, number];
  weaponName: string;
  weaponSkill: WeaponSkillDef | null;
  /** Все приёмы героя: приёмы надетых оружий и открытые узлы «Приём» дерева. */
  techniques: WeaponSkillDef[];
  /** Названия вещей во всех ячейках — для карточки характеристик. */
  gearNames: Partial<Record<Slot, string>>;
  rareAffixes: RareAffixId[];
  epicSkills: EpicSkillDef[];
  armorSkills: ArmorSkillView[];
  legendaryPassives: LegendaryPassiveId[];
  gearEffects: GearEffectId[];
  gearPassives: GearPassiveId[];
  effectPower: Partial<Record<GearEffectId, number>>;
  effectValue: Partial<Record<GearEffectId, number>>;
  passivePower: Partial<Record<GearPassiveId, Record<string, number>>>;
  rareAffixPower: Partial<Record<RareAffixId, Record<string, number>>>;
  legendaryPower: Partial<Record<LegendaryPassiveId, Record<string, number>>>;
  epicSkillLevels: Partial<Record<EpicSkillId, number>>;
  archetype: ArchetypeId | null;
  gearHands: 1 | 2;
  gearArchetype: ArchetypeId | null;
  intDiscount: number;
  critChance: number;
  critDamage: number;
  tenacity: number;
  magicResist: number;
  fortify: number;
  chanceLayers: Record<ChanceKey, ChanceLayers>;
  hpBonus: number;
  /** Маг. барьер: сумма брони на ИНТ; в бою восстанавливается до этого значения. */
  barrierBonus: number;
  /** Регенерация снаряжения за ход героя (сумма параметров брони и аксессуаров). */
  regenPerTurn: number;
  armorBonus: number;
  evadeBonus: number;
  strFlat: number;
  /** Основное оружие лёгкое и с ЛОВ: ЛОВ идёт в плоский урон оружия. */
  weaponAgi: boolean;
}

/**
 * Приёмы героя в бою: сначала приёмы оружия в руках (по одному на id), затем открытые узлы
 * «Приём» дерева архетипа. Приём из дерева работает с любым оружием: уровень берётся у основного.
 */
function buildTechniques(
  pl: Player,
  handSkills: { skill: WeaponSkillDef; source: string }[],
  mainLevel: number,
): WeaponSkillDef[] {
  const out: WeaponSkillDef[] = [];
  const seen = new Set<string>();
  for (const { skill, source } of handSkills) {
    if (seen.has(skill.id)) continue;
    seen.add(skill.id);
    out.push({ ...skill, source });
  }
  if (pl.archetype) {
    for (const branch of skillBranchesOf(pl.archetype)) {
      for (const node of branch.nodes) {
        if (node.kind !== "technique" || !node.technique || seen.has(node.technique)) continue;
        if (skillRankOf(pl, node.id) < 1) continue;
        const raw = WEAPON_TECHNIQUES[node.technique];
        if (!raw) continue;
        seen.add(node.technique);
        out.push({ ...techniqueDefFor(raw, mainLevel, raw.scaleStat, Boolean(raw.magic)), source: "дерево навыков" });
      }
    }
  }
  return out;
}

export function derived(pl: Player): DerivedStats {
  const eq = getEquippedGear(pl);

  const rareAffixes: RareAffixId[] = [];
  const epicSkills: EpicSkillDef[] = [];
  const armorSkills: ArmorSkillView[] = [];
  const legendaryPassives: LegendaryPassiveId[] = [];
  const gearEffects: GearEffectId[] = [];
  const gearPassives: GearPassiveId[] = [];
  const effectPower: Partial<Record<GearEffectId, number>> = {};
  const effectValue: Partial<Record<GearEffectId, number>> = {};
  const passivePower: Partial<Record<GearPassiveId, Record<string, number>>> = {};
  const rareAffixPower: Partial<Record<RareAffixId, Record<string, number>>> = {};
  const legendaryPower: Partial<Record<LegendaryPassiveId, Record<string, number>>> = {};
  const epicSkillLevels: Partial<Record<EpicSkillId, number>> = {};
  let gearHands: 1 | 2 = 1;
  let gearArchetype: ArchetypeId | null = null;
  const gearNames: Partial<Record<Slot, string>> = {};

  let hpBonus = 0;
  let barrierBonus = 0;
  let regenPerTurn = 0;
  let armorBonus = 0;
  /* Тяжёлые предметы на герое: Тяжёлая опора (Стена, P5) даёт броню за каждый. */
  let heavyGear = 0;
  let evadeBonus = 0;
  let hitLo = 0;
  let hitHi = 0;
  let mainName = "Кулаки";
  let weaponSkill: WeaponSkillDef | null = null;
  /* Приёмы каждого оружия в руках: у двух клинков свои приёмы, оба доступны в бою. */
  const handSkills: { skill: WeaponSkillDef; source: string }[] = [];
  /* Основное оружие лёгкое и требует ЛОВ: тогда его урон получает +1 за очко ЛОВ (как СИЛ). */
  let mainAgiWeapon = false;
  const hands: HandStrike[] = [];

  for (const slot of SLOT_ORDER) {
    const g = eq[slot];
    if (!g) continue;
    if (gearClassFor(g) === "heavy") heavyGear += 1;
    gearNames[slot] = (GEAR_BASES[g.baseId] ?? { name: "Предмет" }).name;
    const st = scaledGearStats(g);
    hpBonus += st.hp ?? 0;
    barrierBonus += st.barrier ?? 0;
    armorBonus += st.armor ?? 0;
    evadeBonus += st.evade ?? 0;
    regenPerTurn += st.regen ?? 0;

    /* Урон считают обе руки: двуручник один, в паре — правая + левая.
     * Оружие в левой руке наносит вдвое меньше: его вклад делится пополам. */
    const isHand = slot === "mainHand" || slot === "offHand";
    if (isHand && st.dmg) {
      const handMult = slot === "offHand" ? 0.5 : 1;
      const lo = Math.round(st.dmg[0] * handMult);
      const hi = Math.round(st.dmg[1] * handMult);
      hitLo += lo;
      hitHi += hi;
      const cls = gearClassFor(g);
      hands.push({
        lo,
        hi,
        agi: cls === "light" && gearAffinity(g) === "agi",
        cost: weaponStaminaCost(cls),
        power: (lo + hi) / 2,
        name: st.base.name,
        cls,
      });
      if (st.skill) handSkills.push({ skill: st.skill, source: st.base.name });
      if (slot === "mainHand") {
        mainName = st.base.name;
        weaponSkill = st.skill;
        mainAgiWeapon = gearClassFor(g) === "light" && gearAffinity(g) === "agi";
      } else if (!weaponSkill) {
        weaponSkill = st.skill;
      }
    }

    if (slot === "mainHand") {
      gearHands = effectiveHands(g);
      gearArchetype = GEAR_BASES[g.baseId]?.archetype ?? null;
    }
    if (!g.identified) continue;
    const itemLevel = g.level ?? 1;
    if (g.effects) {
      gearEffects.push(...g.effects);
      for (const id of g.effects) {
        /* «Ускорение» имеет смысл только на эпической вещи с 5 уровня. */
        if (id === "ap" && !canRollExtraAp(g.rarity, itemLevel)) continue;
        const value = effectMagnitude(id, itemLevel, g.effectRolls?.[id]);
        /* Дополнительные ходы не складываются: берём самое большое значение. */
        if (id === "ap") effectPower[id] = Math.max(effectPower[id] ?? 0, value);
        else effectPower[id] = (effectPower[id] ?? 0) + value;
        /* Тик яда, кровотечения, раскола, жара и обморожения: сильнейший предмет задаёт величину срабатывания. */
        const tick = effectTickMagnitude(id, itemLevel);
        if (tick > 0) effectValue[id] = Math.max(effectValue[id] ?? 0, tick);
      }
    }
    if (g.passive) {
      gearPassives.push(g.passive);
      const cur = passivePower[g.passive] ?? {};
      for (const key of Object.keys(GEAR_PASSIVE_BASE[g.passive])) {
        cur[key] = Math.max(cur[key] ?? 0, passiveMagnitude(g.passive, key, itemLevel));
      }
      passivePower[g.passive] = cur;
    }
    if (g.rareAffix) {
      rareAffixes.push(g.rareAffix);
      const cur = rareAffixPower[g.rareAffix] ?? {};
      for (const key of ["ratio", "chance", "damage", "heal", "armor", "evade", "hp"]) {
        const v = rareAffixMagnitude(g.rareAffix, key, itemLevel);
        if (v) cur[key] = (cur[key] ?? 0) + v;
      }
      rareAffixPower[g.rareAffix] = cur;
    }
    if (g.epicSkill) {
      if (!epicSkills.some((e) => e.id === g.epicSkill)) epicSkills.push({ ...EPIC_SKILLS[g.epicSkill], intReq: techniqueIntReq(itemLevel, gearAffinity(g)) });
      epicSkillLevels[g.epicSkill] = Math.max(epicSkillLevels[g.epicSkill] ?? 1, itemLevel);
    }
    const armorView = armorSkillFor(g);
    if (armorView && !armorSkills.some((a) => a.id === armorView.id)) armorSkills.push(armorView);
    if (g.legendaryPassive) {
      legendaryPassives.push(g.legendaryPassive);
      const cur = legendaryPower[g.legendaryPassive] ?? {};
      for (const key of ["damage", "ap", "spellDamage", "intDiscount", "hp", "armor"]) {
        const v = legendaryMagnitude(g.legendaryPassive, key, itemLevel);
        if (v) cur[key] = Math.max(cur[key] ?? 0, v);
      }
      legendaryPower[g.legendaryPassive] = cur;
    }
  }

  const hasPassive = (id: string) => pl.passives.includes(id);
  const mightHp = rareAffixPower.might?.hp ?? 0;
  const swiftEvade = (rareAffixPower.swift?.evade ?? 0) / 100;
  const titanHp = legendaryPower.titan_heart?.hp ?? 0;
  const titanArmor = legendaryPower.titan_heart?.armor ?? 0;
  /* Плоский бонус оружия: СИЛ всегда, ЛОВ — если основное оружие лёгкое и с ЛОВ. */
  const strFlat = statDamage(pl.stats.str, pl.passives) + (mainAgiWeapon ? pl.stats.agi : 0);
  /* Благословение священника на поход: здоровье, броня и шансы из blessingEffect. */
  const bless = blessingEffect(pl.blessing);
  const baseHp = statHealth(pl.stats.str, pl.passives) + hpBonus + (hasPassive("iron_will") ? 22 : 0) + mightHp + titanHp;
  /* Колдун 5 «Тёмный пакт»: живучесть +10% от базы здоровья. */
  const pactLife = hasPassive("arch_warlock_5") ? Math.round(baseHp * 0.1) : 0;
  /* Великан, Большой запас (P5): макс. ОЗ +% от базы. */
  const giantVault = (pl.skillRanks?.giant_p5 ?? 0) > 0 ? Math.round(baseHp * (skillNum(pl.skillRanks, "giant_p5", "pct") / 100)) : 0;
  const maxHp = baseHp + (bless.hpPct ? Math.round(baseHp * bless.hpPct) : 0) + pactLife + giantVault;

  const chanceLayers = emptyChanceLayers();
  chanceLayers.evade.stats.push(statEvasion(pl.stats.agi));
  if (bless.evade) chanceLayers.evade.effects.push(bless.evade);
  if (bless.crit) chanceLayers.crit.effects.push(bless.crit);
  /* Уклонение от брони и аксессуаров: лёгкая броня и ловкие украшения. */
  if (evadeBonus > 0) chanceLayers.evade.items.push(evadeBonus);
  chanceLayers.crit.stats.push(statCritChance(pl.stats.agi));
  chanceLayers.tenacity.stats.push(statTenacity(pl.stats.str));
  chanceLayers.magicResist.stats.push(statMagicResist(pl.stats.int));

  // Слой предметов: каждое свойство применяется последовательно.
  for (const slot of SLOT_ORDER) {
    const g = eq[slot];
    if (!g || !g.identified) continue;
    const lvl = g.level ?? 1;
    for (const id of g.effects ?? []) {
      const v = effectMagnitude(id, lvl, g.effectRolls?.[id]) / 100;
      if (id === "crit_chance") chanceLayers.crit.items.push(v);
      if (id === "fortify") chanceLayers.fortify.items.push(v);
      if (id === "magic_resist") chanceLayers.magicResist.items.push(v);
      if (id === "evade") chanceLayers.evade.items.push(v);
      if (id === "resist") chanceLayers.tenacity.items.push(v);
    }
  }

  // Слой эффектов: пассивы, архетипы и легендарные свойства.
  if (hasPassive("shadow_dance")) chanceLayers.evade.effects.push(0.15);
  if (swiftEvade > 0) chanceLayers.evade.effects.push(swiftEvade);
  if (hasPassive("saboteur")) chanceLayers.crit.effects.push(0.2);
  if (rareAffixPower.crit?.chance) chanceLayers.crit.effects.push(rareAffixPower.crit.chance / 100);
  if (passivePower.precision?.crit) chanceLayers.crit.effects.push(passivePower.precision.crit / 100);
  if (hasPassive("arch_bulwark_5")) chanceLayers.tenacity.effects.push(0.15);
  if (hasPassive("arch_barbarian_5")) chanceLayers.tenacity.effects.push(0.10);
  if (passivePower.fortress?.resist) {
    chanceLayers.fortify.effects.push(passivePower.fortress.resist / 100);
    chanceLayers.magicResist.effects.push(passivePower.fortress.resist / 100);
  }

  /* Ходы героя за раунд: 1 + ЛОВ (блоков действий) + ускорение предметов. Действия внутри блока тратят выносливость. */
  const ap = Math.max(1, statActions(pl.stats.agi)) + Math.min(MAX_EXTRA_AP, effectPower.ap ?? 0);
  let firstRoundApBonus = 0;
  for (const slot of SLOT_ORDER) {
    const g = eq[slot];
    if (!g || !g.identified) continue;
    const lvl = g.level ?? 1;
    if (g.passive === "assassin_shadow") firstRoundApBonus += passiveMagnitude("assassin_shadow", "ap", lvl);
    if (g.legendaryPassive === "time_weaver") firstRoundApBonus += legendaryMagnitude("time_weaver", "ap", lvl);
  }
  const armor = Math.max(0, armorBonus) + titanArmor + bless.armor + heavyGear * skillNum(pl.skillRanks, "wall_p5", "armor");
  const evade = staticChance(chanceLayers.evade);
  const hit: [number, number] = hitLo > 0 ? [hitLo, hitHi] : [2, 4];
  const critChance = staticChance(chanceLayers.crit);
  const critDamage = 2 + statCritDamage(pl.stats.agi) + (effectPower.crit_mult ?? 0) / 100;
  const tenacity = staticChance(chanceLayers.tenacity);
  const magicResist = staticChance(chanceLayers.magicResist);
  const fortify = staticChance(chanceLayers.fortify);
  const intDiscount = (hasPassive("scribe") ? 1 : 0) + (legendaryPower.archmage_blood?.intDiscount ?? 0);

  return {
    maxHp,
    ap,
    staminaMax: comboStaminaMax(pl),
    hands,
    armor,
    evade,
    hit,
    weaponName: mainName,
    weaponSkill,
    techniques: buildTechniques(pl, handSkills, eq.mainHand ? clampGearLevel(eq.mainHand.level) : 1),
    gearNames,
    rareAffixes,
    epicSkills,
    armorSkills,
    legendaryPassives,
    gearEffects,
    gearPassives,
    effectPower,
    effectValue,
    passivePower,
    rareAffixPower,
    legendaryPower,
    epicSkillLevels,
    archetype: pl.archetype ?? null,
    gearHands,
    gearArchetype,
    intDiscount,
    critChance,
    critDamage,
    tenacity,
    magicResist,
    fortify,
    chanceLayers,
    hpBonus,
    barrierBonus,
    regenPerTurn,
    armorBonus,
    evadeBonus,
    strFlat,
    weaponAgi: mainAgiWeapon,
    firstRoundApBonus,
  };
}

/** Ускорение предмета: дополнительные ходы в каждом раунде. */
export function gearExtraAp(g: GearItem): number {
  if (!g.identified || !g.effects?.includes("ap")) return 0;
  /* Свойство доп. ходов бывает только у эпического снаряжения с 5 уровня. */
  if (!canRollExtraAp(g.rarity, g.level ?? 1)) return 0;
  return Math.min(MAX_EXTRA_AP, effectMagnitude("ap", g.level ?? 1, g.effectRolls?.ap));
}

/**
 * Очередь ходов: раунд — это отрезок, который каждая сторона делит на равные
 * доли. Ход героя наступает в точках 1/P, 2/P, … , ход врага — в 1/E, 2/E, …;
 * кто ближе по отрезку, тот и действует. Так 5 против 2 дают П П В П П В П,
 * а не П П П В П В П: быстрый враг вклинивается между ударами, а не копится
 * в конце раунда.
 */
export function buildQueue(apP: number, apE: number): ("p" | "e")[] {
  const a = Math.max(1, Math.floor(apP));
  const c = Math.max(1, Math.floor(apE));
  const out: ("p" | "e")[] = [];
  let i = 0;
  let j = 0;
  let last: "p" | "e" | null = null;
  while (i < a || j < c) {
    let side: "p" | "e";
    if (i >= a) side = "e";
    else if (j >= c) side = "p";
    else {
      const pDue = (i + 1) / a;
      const eDue = (j + 1) / c;
      if (pDue < eDue) side = "p";
      else if (eDue < pDue) side = "e";
      /* Доли совпали — чередуем, чтобы никто не забирал все равные ходы. */
      else side = last === "p" ? "e" : "p";
    }
    if (side === "p") i++;
    else j++;
    out.push(side);
    last = side;
  }
  return out;
}

export function rollBoss(floor: number): EnemyDef {
  const idx = Math.min(BOSSES.length - 1, Math.max(0, floor - 1));
  return BOSSES[idx];
}

export interface SpawnedEnemy {
  def: EnemyDef;
  level: number;
  threat: Threat;
  /** Итоговый боевой тип после ограничений рода. */
  mtype: MonsterType;
  passive: EnemyPassive | null;
  moves: EnemyMove[];
  effects: GearEffectId[];
  effectPower: Partial<Record<GearEffectId, number>>;
  hp: number;
  ap: number;
  atk: [number, number];
  armor: number;
  gold: [number, number];
  xp: number;
  /** Характеристики СИЛ/ЛОВ/ИНТ. */
  stats: MonsterStats;
  /** Основа здоровья H до уровня и угрозы: 35 × T × R + 10 × СИЛ. */
  baseHp: number;
  /** Основа удара: 10 × T × R + 1 × СИЛ, до уровня и угрозы. */
  baseAtk: number;
}

const SPECIAL_MOVES: EnemyMove[] = ["wound", "curse", "drain", "sunder", "bell_stun"];

/** Печати (немота, забвение, оковы) — только у стражей лестниц и катастроф. */
export const SEAL_MOVES: EnemyMove[] = ["seal_items", "seal_skills", "seal_attack"];

/** Кому положены печати: боссу и катастрофе. У обычного монстра и «ужаса» их нет. */
export function mayHaveSeals(isBoss: boolean, threat: Threat): boolean {
  return isBoss || threat === "catastrophe";
}

/** Спавн монстра: уровень (этаж ±1, на первом этаже возможен 0), угроза (80/15/5). */

/** Нижняя граница здоровья обычного монстра. Боссы не затрагиваются. */
export const NORMAL_MIN_HP = 35;

/** Обычные монстры первых этажей слабее: удар ×0.75 на этажах 1–3. С 4-го этажа — как прежде. Боссы не затрагиваются. */
export const EARLY_FLOOR_LAST = 3;
export const EARLY_FLOOR_ATK_MULT = 0.75;

export function spawnEnemy(
  floor: number,
  isBoss = false,
  rng: () => number = Math.random,
  forcedThreat?: Threat,
  forcedEnemyId?: string,
): SpawnedEnemy {
  /* Вид задаётся заданием (убить или принести с существа); иначе — случайный по этажу. */
  const forced = !isBoss && forcedEnemyId ? ENEMIES.find((e) => e.id === forcedEnemyId) : undefined;
  const def = isBoss ? rollBoss(floor) : forced ?? rollEnemy(floor, rng);
  const threat: Threat = isBoss ? "catastrophe" : forcedThreat ?? rollThreat(rng, floor);
  const level = isBoss ? floor : rollMonsterLevel(floor, rng);
  const meta = THREAT_META[threat];

  /* Тип задаёт профиль: сильные крепче и бьют тяжелее, ловкие уклоняются и
     получают лишний ход, умные держат урон на приёмах. Род ограничивает тип:
     конструкт бывает только сильным. */
  const mtype = coerceMonsterType(def.race, def.type);
  const typeMeta = MONSTER_TYPE_META[mtype];
  /* Характеристики кидаются сразу после вида и уровня: угроза не меняет раскладку, у одной твари она одна. */
  const stats = rollMonsterStats(mtype, level, rng);
  /* Здоровье: H = 35 × T × R + 10 × СИЛ; дальше ОЗ = H × L × Ут. R — случайный множитель рода, T — типа. */
  const raceHp = rollRaceHpMult(def.race, rng);
  const baseHp = BASE_HP * typeMeta.hpMult * raceHp + monsterHealthBonus(stats.str);
  /* Удар: def.atk = 10 × T × R + 1 × СИЛ; дальше × L × Угр. R — свой случайный множитель рода для удара. */
  /* Обычные: ОЗ выше медианы рода → удар ниже медианы, и наоборот (ОЗ уже брошено выше). Боссы — как прежде. */
  const raceAtk = isBoss
    ? rollRaceAtkMult(def.race, rng)
    : rollRaceAtkMultOpposite(def.race, raceHpIsHigh(def.race, raceHp), rng);
  const baseAtk = BASE_ATK * typeMeta.hpMult * raceAtk + monsterDamageBonus(stats.str);

  // Шаг усиления падает на 0.05 за уровень, но не ниже ×1.05 (кроме ходов).
  const levelMult = enemyLevelMult(level);
  const scale = isBoss ? BOSS_META : meta;
  const earlyMult = !isBoss && floor <= EARLY_FLOOR_LAST ? EARLY_FLOOR_ATK_MULT : 1;
  const atkMult = levelMult * scale.atkMult * (def.id === "bone" ? 1 + 0.02 + 0.01 * level : 1) * earlyMult;
  const armorMult = scale.armorMult;

  /* Приёмы рода (запугивание, мрак, холодное касание, сила ада) есть у каждой твари. */
  const moves: EnemyMove[] = [...def.moves, ...raceBonusMoves(def.race)];
  /* «Без рода», умный: один лишний приём сверх набора. */
  if (def.race === "none" && mtype === "smart") {
    const extra = [NONE_SMART_MOVE, "multi", "heavy", "sunder"].find((mv) => !moves.includes(mv as EnemyMove)) as EnemyMove | undefined;
    if (extra) moves.push(extra);
  }
  if (!isBoss && threat !== "normal") {
    const need = threat === "catastrophe" ? 2 : 1;
    const pool = SPECIAL_MOVES.filter((mv) => !moves.includes(mv));
    while (pool.length && moves.filter((mv) => SPECIAL_MOVES.includes(mv)).length < need) {
      moves.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    }
  }

  const passiveId = isBoss
    ? def.passiveId
    : threat === "catastrophe"
      ? pick(Object.values(ENEMY_PASSIVES), rng).id
      : undefined;
  const passive = passiveId ? ENEMY_PASSIVES[passiveId] ?? null : null;
  const apBonus = passive?.id === "frenzy" ? 1 : 0;
  const threatXp = isBoss ? 1.6 : threat === "horror" ? 1.35 : threat === "catastrophe" ? 1.8 : 1;
  const effectCount = isBoss ? Math.max(1, floor) : threat === "catastrophe" ? 2 : 0;
  const effects = rollEnemyEffects(def, level, effectCount, rng);
  if (mayHaveSeals(isBoss, threat)) {
    /* Одна печать на тварь, и только та, которой у неё ещё нет. */
    const free = SEAL_MOVES.filter((mv) => !moves.includes(mv));
    if (free.length) moves.push(free[Math.floor(rng() * free.length)]);
  } else {
    /* Правило важнее данных: если обычной твари печать прописали в бестиарии,
       на поле она её не получит. */
    for (let k = moves.length - 1; k >= 0; k--) {
      if (SEAL_MOVES.includes(moves[k])) moves.splice(k, 1);
    }
  }

  /* Ходы: 1 всегда, у ловкого типа +1; ловкость добавляет ходы сверху. Видовые и родовые поправки сняты. */
  const apBase = 1 + typeMeta.apDelta + apBonus + (effects.includes("ap") ? effectMagnitude("ap", level) : 0);

  return {
    def,
    stats,
    level,
    threat,
    mtype,
    passive,
    moves,
    effects,
    effectPower: enemyEffectPower(effects, level),
    /* Обычные монстры держат минимум NORMAL_MIN_HP; боссы — как задано. */
    hp: isBoss ? Math.max(1, Math.round(baseHp * levelMult * scale.hpMult)) : Math.max(NORMAL_MIN_HP, Math.round(baseHp * levelMult * scale.hpMult)),
    baseHp,
    baseAtk,
    ap: Math.max(1, Math.min(10, apBase)) + monsterActionsBonus(stats.agi),
    /* Удар = def.atk × L × Угр с разбросом ±ATK_SPREAD. Минимума нет. */
    atk: [
      Math.max(1, Math.round(baseAtk * atkMult * (1 - ATK_SPREAD))),
      Math.max(1, Math.round(baseAtk * atkMult * (1 + ATK_SPREAD))),
    ],
    /* Броня: уровень плюс прибавка типа (у ловких она отрицательная). */
    armor: Math.max(0, Math.round(def.armor * levelMult * armorMult * raceArmorMult(def.race)) + typeMeta.armorDelta),
    gold: [
      Math.round(def.gold[0] * (1 + (floor - 1) * 0.5)),
      Math.round(def.gold[1] * (1 + (floor - 1) * 0.5)),
    ],
    xp: Math.max(1, Math.round(def.xp * Math.max(0.8, 1 + 0.12 * (level - 1)) * threatXp)),
  };
}

export function rollConsumableLoot(floor: number, count: number): string[] {
  const table: [string, number][] = [
    ["moss", 13],
    ["bone", 12],
    ["fire", 12],
    ["tear", 6],
    ["potion_s", 14],
    ["antidote", 8],
    ["throwing_knife", 8],
    ["poison_dart", 7],
    ["smoke_bomb", 5],
    ["blast_bomb", floor >= 2 ? 5 : 2],
    ["fear_vial", 3],
    ["potion_l", floor >= 6 ? 7 : 0],
    ["potion_m", floor >= 3 ? 6 : 0],
    ["potion_xl", floor >= 9 ? 5 : 0],
    ["stamina_s", floor >= 2 ? 6 : 0],
    ["stamina_m", floor >= 4 ? 6 : 0],
    ["stamina_l", floor >= 9 ? 5 : 0],
    ["antidote_poison", floor >= 3 ? 4 : 0],
    ["antidote_fear", floor >= 3 ? 4 : 0],
    ["antidote_curse", floor >= 3 ? 4 : 0],
    ["antidote_full", floor >= 6 ? 4 : 0],
    ["elixir_antidote_weak", floor >= 1 ? 4 : 0],
    ["elixir_fire_weak", floor >= 1 ? 4 : 0],
    ["elixir_rage_weak", floor >= 3 ? 4 : 0],
    ["elixir_courage_weak", floor >= 3 ? 4 : 0],
    ["elixir_skin_weak", floor >= 3 ? 4 : 0],
    ["elixir_vamp", floor >= 4 ? 4 : 0],
    ["elixir_spirit", floor >= 4 ? 4 : 0],
    ["elixir_accuracy", floor >= 5 ? 4 : 0],
    ["elixir_antidote", floor >= 5 ? 4 : 0],
    ["elixir_fire", floor >= 5 ? 4 : 0],
    ["elixir_skin", floor >= 6 ? 4 : 0],
    ["elixir_cold", floor >= 6 ? 4 : 0],
    ["elixir_courage", floor >= 6 ? 4 : 0],
    ["elixir_antidote_great", floor >= 7 ? 4 : 0],
    ["elixir_fire_great", floor >= 7 ? 4 : 0],
    ["elixir_cold_great", floor >= 7 ? 4 : 0],
    ["elixir_courage_great", floor >= 7 ? 4 : 0],
    ["elixir_rage", floor >= 8 ? 4 : 0],
    ["elixir_vamp_great", floor >= 8 ? 4 : 0],
    ["elixir_spirit_great", floor >= 8 ? 4 : 0],
    ["elixir_goddess_tear", floor >= 9 ? 4 : 0],
    ["oil_fire_bad", floor >= 2 ? 4 : 0],
    ["oil_sunder_bad", floor >= 2 ? 4 : 0],
    ["oil_edge_bad", floor >= 2 ? 4 : 0],
    ["oil_ice", floor >= 4 ? 4 : 0],
    ["oil_fire", floor >= 4 ? 4 : 0],
    ["oil_weak", floor >= 4 ? 4 : 0],
    ["oil_fatigue", floor >= 4 ? 4 : 0],
    ["oil_magic", floor >= 6 ? 4 : 0],
    ["oil_drain", floor >= 6 ? 4 : 0],
    ["oil_ice_good", floor >= 8 ? 4 : 0],
    ["oil_fire_good", floor >= 8 ? 4 : 0],
    ["oil_edge_good", floor >= 8 ? 4 : 0],
    ["oil_exhaust", floor >= 10 ? 4 : 0],
    ["scroll_spark", 8],
    ["scroll_fire", 7],
    ["scroll_heal", 6],
    ["scroll_shadow", floor >= 2 ? 4 : 2],
    ["scroll_frost", floor >= 2 ? 5 : 2],
    ["scroll_bolt", floor >= 3 ? 5 : 1],
    /* новые припасы и реагенты */
    ["scroll_terror", 5],
    ["scroll_snare", floor >= 2 ? 5 : 2],
    ["acid_vial", 6],
    ["holy_water", 5],
    ["bomb_flash", 4],
    ["dispel_powder", floor >= 2 ? 6 : 0],
    ["scroll_dispel", floor >= 3 ? 5 : 0],
    ["powder", 9],
    ["cloth", 8],
    ["root", 9],
    ["herb", 9],
    ["silk", floor >= 2 ? 6 : 3],
    ["fang", floor >= 2 ? 6 : 3],
    ["gland", 4],
    ["ember", floor >= 3 ? 5 : 2],
    ["serrated_knife", floor >= 2 ? 6 : 0],
    ["frost_bomb", floor >= 3 ? 5 : 0],
    ["blight_powder", floor >= 4 ? 5 : 0],
    ["wither_dust", floor >= 5 ? 4 : 0],
  ].filter(([id, w]) => (w as number) > 0 && (ITEMS[id as string]?.use ? supplyLevel(id as string) <= floor : true)) as [string, number][];
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const total = table.reduce((s, t) => s + t[1], 0);
    let r = Math.random() * total;
    for (const [id, w] of table) {
      r -= w;
      if (r <= 0) {
        out.push(id);
        break;
      }
    }
  }
  return out;
}

/**
 * Снаряжение из подземелья: сундук, событие карты или трофей босса.
 * Качество берётся из переданной таблицы (сундук / босс), изношенность — подземная:
 * нового не бывает, 75% изношенное и 25% ношенное.
 * Уровень вещи равен уровню монстра; у сундука остаётся уровнем модели.
 */
export function rollGearDrop(
  floor: number,
  weights: Record<GearItem["rarity"], number> = CHEST_RARITY_WEIGHTS,
  monsterLevel?: number,
  rng: () => number = Math.random,
): GearItem {
  const pool = Object.values(GEAR_BASES).filter((g) => g.minFloor <= floor + 1);
  const base = pick(pool.length ? pool : Object.values(GEAR_BASES), rng);
  return createGearItem({
    baseId: base.id,
    floor,
    level: monsterLevel === undefined ? undefined : Math.max(1, Math.min(10, Math.floor(monsterLevel))),
    rarityWeights: weights,
    wear: rollDungeonWear(rng),
    identified: false,
    rng,
  });
}

function clone(b: BattleState): BattleState {
  return {
    ...b,
    enemy: { ...b.enemy, statuses: { ...b.enemy.statuses }, moves: [...b.enemy.moves] },
    p: {
      ...b.p,
      epicCds: { ...b.p.epicCds },
      armorCds: { ...b.p.armorCds },
      chanceLayers: Object.fromEntries(
        Object.entries(b.p.chanceLayers).map(([k, v]) => [k, { stats: [...v.stats], items: [...v.items], effects: [...v.effects] }]),
      ) as Record<ChanceKey, ChanceLayers>,
      gearEffects: [...b.p.gearEffects],
      gearPassives: [...b.p.gearPassives],
      effectPower: { ...b.p.effectPower },
      effectValue: { ...b.p.effectValue },
      passivePower: Object.fromEntries(Object.entries(b.p.passivePower).map(([k, v]) => [k, { ...v }])),
      rareAffixPower: Object.fromEntries(Object.entries(b.p.rareAffixPower).map(([k, v]) => [k, { ...v }])),
      legendaryPower: Object.fromEntries(Object.entries(b.p.legendaryPower).map(([k, v]) => [k, { ...v }])),
      epicSkillLevels: { ...b.p.epicSkillLevels },
      passives: [...b.p.passives],
      skillRanks: { ...b.p.skillRanks },
      skillState: { ...b.p.skillState },
      statuses: { ...b.p.statuses, immune: { ...b.p.statuses.immune }, resistFx: { ...(b.p.statuses.resistFx ?? {}) }, buffs: { ...(b.p.statuses.buffs ?? {}) } },
    },
    bag: { ...b.bag },
    conjured: { ...b.conjured },
    log: b.log.slice(-70),
    queue: [...b.queue],
    loot: {
      ...b.loot,
      items: [...b.loot.items],
      gear: [...b.loot.gear],
    },
  };
}

function push(b: BattleState, text: string, kind: LogLine["kind"], dmg?: DamageElement) {
  const line: LogLine = { id: (b.log[b.log.length - 1]?.id ?? 0) + 1, text, kind };
  if (dmg) line.dmg = dmg;
  b.log = [...b.log.slice(-69), line];
}

function flash(b: BattleState, target: "p" | "e", kind: "hit" | "guard" | "miss" | "heal", amount: number, dmg?: DamageNumberType) {
  b.flashes = [...b.flashes, { id: ++flashSeq, target, kind, amount, ...(dmg ? { dmg } : {}) }];
}

export function newBattle(
  pl: Player,
  floor: number,
  isBoss = false,
  biome: BiomeId = "classic",
  torchTurns = 0,
  initialBurning = 0,
  forcedThreat?: Threat,
  forcedEnemyId?: string,
): BattleState {
  const d = derived(pl);
  const s = spawnEnemy(floor, isBoss, Math.random, forcedThreat, forcedEnemyId);
  const def = s.def;
  const firstRoundAp = d.ap + d.firstRoundApBonus +
    (pl.passives.includes("first_blood") ? 1 : 0) +
    (pl.passives.includes("arch_assassin_5") ? 1 : 0);

  const b: BattleState = {
    floor,
    biome: normalizeBiome(biome),
    torchTurns: Math.max(0, torchTurns),
    isBoss,
    enemy: {
      def,
      level: s.level,
      ...enemyBarrierStart(def.id, s.level),
      ...enemyStartState(def.id, s.level),
      threat: s.threat,
      mtype: s.mtype,
      hitsTaken: 0,
      furyUsed: false,
      fury: 0,
      depleted: 0,
      passive: s.passive,
      moves: s.moves,
      effects: s.effects,
      effectPower: s.effectPower,
      stats: s.stats,
      hp: s.hp,
      maxHp: s.hp,
      ap: s.ap,
      atk: s.atk,
      armor: s.armor,
      gold: s.gold,
      xp: s.xp,
      statuses: {
        chill: 0, bleed: 0, poison: 0, fear: 0, stunAp: 0, blight: 0, wither: 0, burning: 0,
        burn: 0, curse: 0, cursePower: 30, sundered: 0, bleedStacks: 0, poisonStacks: 0,
        bleedTick: 0, poisonTick: 0, burnTick: 0, chillTick: 0, curseTick: 0, blightTick: 0, oilTick: 0,
        oilType: null, oilRounds: 0, sealMoves: 0,
      },
      guard: false,
      forceGuard: 0,
      lastMiss: false,
      lastMove: null,
      specialCooldown: 0,
    },
    p: {
      hp: Math.max(1, pl.hp),
      maxHp: d.maxHp,
      level: Math.max(1, pl.level),
      armor: d.armor,
      evade: d.evade,
      ap: d.ap,
      stamina: carriedStamina(pl, d.staminaMax),
      staminaMax: d.staminaMax,
      barrier: d.barrierBonus + (pl.passives.includes("arch_archmage_10") ? 200 : 0),
      barrierMax: d.barrierBonus + (pl.passives.includes("arch_archmage_10") ? 200 : 0),
      hands: d.hands,
      firstRoundApBonus: d.firstRoundApBonus,
      stats: { ...pl.stats },
      passives: [...pl.passives],
      /* Навыки архетипа: ранги узлов дерева и счётчики боя (стаки, упор, флаги хода). */
      skillRanks: activeSkillRanks(pl),
      skillState: startSkillState(pl),
      itemEffects: heroItemEffects(equippedList(pl).filter((item) => item.identified)),
      hit: d.hit,
      weaponAgi: d.weaponAgi,
      critChance: d.critChance,
      critDamage: d.critDamage,
      tenacity: d.tenacity,
      magicResist: d.magicResist,
      fortify: d.fortify,
      chanceLayers: d.chanceLayers,
      weaponName: d.weaponName,
      weaponSkill: d.weaponSkill,
      techniques: d.techniques,
      techCds: {},
      epicSkills: d.epicSkills,
      epicCds: {},
      armorSkills: d.armorSkills,
      armorCds: {},
      rareAffixes: d.rareAffixes,
      legendaryPassives: d.legendaryPassives,
      gearEffects: d.gearEffects,
      gearPassives: d.gearPassives,
      effectPower: { ...d.effectPower },
      effectValue: { ...d.effectValue },
      passivePower: Object.fromEntries(Object.entries(d.passivePower).map(([k, v]) => [k, { ...v }])),
      rareAffixPower: Object.fromEntries(Object.entries(d.rareAffixPower).map(([k, v]) => [k, { ...v }])),
      legendaryPower: Object.fromEntries(Object.entries(d.legendaryPower).map(([k, v]) => [k, { ...v }])),
      epicSkillLevels: { ...d.epicSkillLevels },
      archetype: d.archetype,
      gearHands: d.gearHands,
      gearArchetype: d.gearArchetype,
      intDiscount: d.intDiscount,
      immortalUsed: false,
      regenTurn: d.regenPerTurn,
      turnConsumables: 0,
      turnScrolls: 0,
      turnPouch: 0,
      concentration: 0,
      statuses: {
        wound: pl.statuses.wound,
        woundStacks: pl.statuses.wound > 0 ? 1 : 0,
        curse: pl.statuses.curse,
        cursePower: pl.statuses.cursePower,
        poison: pl.statuses.poison,
        poisonStacks: pl.statuses.poison > 0 ? 1 : 0,
        rage: 0,
        sundered: 0,
        stunAp: 0,
        smoke: 0,
        haste: 0,
        stone: 0,
        ironTonic: 0,
        regenPotion: 0,
        resistPotion: 0,
        vampHits: 0,
        bloodRage: 0,
        quickblade: 0,
        oilType: null,
        oilRounds: 0,
        immune: {},
        pactElixir: 0,
        fullGuard: 0,
        invulnerable: 0,
        bulwarkStrike: 0,
        evadeTurn: 0,
        counterTurn: 0,
        tempArmor: 0,
        dodgeNext: 0,
        shadowStep: 0,
        burning: normalizeBiome(biome) === "fire" ? Math.max(0, initialBurning) : 0,
        burn: 0,
        woundTick: pl.statuses.woundTick ?? 0, poisonTick: pl.statuses.poisonTick ?? 0,
        burnTick: pl.statuses.burnTick ?? 0, chillTick: pl.statuses.chillTick ?? 0,
        curseTick: pl.statuses.curseTick ?? 0,
        chill: pl.statuses.chill ?? 0,
        fear: pl.statuses.fear ?? 0,
        fearImmune: 0,
        wither: pl.statuses.wither ?? 0,
        noHeal: 0,
        darkness: 0,
        sealItems: 0,
        sealSkills: 0,
        sealAttack: 0,
        slow: 0, beat: 0, weaken: 0, shatter: 0, drain: 0,
      },
      guard: false,
      firstAttackDone: false,
    },
    bag: { ...pl.bag },
    pouch: pouchIds(pl),
    conjured: {},
    queue: startQueue(def.id, buildQueue(firstRoundAp, s.ap)),
    idx: 0,
    round: 1,
    log: [],
    over: null,
    fleeRate: 0.7,
    loot: { gold: 0, items: [], gear: [], xp: s.xp },
    flashes: [],
  };

  if (isBoss) {
    push(b, `БОСС: ${def.name} преграждает спуск! Уровень ${s.level}, ходов: ${s.ap}. Сопротивление эффектам 25%.`, "sys");
  } else {
    const threatName = THREAT_META[s.threat].name;
    push(b, `${def.name} выходит из темноты. Уровень ${s.level}, угроза: ${threatName}. Ходов: ${s.ap}.`, "sys");
  }
  if (s.effects.length) {
    push(b, `Эффекты противника: ${s.effects.map((id) => GEAR_EFFECTS[id]?.name ?? id).join(", ")}.`, "sys");
  }
  if (s.passive) {
    push(b, `Пассивный эффект: ${s.passive.name} — ${s.passive.desc}`, "sys");
  }
  const rule = MONSTER_RULES[b.enemy.def.id];
  if (rule) push(b, `Правило: ${rule.title} — ${rule.text}`, "sys");
  prepareRoundRules(b);
  /* Запасливость (Лазутчик, P4): метательные кинжалы в начале боя. */
  if (skOn(b, "scout_p4")) for (let k = 0; k < skv(b, "scout_p4", "count"); k++) addConjured(b, "throwing_knife");
  beginTurn(b);
  return b;
}

const hasPassive = (b: BattleState, id: string) => b.p.passives.includes(id);
/* Навыки архетипа (дерево): ранг узла, число узла по рангу и счётчики боя. */
function skOn(b: BattleState, id: string): boolean {
  return (b.p.skillRanks?.[id] ?? 0) > 0;
}
function skv(b: BattleState, id: string, key: string): number {
  return skillNum(b.p.skillRanks, id, key);
}
function skc(b: BattleState, key: string): number {
  return b.p.skillState?.[key] ?? 0;
}
function sks(b: BattleState, key: string, n: number): void {
  b.p.skillState[key] = n;
}
const rarePower = (b: BattleState, id: RareAffixId, key: string) => b.p.rareAffixPower[id]?.[key] ?? 0;
const hasLeg = (b: BattleState, id: LegendaryPassiveId) => b.p.legendaryPassives.includes(id);
const legPower = (b: BattleState, id: LegendaryPassiveId, key: string) => b.p.legendaryPower[id]?.[key] ?? 0;
const effectPower = (b: BattleState, id: GearEffectId) => b.p.effectPower[id] ?? 0;
const hasGearPassive = (b: BattleState, id: GearPassiveId) => b.p.gearPassives.includes(id);
const passivePower = (b: BattleState, id: GearPassiveId, key: string) => b.p.passivePower[id]?.[key] ?? 0;

function missingHpRatio(b: BattleState) {
  return Math.max(0, 1 - b.p.hp / Math.max(1, b.p.maxHp));
}
function enemyMissingRatio(b: BattleState) {
  return Math.max(0, 1 - b.enemy.hp / Math.max(1, b.enemy.maxHp));
}
function enemyDebuffCount(b: BattleState) {
  const s = b.enemy.statuses;
  return (s.chill > 0 ? 1 : 0) + (s.bleed > 0 ? 1 : 0) + (s.poison > 0 ? 1 : 0) + (s.fear > 0 ? 1 : 0) + (s.stunAp > 0 ? 1 : 0) + (s.blight > 0 ? 1 : 0) + (s.wither > 0 ? 1 : 0) + (s.burn > 0 ? 1 : 0) + (s.curse > 0 ? 1 : 0) + (s.oilRounds > 0 ? 1 : 0);
}
/** Горение без срока: держится до конца боя (число раундов больше любого боя). */
const BURN_UNTIL_END = 999;

/** Снимает один негативный эффект героя (для зелий от состояний). */
function clearHeroEffect(b: BattleState, key: ImmunityEffect) {
  const fields: Record<ImmunityEffect, string[]> = {
    bleed: ["wound", "woundStacks"], poison: ["poison", "poisonStacks"], burn: ["burn"],
    curse: ["curse", "cursePower"], fear: ["fear"], stun: ["stunAp"], sunder: ["sundered"], chill: ["chill"],
    noHeal: ["noHeal"], darkness: ["darkness"], sealItems: ["sealItems"],
    sealSkills: ["sealSkills"], sealAttack: ["sealAttack"],
  };
  const st = b.p.statuses as unknown as Record<string, number>;
  for (const f of fields[key]) st[f] = 0;
}

/** Зелье очищения: все негативные эффекты героя. */
function clearAllHeroNegatives(b: BattleState) {
  clearHeroNegatives(b, true);
  for (const k of IMMUNITY_EFFECTS) clearHeroEffect(b, k);
}

/**
 * Приёмы первой партии: эффекты, которые не ждут следующего хода.
 * М(X) в значениях эффектов — характеристика героя по этому приёму, но не больше 10.
 * Возвращает урон сверх удара (искра). Вызывается до устаревшей цепочки эффектов.
 */
/** Слабость не приговор: снимает негативные эффекты героя, возвращает их число. */
/** Негативные статусы героя, которые снимают очищения. */
const HERO_NEGATIVE_KEYS = ["wound", "curse", "poison", "sundered", "rot", "stunAp", "sealItems", "beat", "weaken", "shatter", "slow", "drain", "burn", "chill"] as const;
/** Снимает до max негативных эффектов героя (по порядку списка), возвращает число снятых. */
function clearHeroNegativesUpTo(b: BattleState, max: number): number {
  const st = b.p.statuses as unknown as Record<string, number>;
  let n = 0;
  for (const k of HERO_NEGATIVE_KEYS) {
    if (n >= max) break;
    if ((st[k] ?? 0) > 0) {
      st[k] = 0;
      n += 1;
    }
  }
  return n;
}
function clearHeroNegatives(b: BattleState, silent = false): number {
  const keys = HERO_NEGATIVE_KEYS;
  const st = b.p.statuses as unknown as Record<string, number>;
  let n = 0;
  for (const k of keys) {
    if ((st[k] ?? 0) > 0) {
      st[k] = 0;
      n += 1;
    }
  }
  if (n > 0 && !silent) push(b, `Слабость не приговор: снято ${n} негативных эффектов, +${n * 25} урона.`, "p");
  return n;
}

/** Комбо Дуэлянта: до 5 стаков; каждый даёт +5% урона героя, сгорают в конце раунда без удара героя. */
export const DUELIST_COMBO_MAX = 5;
export const DUELIST_COMBO_STEP = 0.05;
/** Расколотый строй (рубеж 10): при полном комбо следующий удар ×1,5 и стаки тратятся. */
const DUELIST_COMBO_BURST = 1.5;

function isDuelist(b: BattleState): boolean {
  return b.p.archetype === "duelist";
}
function comboStacks(b: BattleState): number {
  return b.p.statuses.comboStacks ?? 0;
}
function addCombo(b: BattleState, n = 1) {
  if (!isDuelist(b) || b.p.hp <= 0) return;
  const before = comboStacks(b);
  const after = Math.min(DUELIST_COMBO_MAX, before + n);
  if (after === before) return;
  b.p.statuses.comboStacks = after;
  push(b, `Комбо: ${after}/${DUELIST_COMBO_MAX} стаков (+${Math.round(after * DUELIST_COMBO_STEP * 100)}% урона).`, "p");
}
/** Контратака Дуэлянта: удар по врагу; эффекты контратаки — в duelistCounterFx. */
function duelistCounterHit(b: BattleState, cd: number, note: string, accuracy?: number): number {
  const dealt = hitEnemy(b, cd, "phys", note, true, undefined, accuracy);
  return dealt;
}
/** Контратака Дуэлянта: удачная даёт стак; с рубежом 5 стак даёт каждая, даже промах. */
function comboOnCounter(b: BattleState, dealt: number) {
  if (!isDuelist(b)) return;
  if (dealt > 0 || hasPassive(b, "arch_duelist_5")) addCombo(b);
  /* Встречный клинок: после удачной контратаки шанс +1 стак. */
  if (dealt > 0 && hasGearPassive(b, "duelist_phantom") && Math.random() < passivePower(b, "duelist_phantom", "stack") / 100) addCombo(b);
}

/* ── Дуэлянт: ловушки, случайный эффект, перехват хода ── */
const TRAP_KINDS = ["any", "attack", "guard", "special"] as const;
const TRAP_LABELS: Record<string, string> = { any: "любое действие", attack: "атаку", guard: "защиту", special: "особый ход" };
const DUEL_RANDOM_EFFECTS = ["bleed", "poison", "chill", "burn", "curse"] as const;
const DUEL_RANDOM_LABELS: Record<string, string> = { bleed: "кровотечение", poison: "яд", chill: "обморожение", burn: "горение", curse: "проклятье" };

/** При старте боя: двуручное оружие в главной руке запоминается как флаг навыков. */
function startSkillState(pl: Player): Record<string, number> {
  const main = getEquippedGear(pl).mainHand;
  return main && isTwoHandedWeapon(main) ? { twoHanded: 1 } : {};
}
function twoHandedNow(b: BattleState): boolean {
  return skc(b, "twoHanded") > 0;
}
/** Тип действия, который выбрал игрок для ловушки (кнопка в панели боя). */
function trapPickKind(b: BattleState): "any" | "attack" | "guard" | "special" {
  return TRAP_KINDS[Math.max(0, Math.min(TRAP_KINDS.length - 1, skc(b, "trapPick")))];
}
/** Ставит ловушку на врага: одна активная, новая заменяет старую. */
function setTrap(b: BattleState) {
  if (!isDuelist(b) || b.enemy.hp <= 0) return;
  const kind = trapPickKind(b);
  b.enemy.statuses.trap = kind;
  push(b, `Ловушка установлена: сработает на ${TRAP_LABELS[kind]} врага.`, "p");
}
function trapMatches(kind: "any" | "attack" | "guard" | "special", move: EnemyMove): boolean {
  if (kind === "any") return true;
  if (kind === "guard") return move === "guard";
  if (kind === "attack") return STRIKE_MOVES.includes(move);
  return move !== "guard" && !STRIKE_MOVES.includes(move);
}
/** Срабатывание ловушки: бонусы узлов Охотника; «дважды» — повтор бонусов. */
function springTrap(b: BattleState, label: string, times = 1) {
  if (!b.enemy.statuses.trap || b.enemy.hp <= 0) return;
  b.enemy.statuses.trap = null;
  push(b, `Ловушка срабатывает: ${label}.`, "p");
  for (let k = 0; k < times && b.enemy.hp > 0; k++) {
    if (skOn(b, "hunter_n1")) {
      const dmg = Math.max(1, Math.round((b.enemy.maxHp * skv(b, "hunter_n1", "pct")) / 100));
      b.enemy.hp = Math.max(0, b.enemy.hp - dmg);
      push(b, `Зазубрины: ${dmg} урона.`, "p");
    }
    if (skOn(b, "hunter_p5") && b.enemy.hp > 0) applyEnemyBreak(b, skv(b, "hunter_p5", "armor"), 0, 2, "Засада");
    if (skOn(b, "hunter_p6")) addCombo(b, skv(b, "hunter_p6", "stacks"));
    if (skOn(b, "hunter_p1")) sks(b, "trapNextPct", skv(b, "hunter_p1", "pct"));
  }
  if (b.enemy.hp <= 0) defeatEnemy(b);
}
/** Множитель урона приёма по ловушке: Двуручный разрез (T2) и Удар в западню (T3) — ×1,5; Финальный номер — ×1,5. */
function duelistTechMult(b: BattleState, eff: string | undefined): number {
  if (!isDuelist(b)) return 1;
  if (eff === "final_act") return 1.5;
  if ((eff === "hunt_cut" || eff === "trap_strike") && b.enemy.statuses.trap) return 1.5;
  return 1;
}
/** Случайный эффект контрудара: кровотечение, яд, обморожение, горение или проклятье (иммунитеты действуют). */
function duelistRandomEffect(b: BattleState) {
  if (b.enemy.hp <= 0) return;
  const key = DUEL_RANDOM_EFFECTS[Math.floor(Math.random() * DUEL_RANDOM_EFFECTS.length)];
  const rounds = 2 + (skOn(b, "artist_p6") ? skv(b, "artist_p6", "rounds") : 0);
  applyEnemyStatus(b, key, rounds, skillDotTick(key, b.p.level, b.enemy.maxHp));
  push(b, `Случайный эффект: ${DUEL_RANDOM_LABELS[key]} на ${rounds} р.`, "p");
}
/** Перехват хода: герой ходит ещё раз сразу после текущего действия; не чаще одного раза за раунд. */
function duelistIntercept(b: BattleState) {
  if (skc(b, "interceptRound") === b.round) return;
  sks(b, "interceptRound", b.round);
  b.queue.splice(b.idx + 1, 0, "p");
  push(b, "Перехват: герой получает внеочередной ход.", "p");
}
/** Множитель контрудара: Ритм (P1), Афиша (P2), Программа (N2, первая в раунде), Сильный ответ (P1 Мастера). */
function counterDamageMult(b: BattleState): number {
  if (!isDuelist(b)) return 1;
  let m = 1;
  if (skOn(b, "artist_p1")) m *= 1 + (comboStacks(b) * skv(b, "artist_p1", "pct")) / 100;
  if (skOn(b, "artist_p2")) m *= 1 + (comboKindsNow(b) * skv(b, "artist_p2", "pct")) / 100;
  if (skOn(b, "artist_n2") && skc(b, "counterRound") !== b.round) {
    m *= 1 + skv(b, "artist_n2", "pct") / 100;
    sks(b, "counterRound", b.round);
  }
  if (skOn(b, "duel_master_p1")) m *= 1 + skv(b, "duel_master_p1", "pct") / 100;
  return m;
}
/** Эффекты удачной (или любой) контратаки Дуэлянта: ловушка, раскол, стаки, случайный эффект, перехват. */
function duelistCounterFx(b: BattleState, dealt: number) {
  if (!isDuelist(b) || b.p.hp <= 0) return;
  if (skOn(b, "hunter_p1")) setTrap(b);
  if (skOn(b, "duel_master_p3") && b.enemy.hp > 0) applyEnemyBreak(b, skv(b, "duel_master_p3", "armor"), 0, 2, "Раскол-шаг");
  if (skOn(b, "artist_p3") && dealt > 0 && Math.random() < skv(b, "artist_p3", "chance") / 100) addCombo(b);
  if (skOn(b, "artist_p5") && b.enemy.hp > 0 && Math.random() < skv(b, "artist_p5", "chance") / 100) duelistRandomEffect(b);
  if (skOn(b, "duel_master_p5") && dealt > 0 && Math.random() < skv(b, "duel_master_p5", "chance") / 100) duelistIntercept(b);
}

/** Раскол брони врага: плоское снижение на раунды. Босс не поддаётся, как и прежний раскол. */
/** Срок «до конца боя»: больше любого боя, уменьшается за ходы врага. */
const BATTLE_LONG_ROUNDS = 999;
/** Агрегаты брони врага (breakFlat, breakPct, breakRounds) — сумма живых снижений; читают бой и экран. */
function syncEnemyBreaks(s: BattleState["enemy"]["statuses"]) {
  const live = (s.breaks ?? []).filter((x) => x.rounds > 0);
  s.breaks = live;
  s.breakFlat = live.reduce((n, x) => n + x.flat, 0);
  s.breakPct = Math.min(1, live.reduce((n, x) => n + x.pct, 0));
  s.breakRounds = live.reduce((n, x) => Math.max(n, x.rounds), 0);
}
/** Снижение брони из источника: другой источник складывается, тот же — обновляется. */
function addEnemyBreak(b: BattleState, source: string, flat: number, pct: number, rounds: number) {
  const s = b.enemy.statuses;
  s.breaks = [...(s.breaks ?? []).filter((x) => x.source !== source), { source, flat, pct, rounds }];
  syncEnemyBreaks(s);
}
function applyEnemyBreak(b: BattleState, flat: number, pct: number, rounds: number, label: string) {
  if (bossResists(b) || b.enemy.hp <= 0) return;
  /* Расколотый строй (рубеж 10): каждый раскол героя снимает ещё 2 брони на 2 раунда. */
  if (isDuelist(b) && hasPassive(b, "arch_duelist_10")) {
    flat += 2;
    rounds = Math.max(rounds, 2);
  }
  /* Встречный клинок: раскол снимает ещё броню до конца раунда. */
  if (isDuelist(b) && hasGearPassive(b, "duelist_phantom")) b.enemy.statuses.breakExtra = passivePower(b, "duelist_phantom", "shatter");
  addCombo(b);
  addEnemyBreak(b, label, flat, pct, rounds);
  const span = rounds >= BATTLE_LONG_ROUNDS ? "до конца боя" : `на ${rounds} раунда`;
  push(b, `${label}: броня ${b.enemy.def.name} ${pct > 0 ? `−${Math.round(pct * 100)}%` : `−${flat}`} ${span} (сейчас ${enemyArmorNow(b.enemy)}).`, "p");
}

/** Приёмы, которые не атакуют сами: их нет в цикле ударов. */
const NO_ATTACK_EFFECTS = new Set<string>([
  "fencing_pierce", "prepare", "bubble", "healing_rain", "wall", "reverse_grip", "eruption", "life_draw", "spear_forward",
  "spark", "blood_veil", "berserk_guard", "giant_stone", "nature_cover", "sunlight_self",
  "venom_fog", "poison_knife", "dagger_volley", "precise_throw", "blade_storm",
]);
/** Прямой урон без броска оружия: Искра, Выброс, Вытягивание жизни. */
const DIRECT_DAMAGE_EFFECTS = new Set<string>(["spark", "eruption", "life_draw"]);
/** Приёмы, которые заканчивают ход героя. */
const ENDING_TECH_EFFECTS = new Set<string>([
  "snake_bite", "double_cut", "lunge", "feint", "prepare", "echo", "execute", "spear_forward",
]);

/** Начало удара героя: Бросок, за которым продолжили атаки, даёт кровотечение; Стена снимается. */
function heroAttackStart(b: BattleState, eff: string | undefined) {
  if ((b.p.statuses.throwPending ?? 0) > 0 && b.enemy.hp > 0) {
    b.p.statuses.throwPending = 0;
    const tick = 5 + Math.min(TECHNIQUE_STAT_CAP, b.p.stats.agi);
    applyEnemyStatus(b, "bleed", 3, tick);
    push(b, `Бросок продолжен: ${b.enemy.def.name} истекает кровью — ${tick} за его ход, 3 хода.`, "p");
  }
  if ((b.p.statuses.wallRounds ?? 0) > 0 && !NO_ATTACK_EFFECTS.has(eff ?? "")) {
    b.p.statuses.wallRounds = 0;
    push(b, "Стена опущена: удар героя снимает её.", "p");
  }
}

function techniqueDirectEffect(b: BattleState, ws: WeaponSkillDef, executeNow: boolean): number {
  const eff = ws.effect;
  const m = Math.min(TECHNIQUE_STAT_CAP, b.p.stats[ws.scaleStat]);
  if (eff === "breach") applyEnemyBreak(b, 10, 0, 3, "Пробитие");
  if (eff === "plank") applyEnemyBreak(b, 0, 0.25, 3, "Дробящая доска");
  if (eff === "hew") applyEnemyBreak(b, 5, 0, 3, "Крушение");
  if (eff === "guillotine") applyEnemyBreak(b, 0, 1, 3, "Гильотина");
  if (eff === "sweep" || eff === "snake_lunge") {
    /* Побои: каждый удар накладывает ещё +20% (Снос) или +10% (Змеиный выпад), до +60%. */
    const add = eff === "sweep" ? 0.2 : 0.1;
    const prev = (b.enemy.statuses.beatRounds ?? 0) > 0 ? (b.enemy.statuses.beatMult ?? 0) : 0;
    b.enemy.statuses.beatMult = Math.min(0.6, prev + add);
    b.enemy.statuses.beatRounds = 3;
    push(b, `Побои на ${b.enemy.def.name}: +${Math.round((b.enemy.statuses.beatMult ?? 0) * 100)}% урона на 3 раунда.`, "p");
  }
  if (eff === "second_wind") {
    const gain = Math.round(b.p.staminaMax * 0.25);
    b.p.stamina = Math.min(b.p.staminaMax, b.p.stamina + gain);
    push(b, `Второе дыхание: +${gain} выносливости.`, "p");
  }
  if (eff === "funnel" && b.enemy.hp > 0) {
    const cut = Math.round(b.p.staminaMax * 0.25);
    b.p.stamina = Math.max(0, b.p.stamina - cut);
    push(b, `Воронка: удар не убил врага, выносливость −${cut}.`, "p");
  }
  const bonus = techniqueBonusNow(b, ws);
  if (eff === "hew" && !bossResists(b)) b.enemy.statuses.noGuard = 1;
  if (eff === "snake_bite") {
    applyEnemyStatus(b, "poison", 3, 2 + bonus);
    push(b, `${b.enemy.def.name} отравлен укусом: 3 хода, ${2 + bonus} за его ход.`, "p");
    return 0;
  }
  if (eff === "double_cut") {
    applyEnemyStatus(b, "bleed", 3, 3 + bonus);
    push(b, `${b.enemy.def.name} истекает кровью от двойного пореза: 3 хода, ${3 + bonus} за его ход.`, "p");
    return 0;
  }
  if (eff === "lunge") {
    /* Выпад: первая атака врага в этом раунде контратакуется. */
    b.p.statuses.counterNext = 1;
    b.p.statuses.counterTurns = 1;
    push(b, "Выпад: первая атака врага в этом раунде получит ответ.", "p");
  }
  if (eff === "spear_forward") {
    /* Копьё вперёд: первые 2 атаки врага контратакуются, до тех пор пока не сработают. */
    b.p.statuses.counterNext = 2;
    b.p.statuses.counterTurns = 999;
    push(b, "Копьё вперёд: первые две атаки врага получат ответ.", "p");
  }
  if (eff === "fencing_pierce") {
    /* Фехтование: этот ход и следующий — удары героя сквозь защиту. */
    b.p.statuses.fencingTurns = 2;
    push(b, "Фехтование: удары сквозь защиту до конца следующего хода.", "p");
  }
  if (eff === "feint") {
    b.enemy.statuses.feint = 1;
    push(b, `Обманка: следующее действие ${b.enemy.def.name} может сорваться.`, "p");
  }
  if (eff === "prepare") {
    b.p.statuses.prepRounds = 2;
    b.p.statuses.prepared = 1;
    push(b, "Подготовка: +25 брони на 2 раунда; следующая атака получит +25% брони.", "p");
  }
  if (eff === "echo") {
    /* Эхо: в конце хода врага — 20% от урона героя за его ход (уже включая этот приём). */
    b.enemy.statuses.echoDue = Math.round((b.p.statuses.turnDealt ?? 0) * 0.2);
    push(b, `Эхо: в конце хода ${b.enemy.def.name} придёт ${b.enemy.statuses.echoDue}.`, "p");
  }
  if (eff === "blood_veil") {
    const amount = Math.max(1, Math.round(ws.scaleMult * m));
    b.p.barrier = (b.p.barrier ?? 0) + amount;
    b.p.barrierMax = Math.max(b.p.barrierMax ?? 0, b.p.barrier);
    b.p.statuses.bloodVeilTurns = 2;
    b.p.statuses.bloodVeilAmt = (b.p.statuses.bloodVeilAmt ?? 0) + amount;
    push(b, `Кровяной покров: барьер ${amount} на 2 хода.`, "p");
  }
  if (eff === "sunlight_self") {
    applyShine(b, false);
  }
  if (eff === "berserk_guard") {
    b.p.guard = true;
    push(b, "Ярый отпор: защита до начала твоего следующего хода.", "p");
  }
  if (eff === "bubble") {
    b.p.barrier = (b.p.barrier ?? 0) + 10 + bonus;
    b.p.statuses.bubbleTurns = 3;
    b.p.statuses.bubbleAbsorbed = 0;
    push(b, `Пузырь: барьер ${10 + bonus} на 3 хода; поглощённое вернётся врагу.`, "p");
  }
  if (eff === "swing") {
    if (!bossResists(b)) b.enemy.statuses.shatterRounds = 3;
    b.enemy.statuses.swingDmg = 3 * m;
    push(b, `Размах: разрушение ${b.enemy.def.name} на 3 раунда; в начале его хода — удар ${3 * m}.`, "p");
  }
  if (eff === "wall") {
    b.p.statuses.wallRounds = 3;
    push(b, "Стена: +25% брони и +15% стойкости на 3 раунда; снимается после следующей атаки.", "p");
  }
  if (eff === "reverse_grip") {
    b.p.statuses.halfDmg = 1;
    b.p.statuses.gripTurn = 1;
    push(b, "Обратный хват: в этом ходу урон ÷2, удары сквозь броню, шанс оглушить 25%.", "p");
  }
  if (eff === "healing_rain") {
    b.p.statuses.rainRounds = 3;
    b.enemy.statuses.skipTurn = 1;
    push(b, `Целебный дождь: лечение 5 + 2×ИНТ в начале хода, ${b.enemy.def.name} пропустит ход.`, "p");
  }
  if (eff === "eruption") {
    const dealt = elementalHit(b, 40, " [Выброс]", ws.element);
    if (b.enemy.hp > 0) {
      applyEnemyStatus(b, "burn", 3, m);
      b.enemy.statuses.eruptRounds = 3;
      b.enemy.statuses.eruptTick = Math.max(1, m - 3) + 1 + 3;
      b.enemy.statuses.eruptDown = 0.2;
      b.enemy.statuses.eruptWither = 1;
      push(b, `Выброс: горение ${m}, обморожение, проклятие и увядание на 3 хода.`, "p");
      if (enemyEruptTick(b)) {
        b.enemy.statuses.eruptRounds = Math.max(0, (b.enemy.statuses.eruptRounds ?? 0) - 1);
        finishIfEnemyDead(b);
      }
    }
    return dealt;
  }
  if (eff === "life_draw") {
    /* Вытягивание жизни: удар 10 + бонус, затем кража: 5% макс. ОЗ врага за раунд на 3 раунда, герой получает столько же. */
    const dealt = hitEnemy(b, 10 + bonus, "magic", " [Вытягивание жизни]", false);
    if (b.enemy.hp > 0) {
      b.enemy.statuses.drainRounds = 3;
      b.enemy.statuses.drainTick = Math.max(1, Math.round(b.enemy.maxHp * 0.05));
      push(b, `Иссушение: ${b.enemy.def.name} теряет ${b.enemy.statuses.drainTick} ОЗ в начале своего хода, ходов: 3; ты получаешь столько же.`, "p");
      if (enemyDrainSteal(b)) {
        b.enemy.statuses.drainRounds = Math.max(0, (b.enemy.statuses.drainRounds ?? 0) - 1);
        if (b.enemy.statuses.drainRounds === 0) b.enemy.statuses.drainTick = 0;
        finishIfEnemyDead(b);
      }
    }
    return dealt;
  }
  if (eff === "throw" && b.enemy.hp > 0) {
    /* Бросок: если ход закончится — враг не уходит в защиту; если продолжим атаки — кровотечение. */
    b.p.statuses.throwPending = 1;
  }
  if (eff === "snake_lunge") b.p.statuses.nextPierce = 1;
  if (eff === "execute" && executeNow && b.enemy.hp > 0) {
    applyEnemyStatus(b, "bleed", 3, Math.max(1, Math.round(b.enemy.maxHp * 0.05)));
    push(b, `Казнь: ${b.enemy.def.name} истекает кровью: 3 хода, 5% макс. ОЗ за его ход.`, "p");
    return 0;
  }
  if (eff === "ring" || eff === "meteor") {
    if (!bossResists(b) && b.enemy.hp > 0) {
      b.enemy.statuses.stunAp = Math.min(4, b.enemy.statuses.stunAp + 1);
      push(b, `${b.enemy.def.name} оглушён и потеряет ход в следующем раунде!`, "p");
    }
    return 0;
  }
  if (eff === "spark") {
    /* Искра: магический удар без броска оружия, горение на себя и на врага. */
    const dealt = elementalHit(b, 25 + bonus, ` [Приём: ${ws.name}]`, ws.element, true);
    const tick = 3 + bonus;
    const enemyBurn = magicDot(b, "burn", BURN_UNTIL_END, tick);
    /* Горение без срока: держится до конца боя. */
    setPlayerTick(b, "burn", BURN_UNTIL_END, tick);
    push(b, `Искра жжёт тебя: ${tick} за твой ход, до конца боя.`, "p");
    if (b.enemy.hp > 0) {
      applyEnemyStatus(b, "burn", enemyBurn.rounds, enemyBurn.tick);
      push(b, `${b.enemy.def.name} горит: ${enemyBurn.tick} за его ход, до конца боя.`, "p");
    }
    return dealt;
  }
  return 0;
}

function techValue(ws: WeaponSkillDef, base: number, precision = 1): number {
  return scaleByLevel(base, ws.level ?? 1, precision);
}
function skillCd(b: BattleState, base: number) {
  const reduction = effectPower(b, "skill_cd") + passivePower(b, "warlock_pact", "cd");
  return Math.max(1, base - reduction);
}
/** Перезарядка приёма сразу после использования. Колдун 5: 20% шанс −1 перезарядки этого приёма. */
function skillCdAfterUse(b: BattleState, base: number) {
  let cd = skillCd(b, base);
  if (hasPassive(b, "arch_warlock_5") && Math.random() < 0.2) cd = Math.max(1, cd - 1);
  return cd;
}
function skillScaleBonus(b: BattleState) {
  return techniqueSkillScale(b.p.effectPower, b.p.passives);
}
/**
 * Бонус приёма в текущем бою: формула по ХАР и множителю, а затем свойства конкретного приёма
 * (броня, недостающее здоровье, добивание, мрак, первый удар). Бой и сводка берут одно и то же значение.
 */
export function techniqueBonusNow(b: BattleState, ws: WeaponSkillDef): number {
  /* Колдун 10: скейл любого оружейного приёма идёт через ИНТ. */
  const scaleStat = hasPassive(b, "arch_warlock_10") ? "int" : ws.scaleStat;
  let bonus = Math.round(weaponTechniqueBonus(b.p.stats[scaleStat], ws.scaleMult, skillScaleBonus(b)));
  bonus = Math.round(bonus * weakenedMult(1, b.p.statuses.weaken));
  const eff = ws.effect;
  if (eff === "armor_damage") bonus += Math.round(b.p.armor * techValue(ws, armorShareNow(b, ws), 100));
  if (eff === "advance") bonus += Math.round(b.p.armor * (0.5 + (skOn(b, "wall_p4") ? skv(b, "wall_p4", "pct") / 100 : 0)));
  if (eff === "light_advance") bonus += Math.round(b.p.armor * (0.5 + (skOn(b, "light_p4") ? skv(b, "light_p4", "pct") / 100 : 0)));
  if (eff === "missing_hp") bonus = Math.round(bonus * (1 + Math.min(10, Math.floor(missingHpRatio(b) * 10)) * techValue(ws, 0.06, 100)));
  if (eff === "enemy_missing") {
    /* Раскол черепа: +6% за каждые 10% недостающего здоровья врага; Предел раскола поднимает потолок. */
    const cap = skOn(b, "berserk_p4") ? skv(b, "berserk_p4", "cap") / 100 : 0.6;
    bonus = Math.round(bonus * (1 + Math.min(cap, Math.min(10, Math.floor(enemyMissingRatio(b) * 10)) * techValue(ws, 0.06, 100))));
  }
  if (eff === "debuff_damage") {
    /* Теневой захват: +10% за негативный эффект на враге, до 40%. */
    const stacks = enemyDebuffCount(b);
    const cap = 0.4;
    bonus = Math.round(bonus * (1 + Math.min(cap, stacks * techValue(ws, 0.10, 100))));
  }
  if (eff === "first_strike" && b.round <= FIRST_STRIKE_ROUNDS) bonus = Math.round(bonus * techValue(ws, 2, 100));
  return bonus;
}
function skillDamageMult(b: BattleState) {
  const lordOfPact = hasPassive(b, "arch_warlock_10") && b.p.hp < b.p.maxHp * 0.5 ? 0.30 : 0;
  return 1 + effectPower(b, "skill_damage") / 100 + passivePower(b, "warlock_pact", "skillDamage") / 100 +
    (hasPassive(b, "arch_warlock_5") ? 0.20 : 0) + lordOfPact + (b.p.statuses.pactElixir > 0 ? 0.25 : 0) +
    ((b.p.stats.int * effectPower(b, "wisdom")) / 100) * weakMult(b);
}
/** База приёмов и свитков: 10 + 2×ИНТ. Коэффициент задаёт конкретный приём. */
export function techniqueDamage(int: number, coefficient = 1): number {
  return statTechniqueDamage(int) * coefficient;
}
/** Добавка «бонус навыков» к множителю приёма: свойство предметов. */
export function techniqueSkillScale(effectPower: Partial<Record<GearEffectId, number>>, _passives: readonly string[] = []): number {
  return effectPower.skill_scale ?? 0;
}
/** Предел ХАР в формуле бонуса приёма оружия. */
export const TECHNIQUE_STAT_CAP = 10;
/**
 * Бонус приёма оружия, который добавляется к урону оружия:
 * урон приёма + (ХАР × (ХАР + множитель приёма + бонус навыков)) / 2.
 * ХАР — характеристика, которую требует предмет (СИЛ, ЛОВ или ИНТ), но не больше 10.
 */
export function weaponTechniqueBonus(stat: number, scaleMult: number, skillScale = 0): number {
  const x = Math.min(stat, TECHNIQUE_STAT_CAP);
  return (x * (x + scaleMult + skillScale)) / 2;
}
/** Окно Удара открытия (приём): первые 2 раунда. */
const FIRST_STRIKE_ROUNDS = 2;
/** Метка смерти (приём): крит гарантирован в первые 2 раунда. */
const DEATH_MARK_ROUNDS = 2;
/** Доля брони в уроне приёма: Ответ бастиона (50%), Приговор лат (75%). */
function armorShareNow(_b: BattleState, ws: WeaponSkillDef): number {
  if (ws.id === "bulwark_verdict") return 0.75;
  return 0.5;
}
/** Доля лечения высасывания: Отток пакта — 25%, Реприза души — 35% (Тёплая кровь Живучести добавляет к приёмам). */
/** Приёмы Колдуна, которые лечат долю урона (Реприза, Отток и ветка «Живучесть»). */
const WARLOCK_LEECH_EFFECTS = new Set<string>(["skill_leech", "last_breath", "life_thread", "life_harvest"]);
function leechShareNow(b: BattleState, ws: WeaponSkillDef): number {
  let share = 0.25;
  if (ws.id === "soul_reprise") share = 0.35;
  else if (ws.id === "life_thread") share = b.p.hp < b.p.maxHp * 0.5 ? 0.4 : 0.2;
  else if (ws.id === "last_breath") share = 0.15;
  else if (ws.id === "life_harvest") share = 0.3;
  /* Тёплая кровь (Живучесть P2): лечение от приёмов +%. */
  if (skOn(b, "vitality_p2")) share *= 1 + skv(b, "vitality_p2", "pct") / 100;
  return share;
}
/** Перо (Ученый P1): +% магического урона за созданные в бою свитки, до предела; Тонкое перо (N1) поднимает предел. */
function quillBonusNow(b: BattleState): number {
  if (!skOn(b, "scholar_p1")) return 0;
  const cap = skv(b, "scholar_p1", "max") + (skOn(b, "scholar_n1") ? skv(b, "scholar_n1", "cap") : 0);
  return Math.min(cap / 100, ((b.scrollsMade ?? 0) * skv(b, "scholar_p1", "pct")) / 100);
}
/** Слово творения (Ученый T1): созданный свиток получает бонус Пера к силе. */
function quillTechMult(b: BattleState): number {
  return skOn(b, "scholar_t1") ? 1 + quillBonusNow(b) : 1;
}

/* Архимаг: эффекты приёмов и проков. Враг — через applyEnemyStatus (расовые иммунитеты и сопротивления),
   герой — через immuneNote или applyPlayerDot / selfWound (иммунитеты зелья). */

/** Огонь на врага тиком магии на rounds раундов. */
function archBurnEnemy(b: BattleState, rounds: number) {
  const dot = magicDot(b, "burn", rounds, skillDotTick("burn", b.p.level, b.enemy.maxHp));
  applyEnemyStatus(b, "burn", dot.rounds, dot.tick);
}
/** Обморожение на врага; Ледяная корка (Стихийный N2) продлевает уже висящее обморожение на +N раундов. */
function archChillEnemy(b: BattleState, rounds: number) {
  const left = b.enemy.statuses.chill ?? 0;
  const extend = left > 0 && skOn(b, "element_n2") ? skv(b, "element_n2", "rounds") : 0;
  const dot = magicDot(b, "chill", Math.max(rounds, left) + extend, skillDotTick("chill", b.p.level, b.enemy.maxHp));
  applyEnemyStatus(b, "chill", dot.rounds, dot.tick);
}
/** Проклятие на врага на rounds раундов. */
function archCurseEnemy(b: BattleState, rounds: number) {
  applyEnemyStatus(b, "curse", rounds, skillDotTick("curse", b.p.level, b.enemy.maxHp));
}
/** Обморожение на героя (Ледяная жертва). Иммунитет зелья не даёт наложиться. */
function archHeroChill(b: BattleState, rounds: number) {
  if (immuneNote(b, "chill")) return;
  setPlayerTick(b, "chill", rounds, dotBaseTick("chill", b.enemy.level));
  push(b, `Обморожение на тебе: ${rounds} раунда(ов).`, "p");
}
/** Плата здоровьем за приём: долю макс. ОЗ, но не ниже 1 ОЗ. */
function archSelfCost(b: BattleState, pct: number) {
  if (pct <= 0) return;
  const before = b.p.hp;
  b.p.hp = Math.max(1, b.p.hp - Math.max(1, Math.round((b.p.maxHp * pct) / 100)));
  if (b.p.hp < before) push(b, `Плата приёма: −${before - b.p.hp} ОЗ.`, "p");
}
/** Тёмный отпечаток: обморожение на врага (без продления Ледяной корки Стихийного). */
function warlockChillEnemy(b: BattleState, rounds: number) {
  applyEnemyStatus(b, "chill", rounds, skillDotTick("chill", b.p.level, b.enemy.maxHp));
}
/** Глубокая печать (N1): проклятие от приёмов магией держится дольше. */
function warlockCurseRounds(b: BattleState, base: number, magic: boolean): number {
  return base + (magic && skOn(b, "brand_n1") ? skv(b, "brand_n1", "rounds") : 0);
}
/** Стылая печать (N2): обморожение от приёмов — шанс, что враг пропустит ход. */
function brandFreezeRoll(b: BattleState) {
  if (!skOn(b, "brand_n2") || b.enemy.hp <= 0) return;
  if (Math.random() < skv(b, "brand_n2", "chance") / 100) {
    b.enemy.statuses.stunAp = Math.min(4, b.enemy.statuses.stunAp + 1);
    push(b, `Стылая печать: ${b.enemy.def.name} пропустит ход.`, "p");
  }
}
/** Удар по проклятому врагу: Тёмная связь (P5, P6) лечит; Сцепка (P3) сокращает откат одного приёма на 1 раунд. */
function brandCurseHitRiders(b: BattleState) {
  if (b.enemy.hp <= 0 || (b.enemy.statuses.curse ?? 0) <= 0) return;
  if (skOn(b, "brand_p5")) {
    const pct = skv(b, "brand_p5", "pct") + (skOn(b, "brand_p6") && b.p.hp < b.p.maxHp * 0.5 ? skv(b, "brand_p6", "pct") : 0);
    const heal = healPlayer(b, Math.max(1, Math.round((b.p.maxHp * pct) / 100)));
    if (heal > 0) push(b, `Тёмная связь: +${heal} здоровья.`, "p");
  }
  if (skOn(b, "brand_p3") && Math.random() < skv(b, "brand_p3", "chance") / 100) {
    const ready = Object.keys(b.p.techCds).filter((k) => b.p.techCds[k] > 0).sort((x, y) => b.p.techCds[y] - b.p.techCds[x]);
    if (ready.length > 0) {
      b.p.techCds[ready[0]] -= 1;
      push(b, "Сцепка: откат приёма сокращён на 1 раунд.", "p");
    }
  }
}
/** Обычная атака после удара: Ответ жизни (N2) лечит долю урона; удар по проклятому врагу — Тёмная связь и Сцепка. */
function warlockAttackRiders(b: BattleState, dealt: number) {
  if (dealt <= 0) return;
  if (skOn(b, "vitality_n2")) {
    const heal = healPlayer(b, Math.max(1, Math.round((dealt * skv(b, "vitality_n2", "pct")) / 100)));
    if (heal > 0) push(b, `Ответ жизни: +${heal} здоровья.`, "p");
  }
  brandCurseHitRiders(b);
}
/** Приём после удара: Холодная печать (P2) морозит от приёмов магией; Упорство (P3) даёт барьер при ОЗ ниже 30%; удар по проклятому врагу. */
function warlockTechRiders(b: BattleState, ws: WeaponSkillDef, dealt: number) {
  if (b.enemy.hp > 0 && skOn(b, "brand_p2") && techniqueHitKind({ magic: ws.magic, effect: ws.effect }) === "magic") {
    if (Math.random() < skv(b, "brand_p2", "chance") / 100) {
      warlockChillEnemy(b, 2);
      push(b, `Холодная печать: ${b.enemy.def.name} обморожен.`, "p");
    }
  }
  if (dealt > 0 && skOn(b, "vitality_p3") && b.p.hp < b.p.maxHp * 0.3) {
    const gain = Math.round((b.p.maxHp * skv(b, "vitality_p3", "pct")) / 100);
    if (gain > 0) {
      b.p.barrier = (b.p.barrier ?? 0) + gain;
      b.p.barrierMax = Math.max(b.p.barrierMax ?? 0, b.p.barrier);
      push(b, `Упорство: барьер +${gain}.`, "p");
    }
  }
  if (dealt > 0) brandCurseHitRiders(b);
}
/**
 * Приём магией: проки и наложения после удара.
 * Стихийный: Пламя (P1) и Мороз (P2) — шансы поджечь и заморозить.
 * Запретный: Чужая порча (P2), Отметина (P3), Холод врага (P4), Запретный обет (P5).
 */
function archmageMagicRiders(b: BattleState, ws: WeaponSkillDef) {
  if (techniqueHitKind({ magic: ws.magic, effect: ws.effect }) !== "magic") return;
  if (skOn(b, "element_p1") && b.enemy.hp > 0 && Math.random() < skv(b, "element_p1", "chance") / 100) {
    archBurnEnemy(b, 2);
    push(b, `Пламя: ${b.enemy.def.name} горит.`, "p");
  }
  if (skOn(b, "element_p2") && b.enemy.hp > 0 && Math.random() < skv(b, "element_p2", "chance") / 100) {
    archChillEnemy(b, 2);
    push(b, `Мороз: ${b.enemy.def.name} обморожен.`, "p");
  }
  if (skOn(b, "forbidden_p2") && b.enemy.hp > 0 && Math.random() < skv(b, "forbidden_p2", "chance") / 100) {
    archCurseEnemy(b, 2);
    push(b, `Чужая порча: ${b.enemy.def.name} проклят.`, "p");
  }
  if (skOn(b, "forbidden_p3") && b.enemy.hp > 0) archCurseEnemy(b, skv(b, "forbidden_p3", "rounds"));
  if (skOn(b, "forbidden_p4") && b.enemy.hp > 0 && Math.random() < skv(b, "forbidden_p4", "chance") / 100) {
    archChillEnemy(b, 2);
    push(b, `Холод врага: ${b.enemy.def.name} обморожен.`, "p");
  }
  if (skOn(b, "forbidden_p5")) selfWound(b, 1);
}
/* Мастер ядов (ветка «toxin»), Скрытый убийца («unseen»), Лазутчик («scout»). */
/** Срок яда Мастера ядов: Глубокий яд (N1) добавляет раунды. */
function toxinRounds(b: BattleState, rounds: number): number {
  return rounds + (skOn(b, "toxin_n1") ? skv(b, "toxin_n1", "rounds") : 0);
}
/** Тик яда на враге: Ядовитый клинок (P1) +%. */
function toxinTickMult(b: BattleState): number {
  return skOn(b, "toxin_p1") ? 1 + skv(b, "toxin_p1", "pct") / 100 : 1;
}
/** Ядовитый уворот (P5): уклонение накладывает яд на врага на 2 раунда; Ядовитое уклонение (P6) усиливает тик. */
function venomDodge(b: BattleState) {
  if (!skOn(b, "toxin_p5") || b.enemy.hp <= 0) return;
  if (Math.random() >= skv(b, "toxin_p5", "chance") / 100) return;
  const tickMult = skOn(b, "toxin_p6") ? 1 + skv(b, "toxin_p6", "pct") / 100 : 1;
  const stacksBefore = b.enemy.statuses.poisonStacks ?? 0;
  applyEnemyStatus(b, "poison", toxinRounds(b, 2), Math.round(skillDotTick("poison", b.p.level, b.enemy.maxHp) * tickMult));
  /* Иммунитет и сопротивление выходят раньше и стаков не добавляют: строка только при реальном наложении. */
  if ((b.enemy.statuses.poisonStacks ?? 0) > stacksBefore) push(b, `Ядовитый уворот: ${b.enemy.def.name} отравлен.`, "p");
}
/** После крита: Слабое место (N1), Холодная сталь (P4) — выносливость, заряд Шквала критов (P3). */
function unseenOnCrit(b: BattleState, crit: boolean) {
  if (!crit) return;
  if (skOn(b, "unseen_n1") && b.enemy.hp > 0) {
    b.enemy.statuses.vulnRounds = 2;
    b.enemy.statuses.vulnPct = skv(b, "unseen_n1", "pct");
    push(b, `Слабое место: ${b.enemy.def.name} получает +${b.enemy.statuses.vulnPct}% урона на 2 раунда.`, "p");
  }
  if (skOn(b, "unseen_p4")) {
    const gain = Math.min(b.p.staminaMax - b.p.stamina, skv(b, "unseen_p4", "stamina"));
    if (gain > 0) {
      b.p.stamina += gain;
      push(b, `Холодная сталь: +${gain} выносливости.`, "p");
    }
  }
  if (skOn(b, "unseen_p3")) sks(b, "critChain", 1);
}
/** Расходники Лазутчика, которые наносят урон: Снаряжение (P1), Мастер бросков (P6), Крепкий клинок (N1), Тайник (P7). */
const SCOUT_DAMAGE_USES = new Set(["throw", "poison", "explosion", "acid", "damage", "burn_flask"]);
function scoutItemMult(b: BattleState, def: ItemDef): number {
  if (def.kind === "scroll" || !SCOUT_DAMAGE_USES.has(def.use?.type ?? "")) return 1;
  let m = 1;
  if (skOn(b, "scout_p1")) m *= 1 + skv(b, "scout_p1", "pct") / 100;
  if (skOn(b, "scout_p6") && def.use?.type === "throw") m *= 1 + skv(b, "scout_p6", "pct") / 100;
  if (skOn(b, "scout_n1") && def.id === "throwing_knife") m *= 1 + skv(b, "scout_n1", "pct") / 100;
  if (skc(b, "stashTurn") > 0) m *= 1.25;
  return m;
}
/** Тики яда и горения от расходников: Усиленный яд (N2) +%. */
function scoutTick(b: BattleState, tick: number): number {
  return skOn(b, "scout_n2") ? Math.round(tick * (1 + skv(b, "scout_n2", "pct") / 100)) : tick;
}
/** Срок расходника: Долгий эффект (P2) добавляет раунды к сроку из данных или к умолчанию. */
function itemRounds(b: BattleState, rounds: number | undefined, fallback: number): number {
  return (rounds ?? fallback) + (skOn(b, "scout_p2") ? skv(b, "scout_p2", "rounds") : 0);
}
/** Быстрая рука (P3): расходник из рюкзака тратит меньше выносливости. */
function scoutItemCost(b: BattleState, cost: number): number {
  if (cost <= 0 || !skOn(b, "scout_p3")) return cost;
  return Math.max(1, Math.round((cost * (100 - skv(b, "scout_p3", "pct"))) / 100));
}
/** Бросок метательного кинжала из сумки или созданного в бою: кинжал тратится, урон — как у расходника Лазутчика. */
function throwKnife(b: BattleState, mult: number): number {
  const def = ITEMS["throwing_knife"];
  if (!def || b.enemy.hp <= 0 || !battleItemAvailable(b, "throwing_knife")) return 0;
  spendBagItem(b, "throwing_knife");
  const dmg = Math.max(1, Math.round(consumablePowerWithGear(b, def) * scoutItemMult(b, def) * mult));
  const dealt = hitEnemy(b, dmg, "phys", " [Метательный кинжал]");
  applyVamp(b, dealt, 0, "consumable", "phys");
  return dealt;
}
/** Снимает один негативный эффект с героя (первый по порядку). */
function rageBonus(b: BattleState): number {
  const steps = Math.min(10, Math.floor(missingHpRatio(b) * 10));
  return (effectPower(b, "rage") / 100) * steps + (b.p.statuses.rage > 0 ? ((b.p.statuses.rageStep ?? 10) / 100) * steps : 0);
}
function statusRounds(b: BattleState, base: number) {
  return base + effectPower(b, "status_duration") + passivePower(b, "time_warp", "duration");
}
export function playerResistChance(b: BattleState) {
  const extra = [
    ...(hasPassive(b, "stone_skin") ? [0.15] : []),
    ...(b.p.statuses.resistPotion > 0 ? [0.25] : []),
    ...((b.p.statuses.wallRounds ?? 0) > 0 ? [0.15] : []),
  ];
  return heroChance(b, b.p.chanceLayers.tenacity, extra);
}
function tryResist(b: BattleState, label: string) {
  if (Math.random() < playerResistChance(b)) {
    push(b, `Стойкость отражает ${label}.`, "p");
    return true;
  }
  return false;
}
function eEffect(b: BattleState, id: GearEffectId): number {
  return b.enemy.effectPower?.[id] ?? 0;
}
/** Ведьма-паучиха: постоянные +5% стойкости, магического сопротивления и укрепления. */
const SPIDER_WARD: Partial<Record<GearEffectId, number>> = { resist: 0.05, magic_resist: 0.05, fortify: 0.05 };

function eChance(b: BattleState, id: GearEffectId): number {
  const base = enemyChance(b.enemy.effects, b.enemy.level, id);
  const ward = b.enemy.def.id === "witch_spider" ? SPIDER_WARD[id] ?? 0 : 0;
  return combineChances([base, ward]);
}
/**
 * Истощение: пока счётчик больше нуля, положительные эффекты врага не работают.
 * Речь только об эффектах — броня, урон, ходы, стойка и врождённые свойства
 * породы остаются при нём.
 */
function effectsDepleted(b: BattleState): boolean {
  return (b.enemy.depleted ?? 0) > 0;
}

/** Ослабление: множитель для любого урона, который растёт от СИЛ, ЛОВ или ИНТ героя. */
function weakMult(b: BattleState): number {
  return weakenedMult(1, b.p.statuses.weaken);
}

/** Разрушение: шанс героя из слоя (укрепление, магическое сопротивление, стойкость) режется на 25%. */
function heroChance(b: BattleState, layer: Parameters<typeof combatChance>[0], extra: number[] = []): number {
  const resistBonus = layer === b.p.chanceLayers.magicResist ? magicResistBonusNow(b)
    : layer === b.p.chanceLayers.tenacity ? tenacityBonusNow(b) : 0;
  const base = combatChance(layer, resistBonus > 0 ? [...extra, resistBonus] : extra);
  return b.p.statuses.shatter > 0 ? base * SHATTER_MULT : base;
}

/** Истощение врага: снимает случайных положительных (ярость, костяной щит); продление снимает все. */
function applyDepletion(b: BattleState, rounds = DEPLETE_ROUNDS): string[] {
  const e = b.enemy;
  const pool = [...(e.fury > 0 ? ["fury"] : []), ...(e.shield ? ["shield"] : [])];
  const { removed } = depleteRemove(pool, e.depleted > 0);
  for (const id of removed) {
    if (id === "fury") e.fury = 0;
    if (id === "shield") e.shield = false;
  }
  e.depleted = Math.max(e.depleted, rounds);
  const names: Record<string, string> = { fury: "ярость", shield: "костяной щит" };
  push(b, removed.length ? `Истощение: у ${e.def.name} снято ${removed.map((r) => names[r]).join(", ")}.` : `Истощение ${e.def.name}: положительных эффектов нет, но они гаснут на ${e.depleted} хода.`, "p");
  return removed;
}

/**
 * Колдун: иссушение врага. Тик — 5% макс. ОЗ врага (как «Вытягивание жизни»); герой получает столько же.
 * Рубеж 10 «Владыка пакта» даёт +2 раунда. Наложение не сокращает уже идущее иссушение.
 */
/** Кровавый путь: кровотечение стаками; каждое наложение добавляет стак (как у яда и кровотечения). */
function applyBleedStacks(b: BattleState, stacks: number, rounds = 3) {
  const tick = skillDotTick("bleed", b.p.level, b.enemy.maxHp);
  for (let k = 0; k < stacks && b.enemy.hp > 0; k++) applyEnemyStatus(b, "bleed", rounds, tick);
}

/** Кровавая кожа (P5): потраченное здоровье даёт магический барьер (доля от траты). Жертвенный пакт сюда не относится. */
function bloodSkinBarrier(b: BattleState, spent: number) {
  if (spent <= 0 || !skOn(b, "blood_p5")) return;
  const gain = Math.round((spent * skv(b, "blood_p5", "share")) / 100);
  if (gain <= 0) return;
  b.p.barrier = (b.p.barrier ?? 0) + gain;
  b.p.barrierMax = Math.max(b.p.barrierMax ?? 0, b.p.barrier);
  push(b, `Кровавая кожа: барьер +${gain} из потраченного здоровья.`, "p");
}

/** Жертвенная броня (P6): враг снял барьер героя — лечение от макс. барьера и пропуск следующего хода врага. Снятый героем барьер сюда не попадает. */
function bloodBarrierBroken(b: BattleState, poolBefore: number) {
  if (!skOn(b, "blood_p6") || b.enemy.hp <= 0) return;
  const cap = Math.max(b.p.barrierMax ?? 0, poolBefore);
  const heal = healPlayer(b, Math.round((cap * skv(b, "blood_p6", "heal")) / 100));
  if (heal > 0) push(b, `Жертвенная броня: +${heal} здоровья.`, "p");
  b.enemy.statuses.skipTurn = 1;
  push(b, `Жертвенная броня: ${b.enemy.def.name} пропустит свой следующий ход.`, "p");
}

/** Кровяной покров (T3) спадает: снимается только то, что осталось от покрова. */
function endBloodVeil(b: BattleState) {
  const st = b.p.statuses;
  const left = Math.min(b.p.barrier ?? 0, st.bloodVeilAmt ?? 0);
  b.p.barrier = (b.p.barrier ?? 0) - left;
  st.bloodVeilAmt = 0;
  if (left > 0) push(b, `Кровяной покров спадает: барьер −${left}.`, "p");
}

/** Кровавый путь, обычная атака: P1 — плата 3% ОЗ (не ниже 1); при начале атаки. */
function bloodAttackCost(b: BattleState) {
  if (!skOn(b, "blood_p1")) return;
  const before = b.p.hp;
  b.p.hp = Math.max(1, b.p.hp - Math.max(1, Math.round(b.p.maxHp * PACT_HP_COST)));
  if (b.p.hp < before) push(b, `Клятва после крови: −${before - b.p.hp} ОЗ.`, "p");
  bloodSkinBarrier(b, before - b.p.hp);
}

/** Кровавый путь, обычная атака после ударов: P1 (шанс кровотечения), P3 (стаки при кровотечении), N1 (иссушение), Короткий пакт (2 стака). */
function bloodAttackRiders(b: BattleState) {
  const shortPact = (b.p.statuses.shortPactNext ?? 0) > 0;
  b.p.statuses.shortPactNext = 0;
  if (shortPact && b.enemy.hp > 0) {
    applyBleedStacks(b, 2);
    push(b, "Короткий пакт: атака накладывает 2 стака кровотечения.", "p");
  }
  if (b.enemy.hp <= 0) return;
  if (skOn(b, "blood_p1") && Math.random() < skv(b, "blood_p1", "chance") / 100) applyBleedStacks(b, 1);
  if (skOn(b, "blood_p3") && b.enemy.hp > 0 && (b.enemy.statuses.bleed ?? 0) > 0) {
    applyBleedStacks(b, skv(b, "blood_p3", "stacks"));
  }
  if (skOn(b, "blood_n1") && b.enemy.hp > 0) {
    applyPactDrain(b, skv(b, "blood_n1", "rounds") + ((b.enemy.statuses.bleed ?? 0) > 0 ? 1 : 0));
  }
}

/** Берсерк: Озлобление — стаки на герое, до предела; каждый стак даёт +4% урона приёмам «Яростный размах» и «Кровавый вихрь». */

/** Священный свет (P1): доля обычного удара, которая идёт светом. */
function lightSplitNow(b: BattleState, total: number): number {
  if (!skOn(b, "light_p1") || total <= 0) return 0;
  return Math.min(total, Math.round((total * skv(b, "light_p1", "pct")) / 100));
}

/** Световой удар: стихия «свет»; Свет исцеляет (N2) лечит героя; для обычной атаки Ослепляющая вспышка (N1) — «Обманка» на враге. */
function lightStrike(b: BattleState, raw: number, tag: string, normalAttack: boolean): number {
  const dealt = elementalHit(b, Math.max(1, raw), tag, "light", true);
  if (dealt > 0 && skOn(b, "light_n2")) {
    const heal = healPlayer(b, Math.max(1, Math.round((b.p.maxHp * skv(b, "light_n2", "pct")) / 100)));
    if (heal > 0) push(b, `Свет исцеляет: +${heal} здоровья.`, "p");
  }
  /* Ослепляющая вспышка (N1): накладывает существующую «Обманку» (feint): ход врага может сорваться. */
  if (normalAttack && dealt > 0 && b.enemy.hp > 0 && skOn(b, "light_n1") && Math.random() < skv(b, "light_n1", "chance") / 100) {
    b.enemy.statuses.feint = 1;
    push(b, `Ослепляющая вспышка: ${b.enemy.def.name} ослеплён («Обманка»).`, "p");
  }
  return dealt;
}

/** Сияние: 3 раунда. На враге — свет каждый раунд, герой лечится на нанесённое; на герое — лечение. Величина — как у других тиков. */
function applyShine(b: BattleState, onEnemy: boolean) {
  const tick = skillDotTick("burn", b.p.level, b.enemy.maxHp);
  if (onEnemy) {
    if (b.enemy.hp <= 0) return;
    b.enemy.statuses.shineRounds = 3;
    b.enemy.statuses.shineTick = tick;
    push(b, `«Сияние» на ${b.enemy.def.name}: свет ${tick} каждый раунд, 3 раунда.`, "p");
  } else {
    b.p.statuses.shineRounds = 3;
    b.p.statuses.shineTick = tick;
    push(b, `«Сияние» на тебе: лечение ${tick} каждый раунд, 3 раунда.`, "p");
  }
}

/** Сияние в конце раунда: свет врагу и лечение герою на нанесённое; у героя — лечение. Сияющая броня (P5) усиливает лечение. */
function shineRoundTick(b: BattleState) {
  const boost = skOn(b, "light_p5") ? 1 + skv(b, "light_p5", "pct") / 100 : 1;
  if ((b.enemy.statuses.shineRounds ?? 0) > 0) {
    if (b.enemy.hp > 0) {
      const dealt = elementalHit(b, b.enemy.statuses.shineTick ?? 0, " [Сияние]", "light");
      if (dealt > 0 && b.p.hp > 0) {
        const heal = healPlayer(b, Math.max(1, Math.round(dealt * boost)));
        if (heal > 0) push(b, `Сияние лечит тебя: +${heal} здоровья.`, "p");
      }
    }
    b.enemy.statuses.shineRounds = (b.enemy.statuses.shineRounds ?? 0) - 1;
  }
  if ((b.p.statuses.shineRounds ?? 0) > 0 && b.p.hp > 0) {
    const heal = healPlayer(b, Math.max(1, Math.round((b.p.statuses.shineTick ?? 0) * boost)));
    if (heal > 0) push(b, `Сияние: +${heal} здоровья.`, "p");
    b.p.statuses.shineRounds = (b.p.statuses.shineRounds ?? 0) - 1;
  }
}

/** Стена, обычная атака: Сломанный щит (N2) — враг теряет броню на раунды. */
function wallAttackRiders(b: BattleState) {
  if (b.enemy.hp <= 0 || !skOn(b, "wall_n2")) return;
  applyEnemyBreak(b, skv(b, "wall_n2", "armor"), 0, skv(b, "wall_n2", "rounds"), "Сломанный щит");
}

/** Берсерк, обычная атака после ударов: P3 (шанс кровотечения на раунд), N1 (восстановление при кровотечении на враге). */
function berserkAttackRiders(b: BattleState) {
  if (b.enemy.hp <= 0) return;
  if (skOn(b, "berserk_p3") && Math.random() < skv(b, "berserk_p3", "chance") / 100) {
    applyEnemyStatus(b, "bleed", 1, skillDotTick("bleed", b.p.level, b.enemy.maxHp));
  }
  if (skOn(b, "berserk_n1") && b.enemy.hp > 0 && (b.enemy.statuses.bleed ?? 0) > 0) {
    const heal = healPlayer(b, Math.max(1, Math.round((b.p.maxHp * skv(b, "berserk_n1", "pct")) / 100)));
    if (heal > 0) push(b, `Вторая кровь: +${heal} здоровья.`, "p");
  }
}

/** Берсерк (P6 «Звериный ритм»): при ОЗ ниже 50% +1 ход в раунде; ранг 2 — ещё +1 ниже 30%. */
function berserkExtraAp(b: BattleState): number {
  if (!skOn(b, "berserk_p6")) return 0;
  let extra = b.p.hp < b.p.maxHp * 0.5 ? 1 : 0;
  if ((b.p.skillRanks?.berserk_p6 ?? 0) >= 2 && b.p.hp < b.p.maxHp * 0.3) extra += 1;
  return extra;
}

/* ── Великан и Природная ярость ── */

/** Стихии Природной ярости: огонь, лёд, кислота (свет не используется). */
const NATURE_ELEMENTS: DamageElement[] = ["fire", "ice", "acid"];
/** Приёмы, которые бьют стихией: стихия выбирается при ударе. */
const ELEMENTAL_EFFECTS = new Set<string>(["elemental_strike", "elemental_blast", "elemental_pair"]);
/** Световые приёмы Священного света: урон оружия светом; Сияние на враге — в конце приёма. */
const LIGHT_TECH_EFFECTS = new Set<string>(["light_advance", "sunlight_enemy", "sacred_judgment"]);

/** Случайные разные стихии: Пробуждение берёт две. */
function pickElements(count: number): DamageElement[] {
  const pool = [...NATURE_ELEMENTS];
  const out: DamageElement[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

/** Негативные эффекты героя (те же, что снимает очищение): от них растёт сила Великана. */
function heroNegativeCount(b: BattleState): number {
  const st = b.p.statuses as unknown as Record<string, number>;
  return HERO_NEGATIVE_KEYS.filter((k) => (st[k] ?? 0) > 0).length;
}

/** Рана героя от собственного приёма: 2% макс. ОЗ за ход. */
function selfWound(b: BattleState, rounds: number) {
  applyPlayerDot(b, "wound", rounds, Math.max(1, Math.round(b.p.maxHp * 0.02)));
}

/** Слабость героя на раунды (Великан): обычные атаки слабее. */
function selfWeaken(b: BattleState, rounds: number) {
  b.p.statuses.weaken = Math.max(b.p.statuses.weaken, rounds);
  push(b, `Слабость на ${rounds} раунд(а): твои удары слабее.`, "p");
}

/** Стихийная рана (Природа N1): огонь — горение, лёд — обморожение, кислота — яд. */
function natureWound(b: BattleState, element: DamageElement) {
  const rounds = skv(b, "nature_n1", "rounds");
  if (element === "acid") {
    applyEnemyStatus(b, "poison", rounds, skillDotTick("poison", b.p.level, b.enemy.maxHp));
    return;
  }
  const kind = element === "fire" ? "burn" : "chill";
  const dot = magicDot(b, kind, rounds, skillDotTick(kind, b.p.level, b.enemy.maxHp));
  applyEnemyStatus(b, kind, dot.rounds, dot.tick);
}

/** Природа: стихийные заряды — +1 за каждый стихийный приём, до предела. Щит ярости (P6): каждый новый заряд даёт барьер. */
function gainNatureCharge(b: BattleState) {
  const before = skc(b, "charge");
  const after = Math.min(NATURE_CHARGE_MAX, before + 1);
  if (after === before) return;
  sks(b, "charge", after);
  if (skOn(b, "nature_p6")) b.p.barrier = (b.p.barrier ?? 0) + Math.round(b.p.maxHp * (skv(b, "nature_p6", "pct") / 100));
}

/** Множитель стихийного урона: Вихрь ярости (P3, по зарядам стихий) и Стихийный приём (P2). */
function elementalBonusNow(b: BattleState): number {
  const chargePart = skOn(b, "nature_p3") ? skc(b, "charge") * (skv(b, "nature_p3", "pct") / 100) : 0;
  const techPart = skOn(b, "nature_p2") ? 1 + skv(b, "nature_p2", "pct") / 100 : 1;
  return (1 + chargePart) * techPart;
}

/** Множитель приёма от узлов Великана и Природы: Гнёт (+5% за негатив), Чужая боль (P4), Природная сила (P4, за стаки). */
function techniqueExtraMultNow(b: BattleState, ws: WeaponSkillDef, spentFury: number): number {
  let m = 1;
  if (ws.effect === "giant_weight") m *= 1 + 0.05 * heroNegativeCount(b);
  if (skOn(b, "giant_p4") && (b.enemy.statuses.breakRounds ?? 0) > 0) m *= 1 + skv(b, "giant_p4", "pct") / 100;
  if (spentFury > 0 && skOn(b, "nature_p4")) m *= 1 + skv(b, "nature_p4", "pct") / 100;
  if (LIGHT_TECH_EFFECTS.has(ws.effect ?? "") && skOn(b, "light_p2")) m *= 1 + skv(b, "light_p2", "pct") / 100;
  /* Стихийный: Пылающий удар (P3) — по горящему врагу; Стылый удар (P4) — по замороженному; Стихийный вихрь ×1,3 при обоих. */
  if (skOn(b, "element_p3") && (b.enemy.statuses.burn ?? 0) > 0) m *= 1 + skv(b, "element_p3", "pct") / 100;
  if (skOn(b, "element_p4") && (b.enemy.statuses.chill ?? 0) > 0) m *= 1 + skv(b, "element_p4", "pct") / 100;
  if (ws.effect === "elemental_vortex" && (b.enemy.statuses.burn ?? 0) > 0 && (b.enemy.statuses.chill ?? 0) > 0) m *= 1.3;
  /* Тёмный отпечаток: Ледяной расчёт (P4) — по замороженному; Проклятый взгляд ×1,3 по замороженному; Печать бездны ×1,5 по проклятому.
     Живучесть: Последний вздох ×1,5 при ОЗ героя ниже 30%; Жатва жизни ×1,5 при ОЗ врага ниже 30%. */
  if (skOn(b, "brand_p4") && (b.enemy.statuses.chill ?? 0) > 0) m *= 1 + skv(b, "brand_p4", "pct") / 100;
  if (ws.effect === "cursed_gaze" && (b.enemy.statuses.chill ?? 0) > 0) m *= 1.3;
  if (ws.effect === "abyss_seal" && (b.enemy.statuses.curse ?? 0) > 0) m *= 1.5;
  if (ws.effect === "last_breath" && b.p.hp < b.p.maxHp * 0.3) m *= 1.5;
  if (ws.effect === "life_harvest" && b.enemy.hp < b.enemy.maxHp * 0.3) m *= 1.5;
  /* Запретный: Тёмная слабость (N2) — по проклятому врагу; Сила отчаяния (P6) — при ОЗ героя ниже 50%. */
  if (skOn(b, "forbidden_n2") && (b.enemy.statuses.curse ?? 0) > 0) m *= 1 + skv(b, "forbidden_n2", "pct") / 100;
  if (skOn(b, "forbidden_p6") && b.p.hp < b.p.maxHp * 0.5) m *= 1 + skv(b, "forbidden_p6", "pct") / 100;
  /* Цена знания (P1) и Запретный обет (P5): урон приёмов магией. */
  if (techniqueHitKind({ magic: ws.magic, effect: ws.effect }) === "magic") {
    if (skOn(b, "forbidden_p1")) m *= 1 + skv(b, "forbidden_p1", "dmg") / 100;
    if (skOn(b, "forbidden_p5")) m *= 1 + skv(b, "forbidden_p5", "dmg") / 100;
  }
  return m;
}

/** Великан, обычная атака: Цепь ран (N1) — шанс сломать броню врага. */
function giantAttackRiders(b: BattleState) {
  if (b.enemy.hp <= 0 || !skOn(b, "giant_n1")) return;
  if (Math.random() < skv(b, "giant_n1", "chance") / 100) {
    applyEnemyBreak(b, 0, 0.25, skv(b, "giant_n1", "rounds"), "Цепь ран");
  }
}

/** Природа, обычная атака: Стихийный отклик (P1) — дополнительный стихийный удар на половину урона. */
function natureAttackRiders(b: BattleState) {
  if (b.enemy.hp <= 0 || !skOn(b, "nature_p1")) return;
  if (Math.random() >= skv(b, "nature_p1", "chance") / 100) return;
  const element = pickElements(1)[0];
  /* Превью броска: без расхода подготовки героя и без крита. */
  const roll = calcWeaponRoll(b, 1, 0, { preview: true });
  const dealt = elementalHit(b, Math.max(1, Math.round(roll.d * 0.5 * elementalBonusNow(b))), " [Стихийный отклик]", element, true);
  if (dealt > 0 && b.enemy.hp > 0 && skOn(b, "nature_n1")) natureWound(b, element);
}

/** Стойкость: Сопротивление боли (P6 «Великана», +% за негатив героя, до 3). */
function tenacityBonusNow(b: BattleState): number {
  let bonus = skOn(b, "giant_p6") ? (Math.min(3, heroNegativeCount(b)) * skv(b, "giant_p6", "pct")) / 100 : 0;
  /* Непоколебимость (Стена, P6): стойкость, пока броня не ниже порога. */
  if (skOn(b, "wall_p6") && playerArmorNow(b) >= WALL_P6_ARMOR) bonus += skv(b, "wall_p6", "pct") / 100;
  /* Гибкость (Универсальный боец, P5): стойкость. */
  if (skOn(b, "fighter_p5")) bonus += skv(b, "fighter_p5", "pct") / 100;
  return bonus;
}
/** Порог брони для Непоколебимости (Стена, P6). */
const WALL_P6_ARMOR = 20;

/* Универсальный боец: комбо считает разные типы действий за ход (битовая маска в skillState.comboMask). */
const COMBO_KIND_STRIKE = 1;
const COMBO_KIND_TECH = 2;
const COMBO_KIND_GUARD = 4;
const COMBO_KIND_ITEM = 8;
const COMBO_KIND_SPECIAL = 16;
/** Число ударов связок (T1–T4): каждый удар — обычный, без бонуса приёма. */
const COMBO_TECH_HITS: Record<string, number> = { combo_link: 2, combo_double: 2, combo_triple: 3, combo_storm: 4 };
/** Дуэлянт (Артист): число ударов приёма; не «Multi» — бонус приёма на каждый удар. */
const DUEL_TECH_HITS: Record<string, number> = { blade_dance: 3, cross_strike: 2, grand_finale: 3 };

/** Связки: каждый удар — отдельный тип действия. Приём даёт свой тип; здесь — дополнительные типы ударов связки. */
const COMBO_TECH_KINDS: Record<string, number> = {
  combo_link: COMBO_KIND_STRIKE,
  combo_double: COMBO_KIND_STRIKE | COMBO_KIND_GUARD,
  combo_triple: COMBO_KIND_STRIKE | COMBO_KIND_SPECIAL,
  combo_storm: COMBO_KIND_STRIKE | COMBO_KIND_SPECIAL | COMBO_KIND_GUARD,
  /* Танец клинков (Артист T2): три удара — приём, удар и особое, три разных типа в комбо. */
  blade_dance: COMBO_KIND_STRIKE | COMBO_KIND_SPECIAL,
};

/** Тип действия для комбо: удар, приём, защита, предмет, особое. Конец хода и бегство не считаются. */
function comboKindOf(a: PlayerAction): number {
  switch (a.type) {
    case "attack":
      return COMBO_KIND_STRIKE;
    case "weapon_skill":
    case "epic_skill":
      return COMBO_KIND_TECH;
    case "guard":
      return COMBO_KIND_GUARD;
    case "item":
      return COMBO_KIND_ITEM;
    case "armor_skill":
    case "archetype_skill":
    case "struggle":
      return COMBO_KIND_SPECIAL;
    default:
      return 0;
  }
}
function popcountKinds(mask: number): number {
  let n = 0;
  for (let m = mask; m; m >>= 1) n += m & 1;
  return n;
}
/** Сколько разных типов действий уже сделано в этом ходу (включая текущее, если оно зафиксировано). */
function comboKindsNow(b: BattleState): number {
  return popcountKinds(skc(b, "comboMask"));
}
/** Фиксирует тип текущего действия в ходу. Новый тип после первого даёт Перестановку (N1). */
function comboCommit(b: BattleState, a: PlayerAction) {
  const kind = comboKindOf(a);
  if (!kind) return;
  const mask = skc(b, "comboMask");
  const isNew = !(mask & kind);
  const tech = a.type === "weapon_skill" ? techniqueById(b, a.id) : null;
  const extra = tech ? COMBO_TECH_KINDS[tech.effect ?? ""] ?? 0 : 0;
  if (isNew && popcountKinds(mask) >= 1 && skOn(b, "fighter_n1")) {
    const gain = Math.min(b.p.staminaMax - b.p.stamina, skv(b, "fighter_n1", "stamina"));
    if (gain > 0) {
      b.p.stamina += gain;
      push(b, `Перестановка: +${gain} выносливости за новое действие.`, "p");
    }
  }
  if (isNew && popcountKinds(mask) >= 1 && skOn(b, "artist_p4")) {
    const gain = Math.min(b.p.staminaMax - b.p.stamina, skv(b, "artist_p4", "stam"));
    if (gain > 0) {
      b.p.stamina += gain;
      push(b, `Смена ролей: +${gain} выносливости.`, "p");
    }
  }
  sks(b, "comboMask", mask | kind | extra);
  sks(b, "comboLast", kind);
}
/** Расходники Базы бойца считаются от СИЛ: ЛОВ и ИНТ в формулах заменяются СИЛ. */
function scaleStatsNow(b: BattleState): Record<StatKey, number> {
  if (!skOn(b, "fighter_base")) return b.p.stats;
  return { ...b.p.stats, agi: b.p.stats.str, int: b.p.stats.str };
}
/** Максимум выносливости героя: Выносливость (P2) +%, База бойца +15%. */
function comboStaminaMax(pl: Player): number {
  let v = staminaMax(pl.stats);
  if ((pl.skillRanks?.fighter_p2 ?? 0) > 0) v = Math.round(v * (1 + skillNum(pl.skillRanks, "fighter_p2", "pct") / 100));
  if ((pl.skillRanks?.fighter_base ?? 0) > 0) v = Math.round(v * 1.15);
  return v;
}

/** Бонус сопротивления магии: Лесная кожа (P5), Сопротивление боли (P6, по негативам, до 3), Лесной покров (+20%). */
function magicResistBonusNow(b: BattleState): number {
  let pct = 0;
  if (skOn(b, "giant_p6")) pct += Math.min(3, heroNegativeCount(b)) * skv(b, "giant_p6", "pct");
  if (skOn(b, "nature_p5")) pct += skv(b, "nature_p5", "pct");
  if (skOn(b, "light_p6")) pct += skv(b, "light_p6", "pct");
  if ((b.p.statuses.coverRounds ?? 0) > 0) pct += 20;
  return pct / 100;
}

function applyPactDrain(b: BattleState, rounds: number) {
  if (b.enemy.hp <= 0) return;
  const total = rounds + (hasPassive(b, "arch_warlock_10") ? 2 : 0);
  b.enemy.statuses.drainRounds = Math.max(b.enemy.statuses.drainRounds ?? 0, total);
  b.enemy.statuses.drainTick = Math.max(1, Math.round(b.enemy.maxHp * PACT_DRAIN_SHARE));
  push(b, `Иссушение: ${b.enemy.def.name} теряет ${b.enemy.statuses.drainTick} ОЗ в начале своего хода, ходов: ${total}; ты получаешь столько же.`, "p");
  if (enemyDrainSteal(b)) {
    b.enemy.statuses.drainRounds = Math.max(0, (b.enemy.statuses.drainRounds ?? 0) - 1);
    if (b.enemy.statuses.drainRounds === 0) b.enemy.statuses.drainTick = 0;
    finishIfEnemyDead(b);
  }
}

/** Иссушение: в конце раунда герой теряет долю макс. ОЗ (мимо брони), враг лечится на половину. */
function drainRoundTick(b: BattleState) {
  if (b.over || b.p.statuses.drain <= 0 || b.p.hp <= 0 || b.enemy.hp <= 0) return;
  const t = drainTick(b.p.maxHp, b.p.statuses.drain);
  b.p.hp = Math.max(0, b.p.hp - t.damage);
  flash(b, "p", "hit", t.damage, "pure");
  const healed = Math.min(t.heal, Math.max(0, b.enemy.maxHp - b.enemy.hp));
  if (healed > 0) b.enemy.hp += healed;
  push(b, `Иссушение: −${t.damage} ОЗ; ${b.enemy.def.name} восстанавливает ${healed} ОЗ.`, "e");
  b.p.statuses.drain -= 1;
  heroDeathCheck(b);
}

/** Приёмы, которые запрещает Немота (свиток, магический приём, спец-приём архетипа). */

/** Уклонение твари: тип плюс род, всегда от текущего определения. */
function enemyEvade(b: BattleState): number {
  if ((b.p.statuses.noEvade ?? 0) > 0 || (b.enemy.statuses.noEvade ?? 0) > 0) return 0;
  return combineChances([
    monsterEvade(b.enemy.def.race, b.enemy.mtype),
    monsterEvasionBonus(enemyStats(b).agi),
    (b.enemy.statuses.retreatEvade ?? 0) > 0 ? 0.25 : 0,
  ]);
}

/* Характеристики врага. Старый бой без раскладки считается нулевым. */
function enemyStats(b: BattleState): MonsterStats {
  return b.enemy.stats ?? NO_MONSTER_STATS;
}

/* Крит врага: ЛОВ плюс эффекты; эффекты при истощении не работают, характеристики — работают. */
function enemyCritChance(b: BattleState): number {
  return combineChances([monsterCritChance(enemyStats(b).agi), effectsDepleted(b) ? 0 : eChance(b, "crit_chance")]);
}

function enemyCritMult(b: BattleState): number {
  const effectPct = effectsDepleted(b) ? 0 : eEffect(b, "crit_mult");
  return 2 + effectPct / 100 + monsterCritDamageBonus(enemyStats(b).agi);
}

/** Хранитель Загадок держит 75% сопротивления и укрепления; каждая разгаданная загадка снимает 25%. */
function sphinxShare(b: BattleState): number {
  return Math.max(0, 0.75 - 0.25 * (b.enemy.sphinxDown ?? 0));
}

/** Укрепление врага от рода; у Хранителя Загадок — своё. */
function enemyFortifyBase(b: BattleState): number {
  return b.enemy.def.id === "boss_sphinx" ? sphinxShare(b) : raceFortify(b.enemy.def.race);
}

/* Магическое сопротивление врага: ИНТ плюс эффекты. gated — эффекты при истощении не работают. */
function enemyMagicResist(b: BattleState, gated = false): number {
  if (b.enemy.def.id === "boss_sphinx") {
    const share = sphinxShare(b);
    return (b.enemy.statuses.shatterRounds ?? 0) > 0 ? share * 0.5 : share;
  }
  const effect = gated && effectsDepleted(b) ? 0 : eChance(b, "magic_resist");
  const r = combineChances([monsterMagicResist(enemyStats(b).int), effect]);
  return (b.enemy.statuses.shatterRounds ?? 0) > 0 ? r * 0.5 : r;
}

/* Ум врага: прибавка к урону приёмов за очко ИНТ (обычный удар — без прибавки). */
function enemyTechniqueBonus(b: BattleState, move: EnemyMove): number {
  return move === "attack" ? 0 : monsterTechniqueBonus(enemyStats(b).int);
}

function bossResists(b: BattleState): boolean {
  if (!b.isBoss) return false;
  if (Math.random() < BOSS_EFFECT_RESIST) {
    push(b, `${b.enemy.def.name} отражает эффект (сопротивление босса 25%).`, "e");
    return true;
  }
  return false;
}
/** Зелье иммунитета сейчас защищает героя от этого эффекта. */
function playerImmune(b: BattleState, id: ImmunityEffect): boolean {
  return (b.p.statuses.immune[id] ?? 0) > 0;
}

/** Иммунитет срабатывает: эффект не накладывается, в журнале видно почему. */
function immuneNote(b: BattleState, id: ImmunityEffect): boolean {
  if (playerImmune(b, id)) {
    push(b, `Иммунитет: ${IMMUNITY_NAMES[id]} не накладывается.`, "p");
    return true;
  }
  const rf = b.p.statuses.resistFx?.[id];
  if (rf && rf.rounds > 0 && Math.random() < rf.chance) {
    push(b, `Сопротивление: ${IMMUNITY_NAMES[id]} не накладывается.`, "p");
    return true;
  }
  return false;
}

/** Сколько наложений яда или кровотечения висит на герое. */
function playerDotStacks(b: BattleState, kind: "poison" | "wound"): number {
  const rounds = kind === "poison" ? b.p.statuses.poison : b.p.statuses.wound;
  if (rounds <= 0) return 1;
  const key = kind === "poison" ? "poisonStacks" : "woundStacks";
  return Math.max(1, b.p.statuses[key] ?? 1);
}

/**
 * Новое наложение яда или кровотечения на героя: срок обновляется до большего,
 * а урон за тик складывается без предела наложений.
 */
function applyPlayerDot(b: BattleState, kind: "poison" | "wound", rounds: number, tick: number): number {
  if (immuneNote(b, kind === "poison" ? "poison" : "bleed")) return 0;
  const key = kind === "poison" ? "poisonStacks" : "woundStacks";
  const tickKey = kind === "poison" ? "poisonTick" : "woundTick";
  const active = kind === "poison" ? b.p.statuses.poison > 0 : b.p.statuses.wound > 0;
  const prev = active ? (b.p.statuses[key] ?? 1) : 0;
  const stacks = prev + 1;
  b.p.statuses[key] = stacks;
  b.p.statuses[tickKey] = refreshedTick(active, b.p.statuses[tickKey], tick);
  if (kind === "poison") b.p.statuses.poison = Math.max(b.p.statuses.poison, rounds);
  else b.p.statuses.wound = Math.max(b.p.statuses.wound, rounds);
  heroFirstTick(b, kind === "poison" ? "poison" : "wound");
  return stacks;
}

/** Тик героя от прямой жертвы: горение, обморожение и проклятие ставятся без стеков. */
function setPlayerTick(b: BattleState, key: "burn" | "chill" | "curse", rounds: number, tick: number) {
  const active = b.p.statuses[key] > 0;
  const tickKey = key === "burn" ? "burnTick" : key === "chill" ? "chillTick" : "curseTick";
  b.p.statuses[tickKey] = refreshedTick(active, b.p.statuses[tickKey], tick);
  b.p.statuses[key] = Math.max(b.p.statuses[key], rounds);
  heroFirstTick(b, key);
}

/** Сколько наложений яда или кровотечения висит на враге. */
function enemyDotStacks(b: BattleState, kind: "poison" | "bleed"): number {
  const cur = kind === "poison" ? b.enemy.statuses.poison : b.enemy.statuses.bleed;
  if (cur <= 0) return 1;
  const key = kind === "poison" ? "poisonStacks" : "bleedStacks";
  return Math.max(1, b.enemy.statuses[key] ?? 1);
}

/** Сколько брони снимает раскол от свойства оружия: величина свойства, не меньше 1. */
export function sunderBreakAmount(value: number): number {
  return Math.max(1, Math.round(Math.max(0, value)));
}

/** Сколько брони снимает раскол монстра: растёт с его уровнем. */
export function enemySunderBreak(level: number): number {
  return 1 + Math.min(2, Math.max(0, Math.floor((Math.max(1, level) - 1) / 4)));
}

/** Прямое наложение горения, обморожения или проклятия врагу: тик и срок (без стеков). */
function setEnemyTick(b: BattleState, key: "burn" | "chill" | "curse", rounds: number, tick: number) {
  const active = b.enemy.statuses[key] > 0;
  const tk = ENEMY_TICK_KEY[key];
  const t = b.isBoss ? bossDotTick(key, b.enemy.maxHp) : tick;
  b.enemy.statuses[tk] = refreshedTick(active, b.enemy.statuses[tk], t);
  b.enemy.statuses[key] = Math.max(b.enemy.statuses[key], rounds);
  enemyFirstTick(b, key);
}

/** Тик периодического урона врага по ключу статуса; у остальных эффектов тика нет. */
const ENEMY_TICK_KEY = {
  bleed: "bleedTick", poison: "poisonTick", burn: "burnTick", chill: "chillTick", curse: "curseTick", blight: "blightTick",
} as const;

function applyEnemyStatus(
  b: BattleState,
  key: "chill" | "bleed" | "poison" | "fear" | "blight" | "wither" | "curse" | "burn",
  rounds: number,
  tick = 0,
) {
  const immuneKeys: Record<string, "poison" | "bleed" | "fear"> = { poison: "poison", bleed: "bleed", fear: "fear" };
  const immuneKey = immuneKeys[key];
  if (immuneKey && raceImmuneTo(b.enemy.def.race, immuneKey)) {
    push(b, `${b.enemy.def.name} невосприимчив к этому эффекту (${MONSTER_RACE_META[b.enemy.def.race].name.toLowerCase()}).`, "sys");
    return;
  }
  /* Дракон устойчив ко всем эффектам: половина наложений просто не держится. */
  const raceResist = raceEffectResist(b.enemy.def.race);
  if (raceResist > 0 && Math.random() < raceResist) {
    push(b, `${b.enemy.def.name} стряхивает эффект (сопротивление ${Math.round(raceResist * 100)}%).`, "e");
    return;
  }
  if (bossResists(b)) return;
  const resist = combineChances([monsterTenacity(enemyStats(b).str), effectsDepleted(b) ? 0 : eChance(b, "resist")]) *
    ((b.enemy.statuses.shatterRounds ?? 0) > 0 ? 0.5 : 1);
  if (resist > 0 && Math.random() < resist) {
    push(b, `${b.enemy.def.name} сопротивляется эффекту.`, "e");
    return;
  }
  const wasActive = b.enemy.statuses[key] > 0;
  if (key in ENEMY_TICK_KEY) {
    const tk = ENEMY_TICK_KEY[key as keyof typeof ENEMY_TICK_KEY];
    /* Босс получает периодику процентом от своего макс. ОЗ; остальные — тик источника. */
    const t = b.isBoss ? bossDotTick(key as "bleed" | "poison" | "burn" | "chill" | "curse" | "blight", b.enemy.maxHp) : tick;
    b.enemy.statuses[tk] = refreshedTick(wasActive, b.enemy.statuses[tk], t);
  }
  b.enemy.statuses[key] = Math.max(b.enemy.statuses[key], statusRounds(b, rounds));
  /* Яд и кровотечение складываются: каждое новое наложение усиливает урон за тик. */
  if (key === "poison" || key === "bleed") {
    const stackKey = key === "poison" ? "poisonStacks" : "bleedStacks";
    const prev = wasActive ? (b.enemy.statuses[stackKey] ?? 1) : 0;
    b.enemy.statuses[stackKey] = prev + 1;
  }
  if (key in ENEMY_TICK_KEY) enemyFirstTick(b, key as keyof typeof ENEMY_TICK_KEY);
}
/** Свойства оружия, которые срабатывают прямо от удара: кровотечение, яд, раскол. */
/** Масло данного вида сейчас действует на враге (срок не вышел). */
function enemyOil(b: BattleState, kind: OilKind): boolean {
  return b.enemy.statuses.oilType === kind && b.enemy.statuses.oilRounds > 0;
}

/** Лёд под маслом режет силу атаки врага на долю из предмета. */
function enemyOilAttackMult(b: BattleState): number {
  return enemyOil(b, "ice") ? 1 - (b.enemy.statuses.oilCut ?? 0) : 1;
}

/** Огонь или лёд на враге: тик за раунд, срок OIL_ROUNDS. Сильнейший тик держится. */
function applyOilTick(b: BattleState, kind: "fire" | "ice", power: number, cut: number, element: DamageElement) {
  if (raceElementMult(b.enemy.def.race, element) <= 0) {
    push(b, `${b.enemy.def.name} не поддаётся маслу: ${OIL_NAMES[kind]} не действует.`, "sys", element);
    return;
  }
  const renew = enemyOil(b, kind);
  b.enemy.statuses.oilTick = refreshedTick(renew && b.enemy.statuses.oilType === kind, b.enemy.statuses.oilTick, power);
  b.enemy.statuses.oilType = kind;
  b.enemy.statuses.oilRounds = OIL_ROUNDS;
  b.enemy.statuses.oilCut = kind === "ice" ? cut : 0;
  push(
    b,
    renew
      ? `Смазанный клинок обновляет ${OIL_NAMES[kind]} на ${b.enemy.def.name}: ${OIL_ROUNDS} раунда.`
      : `Смазанный клинок накладывает ${OIL_NAMES[kind]} на ${b.enemy.def.name}: ${OIL_ROUNDS} раунда.`,
    "p",
    element,
  );
  if (enemyOilTick(b)) {
    b.enemy.statuses.oilRounds = Math.max(0, b.enemy.statuses.oilRounds - 1);
    finishIfEnemyDead(b);
  }
}

/**
 * Удар смазанным оружием применяет вид масла. Острота работает на урон героя
 * (см. hitEnemy), остальные виды накладываются на врага.
 */
function oilOnHit(b: BattleState, _hitDamage: number) {
  const s = b.p.statuses;
  const kind = s.oilType;
  if (!kind || s.oilRounds <= 0 || b.enemy.hp <= 0) return;
  const power = s.oilPower ?? 0;
  switch (kind) {
    case "fire":
      applyOilTick(b, "fire", power, 0, "fire");
      return;
    case "ice":
      applyOilTick(b, "ice", power, s.oilCut ?? 0, "ice");
      return;
    case "sunder": {
      addEnemyBreak(b, "Раскол (масло)", power, 0, OIL_ROUNDS);
      push(b, `Раскол: броня ${b.enemy.def.name} −${power} на ${OIL_ROUNDS} раунда.`, "p");
      return;
    }
    case "weak": {
      addEnemyBreak(b, "Разрушение (масло)", 0, power, OIL_ROUNDS);
      push(b, `Разрушение: броня ${b.enemy.def.name} −${Math.round(power * 100)}% на ${OIL_ROUNDS} раунда.`, "p");
      return;
    }
    case "magic":
      elementalHit(b, power, " Масло: магия.", undefined);
      return;
    case "drain": {
      b.enemy.statuses.oilType = "drain";
      b.enemy.statuses.oilRounds = OIL_ROUNDS;
      push(b, `${b.enemy.def.name} не может восстанавливать здоровье: иссушение на ${OIL_ROUNDS} раунда.`, "p");
      return;
    }
    case "exhaust": {
      /* Один случайный положительный эффект врага снимается и не возвращается EXHAUST_ROUNDS раундов. */
      const e = b.enemy;
      const pool = [...(e.fury > 0 ? ["fury"] : []), ...(e.shield ? ["shield"] : [])];
      if (pool.length === 0) {
        push(b, `Масло истощения: у ${e.def.name} нечего снимать.`, "sys");
        return;
      }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick === "fury") e.fury = 0;
      if (pick === "shield") e.shield = false;
      e.depleted = Math.max(e.depleted, EXHAUST_ROUNDS);
      const names: Record<string, string> = { fury: "ярость", shield: "костяной щит" };
      push(b, `Масло истощения: у ${e.def.name} снято ${names[pick]}, возврат заблокирован на ${EXHAUST_ROUNDS} раунда.`, "p");
      return;
    }
    default:
      return; // острота и усталость: не на ударе врага
  }
}

function weaponHitEffects(b: BattleState) {
  if (b.enemy.hp <= 0) return;
  const chanceOf = (id: GearEffectId) => Math.min(0.95, effectPower(b, id) / 100);
  /* Величина срабатывания — из свойства предмета (тик за ход или броня за удар), а не от уровня героя. */
  const gearTick = (id: GearEffectId) => Math.max(1, Math.round(b.p.effectValue?.[id] ?? 0));
  const bleedChance = chanceOf("bleed");
  if (bleedChance > 0 && Math.random() < bleedChance) {
    applyEnemyStatus(b, "bleed", 3, gearTick("bleed"));
    if (b.enemy.statuses.bleed > 0) push(b, `${b.enemy.def.name} истекает кровью от раны.`, "p");
  }
  const poisonChance = chanceOf("poison_damage");
  if (b.enemy.hp > 0 && poisonChance > 0 && Math.random() < poisonChance) {
    applyEnemyStatus(b, "poison", 3, gearTick("poison_damage"));
    if (b.enemy.statuses.poison > 0) push(b, `Яд с клинка разъедает ${b.enemy.def.name}.`, "p");
  }
  const sunderChance = chanceOf("sunder");
  if (b.enemy.hp > 0 && sunderChance > 0 && b.enemy.armor > 0 && !bossResists(b) && Math.random() < sunderChance) {
    /* Чем выше уровень свойства, тем больше брони снимает каждое наложение. */
    const breakAmount = sunderBreakAmount(gearTick("sunder"));
    b.enemy.armor = Math.max(0, b.enemy.armor - breakAmount);
    push(b, `Раскол: броня ${b.enemy.def.name} треснула (−${breakAmount}, осталось ${b.enemy.armor}).`, "p");
  }
  const scorchChance = chanceOf("scorch");
  if (b.enemy.hp > 0 && scorchChance > 0 && Math.random() < scorchChance) {
    applyEnemyStatus(b, "burn", 3, gearTick("scorch"));
    if (b.enemy.statuses.burn > 0) push(b, `Жар опаляет ${b.enemy.def.name}.`, "p");
  }
  const frostChance = chanceOf("frost_bite");
  if (b.enemy.hp > 0 && frostChance > 0 && Math.random() < frostChance) {
    applyEnemyStatus(b, "chill", 3, gearTick("frost_bite"));
    if (b.enemy.statuses.chill > 0) push(b, `Обморожение сковывает ${b.enemy.def.name}.`, "p");
  }
}

function healEnemy(b: BattleState, amount: number): number {
  if (b.enemy.statuses.oilType === "drain" && b.enemy.statuses.oilRounds > 0) {
    push(b, `${b.enemy.def.name} не может восстанавливать здоровье: иссушение масла.`, "e");
    return 0;
  }
  if ((b.enemy.statuses.eruptWither ?? 0) > 0) amount = Math.round(amount * 0.8);
  if (effectsDepleted(b)) {
    push(b, `${b.enemy.def.name} не может лечиться: истощение (ещё ${b.enemy.depleted} ход.).`, "e");
    return 0;
  }
  if (raceCannotHeal(b.enemy.def.race)) {
    push(b, `${b.enemy.def.name} не восстанавливает здоровье: конструкт не поддаётся лечению.`, "e");
    return 0;
  }
  if (b.enemy.statuses.wither > 0) {
    const dmg = Math.max(1, Math.round(amount * (1 - enemyMagicResist(b))));
    b.enemy.hp = Math.max(0, b.enemy.hp - dmg);
    push(b, `Увядание обращает лечение ${b.enemy.def.name} в ${dmg} магического урона.`, "p");
    return 0;
  }
  const mult = b.enemy.statuses.chill > 0 ? CHILL_HEAL_MULT : 1;
  const requested = Math.max(0, Math.round(amount * mult));
  const heal = biomeHealingAmount(b.biome, requested);
  const actual = Math.min(b.enemy.maxHp - b.enemy.hp, heal);
  b.enemy.hp += actual;
  return actual;
}

/**
 * Приём героя по id из списка приёмов боя. Без id — основной приём оружия (внутренние вызовы повтора).
 * Приём, которого нет в списке, но который стоит основным, тоже находится.
 */
export function techniqueById(b: BattleState, id?: string): WeaponSkillDef | null {
  if (!id) return b.p.weaponSkill;
  return b.p.techniques.find((t) => t.id === id) ?? (b.p.weaponSkill?.id === id ? b.p.weaponSkill : null);
}

/** Перезарядка приёма по id: 0, если приём готов. */
export function techCdOf(b: BattleState, id: string): number {
  return b.p.techCds[id] ?? 0;
}

function setTechCd(b: BattleState, id: string, rounds: number) {
  b.p.techCds[id] = Math.max(0, rounds);
}

/**
 * Маг. барьер поглощает урон первым. Яды и кровотечение его обходят: их считают отдельно.
 * Возвращает остаток урона, который дошёл до здоровья.
 */
/** Абсолютное знание: сбрасывает перезарядку всех приёмов героя. */
function resetTechniqueCooldowns(b: BattleState) {
  for (const k of Object.keys(b.p.techCds)) b.p.techCds[k] = 0;
  for (const k of Object.keys(b.p.epicCds)) b.p.epicCds[k] = 0;
  for (const k of Object.keys(b.p.armorCds)) b.p.armorCds[k] = 0;
  push(b, "Барьер снят: перезарядка всех приёмов сброшена.", "p");
}

/** Абсолютное знание: обычная атака сокращает перезарядку самого длинного приёма на 1 раунд. */
function reduceOneTechniqueCooldown(b: BattleState) {
  const cds: { v: number; set: (x: number) => void }[] = [];
  for (const k of Object.keys(b.p.techCds)) cds.push({ v: b.p.techCds[k], set: (x) => { b.p.techCds[k] = x; } });
  for (const k of Object.keys(b.p.epicCds)) cds.push({ v: b.p.epicCds[k], set: (x) => { b.p.epicCds[k] = x; } });
  for (const k of Object.keys(b.p.armorCds)) cds.push({ v: b.p.armorCds[k], set: (x) => { b.p.armorCds[k] = x; } });
  const target = cds.filter((c) => c.v > 0).sort((x, y) => y.v - x.v)[0];
  if (target) target.set(target.v - 1);
}

/** Единение стихий: пока приём оружия перезаряжается, обычная атака наносит магический урон. */
function archBasicKind(b: BattleState): HitKind {
  return hasPassive(b, "arch_archmage_5") && Object.values(b.p.techCds).some((v) => v > 0) ? "magic" : "phys";
}

/**
 * Единение стихий: приём или свиток с шансом 25% накладывает горение (50%) или обморожение (50%) на 3 раунда.
 * Бонусный тик: уровень героя × 5 для горения, × 3 для обморожения. Рубеж 10 держит срок до конца боя.
 */
function archmageProc(b: BattleState) {
  if (!hasPassive(b, "arch_archmage_5") || b.enemy.hp <= 0 || Math.random() >= 0.25) return;
  const kind = Math.random() < 0.5 ? "burn" : "chill";
  const rounds = hasPassive(b, "arch_archmage_10") ? BURN_UNTIL_END : 3;
  applyEnemyStatus(b, kind, rounds, 0);
  if ((b.enemy.statuses[kind] ?? 0) <= 0) return;
  const lvl = Math.max(1, Math.floor(b.p.level));
  if (kind === "burn") b.enemy.statuses.archBurn = lvl * 5;
  else b.enemy.statuses.archChill = lvl * 3;
  push(b, `Единение стихий: ${kind === "burn" ? "горение" : "обморожение"} на ${b.enemy.def.name} (бонус ${kind === "burn" ? "×5" : "×3"} уровня).`, "p");
}

/** Единение стихий: бонусный тик проков в начале каждого хода героя. Без соответствующего статуса бонус гаснет. */
function archProcTick(b: BattleState) {
  if ((b.enemy.statuses.burn ?? 0) <= 0) b.enemy.statuses.archBurn = 0;
  if ((b.enemy.statuses.chill ?? 0) <= 0) b.enemy.statuses.archChill = 0;
  const burn = b.enemy.statuses.archBurn ?? 0;
  if (burn > 0 && b.enemy.hp > 0) {
    b.enemy.hp -= burn;
    push(b, `Горение Единения стихий: −${burn} ОЗ у ${b.enemy.def.name}.`, "p");
  }
  const chill = b.enemy.statuses.archChill ?? 0;
  if (chill > 0 && b.enemy.hp > 0) {
    const d = magicTickFrom(chill, enemyMagicResist(b));
    b.enemy.hp -= d;
    push(b, `Обморожение Единения стихий: −${d} ОЗ у ${b.enemy.def.name}.`, "p");
  }
}

export function absorbBarrier(b: BattleState, dmg: number, byEnemy = true): number {
  const pool = b.p.barrier ?? 0;
  if (dmg <= 0 || pool <= 0) return dmg;
  const absorbed = Math.min(pool, dmg);
  b.p.barrier = pool - absorbed;
  if ((b.p.statuses.bloodVeilTurns ?? 0) > 0) b.p.statuses.bloodVeilAmt = Math.max(0, (b.p.statuses.bloodVeilAmt ?? 0) - absorbed);
  /* Абсолютное знание (рубеж 10): снятый барьер сбрасывает перезарядку всех приёмов. */
  if (b.p.barrier <= 0 && hasPassive(b, "arch_archmage_10")) resetTechniqueCooldowns(b);
  if ((b.p.statuses.bubbleTurns ?? 0) > 0) b.p.statuses.bubbleAbsorbed = (b.p.statuses.bubbleAbsorbed ?? 0) + absorbed;
  push(b, `Маг. барьер поглощает ${absorbed} урона${b.p.barrier <= 0 ? ", барьер разрушен" : ""}.`, "p");
  if (b.p.barrier <= 0 && byEnemy) bloodBarrierBroken(b, pool);
  return dmg - absorbed;
}

/** Единая точка лечения игрока: болото режет всё, кроме зелий. Возвращает реально восстановленные ОЗ. */
function healPlayer(b: BattleState, amount: number, isPotion = false): number {
  if (b.p.statuses.noHeal > 0) {
    push(b, `Холодное касание глушит жизнь: лечение не действует (ещё ${b.p.statuses.noHeal} ход.).`, "e");
    return 0;
  }
  if (b.p.statuses.wither > 0) {
    const dmg = Math.max(1, Math.round(amount * (1 - heroChance(b, b.p.chanceLayers.magicResist))));
    b.p.hp = Math.max(0, b.p.hp - absorbBarrier(b, dmg));
    push(b, `Увядание обращает лечение в ${dmg} магического урона.`, "e");
    return 0;
  }
  const mult = b.p.statuses.chill > 0 ? CHILL_HEAL_MULT : 1;
  const heal = biomeHealingAmount(b.biome, Math.round(amount * mult), isPotion);
  const actual = Math.min(b.p.maxHp - b.p.hp, heal);
  b.p.hp += actual;
  return actual;
}
function grantDodgeAction(b: BattleState) {
  const chance = Math.min(1, effectPower(b, "dodge_action") / 100);
  if (chance > 0 && Math.random() < chance) {
    b.p.statuses.shadowStep += 1;
    push(b, "Шаг в тень: в следующем раунде +1 ход.", "p");
  }
}

/** Класс оружия в главной руке: от него меткость, когда удар не задан явно. */
function mainHandClass(b: BattleState): GearClass {
  return b.p.hands[0]?.cls ?? "light";
}

/** Уклонение врага в долях: его собственное и от эффектов. Меткость героя сравнивается с ним. */
function heroEvasion(b: BattleState): number {
  if ((b.p.statuses.noEvade ?? 0) > 0 || (b.enemy.statuses.noEvade ?? 0) > 0) return 0;
  const effectEvade = effectsDepleted(b) ? 0 : eChance(b, "evade");
  return Math.min(0.95, effectEvade + enemyEvade(b));
}

/**
 * Меткость удара в долях: базовая по весу и вид атаки. Промахи от мрака и от статуса тьмы
 * не бросаются отдельно: они отнимают меткость в процентных пунктах.
 */
export function heroAccuracy(b: BattleState, cls: GearClass = mainHandClass(b), kind: AttackKind = "normal"): number {
  let pts = WEAPON_ACCURACY[cls] + ATTACK_KIND_META[kind].accuracy;
  const dark = (b.torchTurns ?? 0) > 0 ? 0 : biomeMissChance(b.biome);
  pts -= dark * 100;
  if (b.p.statuses.darkness > 0) pts -= 50;
  return Math.min(ACCURACY_MAX, Math.max(ACCURACY_MIN, pts)) / 100;
}

/** Сравнение меткости с уклонением: выше — преимущество (лучший из двух бросков), ниже — помеха (худший). */
export function heroHitState(accuracy: number, evasion: number): "advantage" | "disadvantage" | "normal" {
  if (accuracy > evasion) return "advantage";
  if (accuracy < evasion) return "disadvantage";
  return "normal";
}

/** Шанс попасть после преимущества, помехи или одного броска. */
export function heroHitChance(accuracy: number, evasion: number): number {
  const p = Math.min(1, Math.max(0, accuracy));
  const state = heroHitState(accuracy, evasion);
  if (state === "advantage") return 1 - (1 - p) * (1 - p);
  if (state === "disadvantage") return p * p;
  return p;
}

/** Бросок попадания: при преимуществе достаточно одного попадания из двух, при помехе нужны оба. */
function rollHeroHit(accuracy: number, evasion: number): boolean {
  const p = Math.min(1, Math.max(0, accuracy));
  const state = heroHitState(accuracy, evasion);
  if (state === "advantage") return Math.random() < p || Math.random() < p;
  if (state === "disadvantage") return Math.random() < p && Math.random() < p;
  return Math.random() < p;
}

/** Подпись крита для вторичных ударов (ответ, серия, обманка): крит сработал в броске, в логе он должен быть виден. */
function critTag(crit: boolean): string {
  return crit ? " Критический удар!" : "";
}

/** Сырой урон удара с множителями, которые hitEnemy ставит до брони. Без бросков и без расхода стаков. */
function strikeRawNow(b: BattleState, raw: number, kind: HitKind): number {
  let r = raw;
  if (kind === "magic") r = Math.round(r * magicMultNow(b));
  if (isDuelist(b) && comboStacks(b) > 0) {
    r = Math.round(r * (1 + DUELIST_COMBO_STEP * comboStacks(b)));
    if (hasPassive(b, "arch_duelist_10") && comboStacks(b) >= DUELIST_COMBO_MAX) r = Math.round(r * DUELIST_COMBO_BURST);
  }
  if ((b.enemy.statuses.beatRounds ?? 0) > 0) r = Math.round(r * (1 + (b.enemy.statuses.beatMult ?? 0)));
  if (kind === "phys" && b.p.statuses.oilType === "edge" && b.p.statuses.oilRounds > 0) {
    r = Math.round(r * (1 + (b.p.statuses.oilPower ?? 0) / 100));
  }
  if ((b.p.statuses.halfDmg ?? 0) > 0) r = Math.round(r / 2);
  return r;
}

/**
 * Урон одного удара выбранного вида для подсказки кнопки: диапазон по каждой руке, без крита,
 * после защиты врага. Рискованная бьёт по максимуму оружия, безопасная — по минимуму, обычная — по разбросу.
 * Бонус «Стойки» (Бастион) идёт в первый удар, как в бою.
 */
export function heroAttackDamage(b: BattleState, kind: AttackKind): { min: number; max: number; hands: number } {
  const strikes = (b.p.hands ?? []).length ? b.p.hands : [undefined];
  const lowKind: AttackKind = kind === "risky" ? "risky" : "safe";
  const highKind: AttackKind = kind === "safe" ? "safe" : "risky";
  /* Удар идёт магией (Архимаг 5 при готовом заряде) — тогда режет магическая защита, а не броня. */
  const hitKind = archBasicKind(b);
  let min = 0;
  let max = 0;
  const pierceNext = (b.p.statuses.nextPierce ?? 0) > 0;
  strikes.forEach((hand, i) => {
    const bonus = i === 0 ? (b.p.statuses.bulwarkStrike ?? 0) : 0;
    const lo = calcWeaponRoll(b, 1, 0, { hand, kind: lowKind, preview: true }).d;
    const hi = calcWeaponRoll(b, 1, 0, { hand, kind: highKind, preview: true }).d;
    /* Пробитие (Змеиный выпад) берёт только первый удар атаки, как в бою. */
    const pierce = i === 0 && pierceNext;
    min += damageAfterEnemyDefense(b, strikeRawNow(b, lo + bonus, hitKind), hitKind, { preview: true, pierce });
    max += damageAfterEnemyDefense(b, strikeRawNow(b, hi + bonus, hitKind), hitKind, { preview: true, pierce });
  });
  return { min, max, hands: strikes.length };
}

/** Число в разборе атаки: тип задаёт цвет, источник и шанс — подсказка при наведении. */
export type AttackDamagePart = {
  type: DamageNumberType;
  /** Урон за удар (для эффекта — тик за ход). */
  min: number;
  max: number;
  /** Эффект тикает по ходам (тик за ход); прямой урон — входит в «Урон за атаку». */
  effect: boolean;
  /** Шанс срабатывания при попадании, 0–1. Нет — срабатывает при каждом попадании. */
  chance?: number;
  /** Сколько ходов тикает эффект. */
  ticks?: number;
  /** Когда срабатывает, если не при попадании (например, сразу при применении). */
  trigger?: string;
  source: string;
};

/**
 * Доля наложений эффекта, которая держится на враге: иммунитет породы, сопротивление породы,
 * стойкость и сопротивление эффектам, защита босса. Та же цепочка, что в applyEnemyStatus.
 */
function enemyEffectLandFactor(b: BattleState, key: "bleed" | "poison" | "burn" | "chill"): number {
  if ((key === "poison" || key === "bleed") && raceImmuneTo(b.enemy.def.race, key)) return 0;
  const raceResist = raceEffectResist(b.enemy.def.race);
  const resist =
    combineChances([monsterTenacity(enemyStats(b).str), effectsDepleted(b) ? 0 : eChance(b, "resist")]) *
    ((b.enemy.statuses.shatterRounds ?? 0) > 0 ? 0.5 : 1);
  const boss = b.isBoss ? 1 - BOSS_EFFECT_RESIST : 1;
  return (1 - raceResist) * (1 - resist) * boss;
}

/**
 * Разбор обычной атаки по типам урона: прямой урон удара и масла магии, а также эффекты,
 * которые срабатывают при попадании (огонь и лёд масла, свойства клинка) с шансом.
 */
export function heroAttackBreakdown(
  b: BattleState,
  kind: AttackKind,
): { direct: AttackDamagePart[]; procs: AttackDamagePart[] } {
  const strikes = (b.p.hands ?? []).length ? b.p.hands : [undefined];
  const count = strikes.length;
  const multi = count > 1 ? ` За ${count} удара.` : "";
  const hitKind = archBasicKind(b);
  const range = heroAttackDamage(b, kind);
  const s = b.p.statuses;
  const direct: AttackDamagePart[] = [
    {
      type: hitKind === "magic" ? "magic" : "phys",
      min: range.min,
      max: range.max,
      effect: false,
      source:
        (hitKind === "magic"
          ? "Оружие, обращённое в магию (Архимаг 5): режет магическая защита врага."
          : "Оружие: разброс удара с учётом СИЛ и ЛОВ, режет броня врага.") + multi,
    },
  ];
  /* Масло магии: удар сверх оружия при каждом попадании (oilOnHit → elementalHit). */
  if (s.oilType === "magic" && s.oilRounds > 0 && b.enemy.hp > 0) {
    const per = damageAfterEnemyDefense(b, strikeRawNow(b, s.oilPower ?? 0, "magic"), "magic", { preview: true });
    if (per > 0) {
      direct.push({
        type: "magic",
        min: per * count,
        max: per * count,
        effect: false,
        source: `Масло магии на клинке: при каждом попадании.${multi}`,
      });
    }
  }

  const procs: AttackDamagePart[] = [];
  /* Масло огня и льда: тик за ход на 3 раунда, накладывается при каждом попадании. */
  if ((s.oilType === "fire" || s.oilType === "ice") && s.oilRounds > 0 && b.enemy.hp > 0) {
    const mult = enemyElementMult(b, s.oilType);
    const raw = oilTickDamage(s.oilType, s.oilPower ?? 0, enemyMagicResist(b));
    if (mult > 0 && raw > 0) {
      const tick = Math.max(1, Math.round(raw * mult));
      procs.push({
        type: s.oilType,
        min: tick,
        max: tick,
        effect: true,
        ticks: OIL_ROUNDS,
        source: `${OIL_NAMES[s.oilType]} на клинке: накладывается при каждом попадании.${multi}`,
      });
    }
  }
  /* Свойства клинка: шанс при попадании, тик — из свойства предмета (у босса — процент ОЗ). */
  const procDefs: [GearEffectId, "poison" | "bleed" | "burn" | "chill", DamageNumberType, string][] = [
    ["poison_damage", "poison", "poison", "Яд клинка"],
    ["bleed", "bleed", "bleed", "Кровотечение от клинка"],
    ["scorch", "burn", "fire", "Жар клинка"],
    ["frost_bite", "chill", "ice", "Укус мороза"],
  ];
  for (const [id, key, type, name] of procDefs) {
    const base = Math.min(0.95, effectPower(b, id) / 100);
    if (base <= 0) continue;
    const land = enemyEffectLandFactor(b, key);
    if (land <= 0) continue;
    const gear = Math.max(1, Math.round(b.p.effectValue?.[id] ?? 0));
    const raw = b.isBoss ? bossDotTick(key, b.enemy.maxHp) : gear;
    const tick = key === "chill" ? magicTickFrom(raw, enemyMagicResist(b)) : raw;
    procs.push({
      type,
      min: tick,
      max: tick,
      effect: true,
      chance: base * land,
      ticks: 3,
      source: `${name}: свойство клинка, срабатывает при попадании.${count > 1 ? ` Бросок на каждый удар (${count}).` : ""}`,
    });
  }
  return { direct, procs };
}

/** Превью удара для кнопки вида атаки: меткость, уклонение врага и шанс попасть. */
export function heroAttackPreview(b: BattleState, kind: AttackKind): { accuracy: number; evasion: number; chance: number; state: "advantage" | "disadvantage" | "normal" } {
  const accuracy = heroAccuracy(b, mainHandClass(b), kind);
  const evasion = heroEvasion(b);
  return { accuracy, evasion, chance: heroHitChance(accuracy, evasion), state: heroHitState(accuracy, evasion) };
}

/** Выносливость на старте боя: переносится с карты; полный запас возвращается при выходе из похода. */
export function carriedStamina(pl: Player, max: number): number {
  const v = pl.stamina ?? max;
  return Math.min(max, Math.max(0, Math.round(v)));
}

function calcWeaponRoll(
  b: BattleState,
  mult = 1,
  bonusFlat = 0,
  opts: {
    skill?: boolean; forceCrit?: boolean; multi?: boolean; hand?: HandStrike; kind?: AttackKind; preview?: boolean;
    /** Первый удар действия героя (Тяжёлый замах, Разгон). */ opening?: boolean;
    /** Удар контратаки (Выжидание). */ counter?: boolean;
    /** id приёма оружия, для бонусов узлов. */ tech?: string;
  } = {},
) {
  /* Превью (подсказка кнопки): без крита и без расхода «подготовки», бросков не делает. */
  if (mult === 1 && (b.p.statuses.prepared ?? 0) > 0) {
    bonusFlat += Math.round(playerArmorNow(b) * 0.25);
    if (!opts.preview) b.p.statuses.prepared = 0;
  }
  /* Великан, Крепкие раны (P3): обычная атака +% макс. ОЗ за каждый негативный эффект героя. */
  if (!opts.skill && !opts.counter && skOn(b, "giant_p3")) {
    bonusFlat += Math.round(b.p.maxHp * (skv(b, "giant_p3", "pct") / 100) * heroNegativeCount(b));
  }
  const hand = opts.hand ?? { lo: b.p.hit[0], hi: b.p.hit[1], agi: b.p.weaponAgi, cls: "light" as GearClass };
  /* Рискованная бьёт по максимуму оружия, безопасная — по минимуму, обычная — по разбросу. */
  const base = opts.kind === "risky" ? hand.hi : opts.kind === "safe" ? hand.lo : randInt(hand.lo, hand.hi);
  let d = base + Math.round(statDamage(b.p.stats.str, b.p.passives) * weakenedMult(1, b.p.statuses.weaken)) + (hand.agi ? b.p.stats.agi * weakMult(b) : 0) + bonusFlat;

  if (hasPassive(b, "heavy_hand")) d += 3;
  d += rarePower(b, "might", "damage");

  let damageMult = 1;
  const missing = missingHpRatio(b);
  const enemyMissing = enemyMissingRatio(b);
  damageMult += rageBonus(b);
  damageMult += ((b.p.stats.str * effectPower(b, "might")) / 100) * weakMult(b);
  damageMult += (effectPower(b, "missing_hp_damage") / 100) * Math.min(10, Math.floor(missing * 10));
  damageMult += (effectPower(b, "enemy_missing_damage") / 100) * Math.min(10, Math.floor(enemyMissing * 10));
  if (hasPassive(b, "arch_barbarian_5")) {
    damageMult += Math.floor(missing * 10) * 0.04;
    if (b.p.gearHands === 2) damageMult += 0.25;
  }
  if (hasPassive(b, "arch_barbarian_10") && enemyMissing >= 0.5) damageMult += 0.35;
  if (hasGearPassive(b, "barbarian_rage") && b.p.hp < b.p.maxHp * 0.5) damageMult += passivePower(b, "barbarian_rage", "damage") / 100;
  if (b.p.gearHands === 2) damageMult += effectPower(b, "two_hand_damage") / 100;
  /* Универсальный боец: Комбо (P1) — +% за каждый разный тип действия за ход сверх первого; Разнообразие (P4) — при трёх и более. */
  const comboKinds = comboKindsNow(b);
  if (comboKinds > 1 && skOn(b, "fighter_p1")) damageMult += ((comboKinds - 1) * skv(b, "fighter_p1", "pct")) / 100;
  if (comboKinds >= 3 && skOn(b, "fighter_p4")) damageMult += skv(b, "fighter_p4", "pct") / 100;
  /* Отравленная рана (Мастер ядов, P3): обычная атака по отравленному врагу. */
  if (!opts.skill && !opts.counter && skOn(b, "toxin_p3") && b.enemy.statuses.poison > 0) damageMult += skv(b, "toxin_p3", "pct") / 100;
  /* Навыки архетипа (дерево): Тяжесть, Живучесть, Тёмный отпечаток и первые удары хода и раунда. */
  if (opts.skill && skOn(b, "vitality_p1") && b.p.hp < b.p.maxHp * 0.5) damageMult += skv(b, "vitality_p1", "pct") / 100;
  if (opts.skill && skOn(b, "vitality_p6") && b.p.hp < b.p.maxHp * 0.3) damageMult += skv(b, "vitality_p6", "pct") / 100;
  /* Берсерк: Бешенство (P2) — приёмы сильнее при ОЗ ниже 50%; Озлобление (P1) — обычная атака +% за стак. */
  if (opts.skill && skOn(b, "berserk_p2") && b.p.hp < b.p.maxHp * 0.5) damageMult += skv(b, "berserk_p2", "pct") / 100;
  /* Великан: Шкура из ран (P1) — обычная атака, Закалка боли (P2) — приёмы: +% за каждый негатив героя, до трёх. */
  const giantNegs = Math.min(3, heroNegativeCount(b));
  if (!opts.skill && !opts.counter && skOn(b, "giant_p1")) damageMult += (giantNegs * skv(b, "giant_p1", "pct")) / 100;
  if (opts.skill && skOn(b, "giant_p2")) damageMult += (giantNegs * skv(b, "giant_p2", "pct")) / 100;
  if (!opts.skill && !opts.counter && skOn(b, "berserk_p1")) damageMult += (skc(b, "fury") * skv(b, "berserk_p1", "pct")) / 100;
  if (opts.skill && skOn(b, "brand_p1") && b.enemy.statuses.curse > 0) {
    const brandTwice = opts.tech === "curse_brand" && skOn(b, "brand_t1") ? 2 : 1;
    damageMult += (skv(b, "brand_p1", "pct") / 100) * brandTwice;
  }
  const armorBonus = effectPower(b, "armor_damage") / 100 + (hasPassive(b, "arch_bulwark_10") ? 0.5 : 0);
  if (armorBonus > 0) d += Math.round(b.p.armor * armorBonus);
  if (b.round <= 2) {
    damageMult += effectPower(b, "first_strike") / 100;
    if (hasPassive(b, "arch_assassin_5")) damageMult += 0.0;
  }
  const debuffs = enemyDebuffCount(b);
  damageMult += (effectPower(b, "debuff_damage") / 100) * Math.min(4, debuffs);
  if (opts.skill) damageMult *= skillDamageMult(b);

  /* Охотник: двуручное оружие — P2 на урон, N2 на приёмы; ловушка (P1) — бонус следующего удара героя. */
  if (twoHandedNow(b) && skOn(b, "hunter_p2")) damageMult += skv(b, "hunter_p2", "pct") / 100;
  if (twoHandedNow(b) && opts.skill && skOn(b, "hunter_n2")) damageMult += skv(b, "hunter_n2", "pct") / 100;
  if (!opts.preview && !opts.counter && skc(b, "trapNextPct") > 0) {
    damageMult += skc(b, "trapNextPct") / 100;
    sks(b, "trapNextPct", 0);
  }
  d *= damageMult;
  /* Слабость вампира режет обычные атаки; приёмы считаются отдельно и её не получают. */
  if (!opts.skill && (b.p.statuses.weakness ?? 0) > 0) d *= weaknessMult(b.p.statuses.weakness ?? 0);
  if (b.p.statuses.curse > 0) d = Math.round(d * (1 - (b.p.statuses.cursePower ?? 30) / 100));
  if (hasPassive(b, "relentless") && b.p.hp < b.p.maxHp * 0.35) d = Math.round(d * 1.5);
  if (hasLeg(b, "executioner") && b.enemy.hp <= b.enemy.maxHp * 0.5) d = Math.round(d * (1 + legPower(b, "executioner", "damage") / 100));

  const combatCrit: number[] = [];
  /* Острый глаз (P1) — шанс крита; Добивание (N2) — при ОЗ врага ниже 30%; Шквал критов (P3) — после крита. */
  if (skOn(b, "unseen_p1")) combatCrit.push(skv(b, "unseen_p1", "pct") / 100);
  if (skOn(b, "unseen_n2") && b.enemy.hp < b.enemy.maxHp * 0.3) combatCrit.push(skv(b, "unseen_n2", "pct") / 100);
  if (!opts.preview && skOn(b, "unseen_p3") && skc(b, "critChain") > 0) {
    combatCrit.push(skv(b, "unseen_p3", "pct") / 100);
    sks(b, "critChain", 0);
  }
  if (b.round <= 1 && hasPassive(b, "arch_assassin_5")) combatCrit.push(0.25);
  if (b.round <= 2 && hasGearPassive(b, "assassin_shadow")) combatCrit.push(passivePower(b, "assassin_shadow", "crit") / 100);
  if (b.p.statuses.quickblade > 0) combatCrit.push(0.25);
  if (isDuelist(b) && skOn(b, "duel_master_p2")) combatCrit.push(skv(b, "duel_master_p2", "pct") / 100);
  if (isDuelist(b) && opts.tech === "precise_lunge") combatCrit.push(0.2);
  if (!opts.preview && !opts.skill && !opts.counter && isDuelist(b)) {
    if (skOn(b, "hunter_p3") && Math.random() < skv(b, "hunter_p3", "chance") / 100) setTrap(b);
    if (twoHandedNow(b) && skOn(b, "hunter_p4")) sks(b, "huntArmor", skv(b, "hunter_p4", "armor"));
  }
  const critChance = combatChance(b.p.chanceLayers.crit, combatCrit);
  let critMult = b.p.critDamage;
  /* Меткий удар (Скрытый убийца, P2): урон крита +%. */
  if (skOn(b, "unseen_p2")) critMult += skv(b, "unseen_p2", "pct") / 100;
  if (isDuelist(b) && skOn(b, "duel_master_n2")) critMult += skv(b, "duel_master_n2", "pct") / 100;
  if (isDuelist(b) && opts.counter && skOn(b, "duel_master_n1")) critMult += skv(b, "duel_master_n1", "pct") / 100;
  if (b.round <= 1 && hasPassive(b, "arch_assassin_5")) critMult += 0.5;
  if (b.round <= 2 && hasGearPassive(b, "assassin_shadow")) critMult += passivePower(b, "assassin_shadow", "critMult") / 100;
  if (b.p.statuses.quickblade > 0) critMult += 0.5;
  let crit = false;
  const forceCrit = !!opts.forceCrit;
  if (!opts.preview && (forceCrit || (critChance > 0 && Math.random() < critChance))) {
    d *= critMult;
    crit = true;
    if (isDuelist(b) && skOn(b, "duel_master_p4")) {
      const gain = Math.min(b.p.staminaMax - b.p.stamina, skv(b, "duel_master_p4", "stam"));
      if (gain > 0) {
        b.p.stamina += gain;
        push(b, `Холодный расчёт: +${gain} выносливости.`, "p");
      }
    }
    /* Затаённая сила (Скрытый убийца, P6): первый крит после «Второго дыхания тьмы» сильнее. */
    if (skc(b, "breathFresh") > 0) {
      if (skOn(b, "unseen_p6")) d *= 1 + skv(b, "unseen_p6", "pct") / 100;
      sks(b, "breathFresh", 0);
    }
  }
  return { d: Math.max(1, Math.round(d * mult * biomeStrikeMult(b.biome))), crit };
}

export function applyVamp(b: BattleState, dealt: number, extraRatio = 0, source: "weapon" | "skill" | "consumable" | "scroll" | "any" = "any", kind: "phys" | "magic" = "phys") {
  let ratio = rarePower(b, "vamp", "ratio") / 100 + extraRatio;
  if (kind === "phys") ratio += effectPower(b, "vamp") / 100;
  else ratio += effectPower(b, "magic_vamp") / 100;
  /* Магический вампиризм (Мастер ядов, P4): магический урон возвращает ОЗ. */
  if (kind === "magic" && skOn(b, "toxin_p4")) ratio += skv(b, "toxin_p4", "pct") / 100;
  const elixirVamp = kind === "phys" ? b.p.statuses.buffs?.vamp : b.p.statuses.buffs?.magic_vamp;
  if (elixirVamp && (kind === "magic" || source === "weapon" || source === "skill")) ratio += elixirVamp.value;
  if (source === "weapon" || source === "skill" || source === "any") ratio += effectPower(b, "vamp_str") / 100;
  if (source === "weapon" || source === "skill") {
    if (b.p.statuses.bloodRage > 0) ratio += 0.15;
    if (hasPassive(b, "arch_barbarian_5")) ratio += 0.08;
    if (hasGearPassive(b, "barbarian_rage")) ratio += passivePower(b, "barbarian_rage", "vamp") / 100;
  }
  if (source === "skill") {
    ratio += effectPower(b, "skill_vamp") / 100;
    if (hasPassive(b, "arch_warlock_5")) ratio += 0.10;
  }
  if (source === "consumable") {
    ratio += effectPower(b, "consumable_vamp") / 100;
  }
  if (source === "scroll") {
    ratio += effectPower(b, "scroll_vamp") / 100;
  }
  if (dealt > 0 && b.p.statuses.vampHits > 0 && (source === "weapon" || source === "skill")) {
    ratio += 0.25;
    b.p.statuses.vampHits--;
  }
  if (ratio <= 0 || dealt <= 0) return;
  const heal = healPlayer(b, Math.max(1, Math.round(dealt * ratio)));
  if (heal > 0) push(b, `Похищение жизни: +${heal} здоровья.`, "p");
}

/** Броня врага сейчас: воскресшая нежить теряет половину; в стойке (как у героя) — ×1.25 до его следующего хода. */
export function enemyArmorNow(e: {
  armor: number;
  def?: { id: string };
  revived?: boolean;
  guard?: boolean;
  warlordArmor?: number;
  blockArmor?: number;
  ironMode?: "combat" | "defense";
  colossusArmor?: number;
  statuses?: { heat?: number; breakFlat?: number; breakPct?: number; breakRounds?: number; shatterRounds?: number; burn?: number; breakExtra?: number };
}): number {
  /* Особенности вида действуют, пока вид совпадает: иначе они остались бы от исходного монстра. */
  const colossus = e.def?.id === "golem_colossus" ? e.colossusArmor ?? 0 : 0;
  /* Ведьма-паучиха: +5 брони. */
  const spiderArmor = e.def?.id === "witch_spider" ? 5 : 0;
  const iron = e.def?.id === "iron_guardian" ? e.ironMode : undefined;
  let base = (e.revived ? Math.round(e.armor * (1 - REVIVE_DEBUFF)) : e.armor) + (e.warlordArmor ?? 0) + (e.blockArmor ?? 0) + colossus + spiderArmor;
  const brk = e.statuses;
  /* Железный голем: боевой режим −25% брони, защитный +25%. Накал шлака: броня вдвое ниже. */
  if (iron === "combat") base = Math.round(base * 0.75);
  if (iron === "defense") base = Math.round(base * 1.25);
  if ((brk?.heat ?? 0) > 0) base = Math.round(base * 0.5);
  if (brk && (brk.breakRounds ?? 0) > 0) {
    base = Math.round(Math.max(0, base - (brk.breakFlat ?? 0)) * (1 - (brk.breakPct ?? 0)));
  }
  /* Фантом (Встречный клинок): раскол снимает ещё броню до конца раунда. */
  if (brk) {
    base = Math.max(0, base - (brk.breakExtra ?? 0));
  }
  /* Разрушение: укрепление брони врага ×0,5. */
  return e.guard ? Math.round(base * GUARD_ARMOR_MULT) : base;
}

/** Вид прямого удара: физический, магический или чистый (сквозь все защиты). */
export type HitKind = "phys" | "magic" | "pure";

/**
 * Урон, который доходит до врага после его брони, защит и эффектов.
 * Бой и сводка («По противнику», урон приёма) считают одной функцией.
 */
/**
 * Урон после защиты врага. Подсказка (preview) не меняет состояние героя: Змеиный выпад не тратится.
 * pierce — пробитие для подсказки (первый удар атаки); без него берётся состояние героя.
 */
export function damageAfterEnemyDefense(
  b: BattleState,
  raw: number,
  kind: HitKind,
  opts: { preview?: boolean; pierce?: boolean } = {},
): number {
  let d = raw;
  if (hasLeg(b, "executioner") && kind !== "phys" && b.enemy.hp <= b.enemy.maxHp * 0.5) {
    d = Math.round(d * (1 + legPower(b, "executioner", "damage") / 100));
  }
  /* Чистый урон: ни брони, ни сопротивлений, ни укрепления, ни уменьшения урона. */
  if (kind === "pure") return Math.max(1, d);
  if (kind === "phys") {
    const pierce = rarePower(b, "pierce", "armor");
    /* Сквозь броню: приёмы Тень, Обратный хват, Змеиный выпад (следующий), Фехтование. */
    const pierceNext = opts.pierce ?? (b.p.statuses.nextPierce ?? 0) > 0;
    const ignoreNow = (b.p.statuses.ignoreArmorNow ?? 0) > 0 || (b.p.statuses.fencingTurns ?? 0) > 0 ||
      (b.p.statuses.gripTurn ?? 0) > 0 || pierceNext;
    const effArmor = Math.round(Math.max(0, enemyArmorNow(b.enemy) - pierce) * (1 - (ignoreNow ? 1 : (b.armorIgnore ?? 0))));
    if (!opts.preview && (b.p.statuses.nextPierce ?? 0) > 0) b.p.statuses.nextPierce = 0;
    d -= effArmor;
    /* Каменная шкура и укрепление рода — врождённые свойства породы,
       а не эффекты: истощение их не снимает. */
    if (b.enemy.passive?.id === "stone_hide") d = Math.round(d * 0.75);
    /* Слизь: сопротивление физическому урону 2% + 1% за уровень. */
    if (b.enemy.def.id === "slime") d = Math.round(d * (1 - (0.02 + 0.01 * b.enemy.level)));
    const fortify = enemyFortifyBase(b) * ((b.enemy.statuses.shatterRounds ?? 0) > 0 ? 0.5 : 1);
    if (fortify > 0) d = Math.round(d * (1 - fortify));
    if (!effectsDepleted(b)) d = Math.round(d * (1 - eChance(b, "fortify") * ((b.enemy.statuses.shatterRounds ?? 0) > 0 ? 0.5 : 1)));
  } else {
    d = Math.round(d * (1 - enemyMagicResist(b, true)));
  }
  if (!effectsDepleted(b)) d -= eEffect(b, "damage_resist");
  d = Math.max(1, d);
  return d;
}

/** Нежить падает до 0 ОЗ — поднимается полностью. Один раз за бой. */
function tryRevive(b: BattleState): boolean {
  const e = b.enemy;
  if (e.hp > 0 || !raceRevives(e.def.race) || e.reviveUsed) return false;
  e.reviveUsed = true;
  /* Полководец поднимается без дебаффа перерождения. */
  const noDebuff = e.def.id === "bone_warlord";
  e.revived = !noDebuff;
  e.hp = e.maxHp;
  push(b, `${e.def.name} поднимается из праха: полное здоровье${noDebuff ? "" : ", урон и броня −50%"}.`, "e");
  reviveSignature(b);
  return true;
}

/** Особенности перерождения: у каждого вида нежити свой эффект. */
function reviveSignature(b: BattleState) {
  const e = b.enemy;
  switch (e.def.id) {
    case "husk":
      if (b.p.hp > 0 && !immuneNote(b, "poison")) {
        applyPlayerDot(b, "poison", 3, 2 + e.level);
        push(b, `Гнилой ходок выплёскивает гниль: яд на 3 хода, ${2 + e.level} за тик.`, "e");
      }
      break;
    case "boss_warden":
      enemyCurseHero(b, "Кадило перерождения: проклятие на 3 хода.");
      break;
    case "lich_tender":
      e.specialCooldown = 0;
      if (b.queue[b.idx] === "p") e.endHeroTurn = true;
      push(b, "Перерождение сбрасывает все перезарядки приёмов. Ход героя окончен.", "e");
      break;
    case "bone_warlord":
      e.warlordArmor = 20 + 2 * e.level;
      e.warlordArmorTurns = 3;
      push(b, `Полководец получает броню +${e.warlordArmor} на 3 хода.`, "e");
      break;
  }
}

/** Проклятие на героя от врага (перерождение, снятый барьер). Стойкость к проклятию защищает. */
function enemyCurseHero(b: BattleState, text: string) {
  if (b.p.hp <= 0 || immuneNote(b, "curse")) return;
  setPlayerTick(b, "curse", 3, dotSkillTick("curse", b.enemy.level));
  b.p.statuses.cursePower = Math.max(b.p.statuses.cursePower ?? 0, 30);
  push(b, text, "e");
}

/** Засада: мимик-сундук и старший мимик ходят первыми; очередь начинается с врага. */
function startQueue(id: string, q: ("p" | "e")[]): ("p" | "e")[] {
  if (id !== "mimic_chest" && id !== "mimic_elder") return q;
  const k = q.indexOf("e");
  if (k > 0) {
    q.splice(k, 1);
    q.unshift("e");
  }
  return q;
}

/** Особенности вида, которые задаются при старте боя. */
function enemyStartState(
  id: string,
  level: number,
): { dormant?: boolean; ambushFirst?: boolean; colossusArmor?: number; ironMode?: "combat" | "defense" } {
  return {
    ...(id === "mimic_larva" ? { dormant: true } : {}),
    ...(id === "mimic_chest" || id === "mimic_elder" ? { ambushFirst: true } : {}),
    ...(id === "golem_colossus" ? { colossusArmor: 10 * level } : {}),
    ...(id === "iron_guardian" ? { ironMode: "combat" as const } : {}),
  };
}

/** Маг. барьер стартует у Архиерея и Владыки Урны. */
function enemyBarrierStart(id: string, level: number): { barrier?: number; barrierMax?: number } {
  if (id === "boss_prelate" || id === "boss_lich") return { barrier: 50, barrierMax: 50 };
  if (id === "lich_tender") return { barrier: 10 * level, barrierMax: 10 * level };
  if (id === "dark_priest") return { barrier: 5 * level, barrierMax: 5 * level };
  return {};
}

/** Маг. барьер врага поглощает удар героя первым. Снятый барьер Архиерея накладывает проклятие. */
function absorbEnemyBarrier(b: BattleState, dmg: number): number {
  const e = b.enemy;
  if (!e.barrier || e.barrier <= 0 || dmg <= 0) return dmg;
  const used = Math.min(e.barrier, dmg);
  e.barrier -= used;
  push(b, `Маг. барьер ${e.def.name} поглощает ${used} урона${e.barrier <= 0 ? ", барьер снят" : ""}.`, "p");
  if (e.barrier <= 0 && e.def.id === "boss_prelate") enemyCurseHero(b, "Снятый барьер Архиерея: проклятие на 3 хода.");
  /* Барьер Сфинкса снят: проклятие его загадки уходит вместе с ним. */
  if (e.barrier <= 0 && e.def.id === "sphinx" && b.p.statuses.riddleCurse) {
    b.p.statuses.riddleCurse = 0;
    b.p.statuses.curse = 0;
    b.p.statuses.cursePower = 0;
    push(b, "Барьер Сфинкса снят: проклятие загадки уходит.", "p");
  }
  return dmg - used;
}

/** Владыка Урны восстанавливает барьер в начале каждого своего хода. */
function refreshLichBarrier(b: BattleState) {
  if (b.enemy.def.id !== "boss_lich" || b.enemy.hp <= 0) return;
  b.enemy.barrier = b.enemy.barrierMax ?? 50;
  push(b, `${b.enemy.def.name} восстанавливает маг. барьер до ${b.enemy.barrier}.`, "e");
}

/** Слизь регенерирует в начале своего хода: 1% + 1% за уровень от макс. ОЗ. Своя регенерация обходит запрет лечения конструктов. */
/** Тролль-пещерник в начале своего хода регенерирует 5% макс. ОЗ; огонь и кислота останавливают её на 2 хода. */
function trollRegen(b: BattleState) {
  const e = b.enemy;
  if (e.def.id !== "troll" || e.hp <= 0 || e.hp >= e.maxHp || b.over) return;
  if ((e.statuses.regenBlock ?? 0) > 0) {
    push(b, `${e.def.name} не регенерирует: рана от огня или кислоты ещё открыта.`, "e");
    return;
  }
  const heal = healEnemy(b, Math.max(1, Math.round(e.maxHp * 0.05)));
  if (heal > 0) push(b, `${e.def.name} регенерирует ${heal} ОЗ.`, "e");
}

/** Призрачный огонёк: шанс мерцания (неосязаемости) в начале своего хода. */
const GHOST_SHIMMER_CHANCE = 0.25;
/** Плачущая тень «Плач»: каждый полученный ею урон снимает у героя столько выносливости. */
const WRAITH_CRY_STAMINA = 10;

/** Плач тени: снимает у героя выносливость (не ниже 0). Срабатывает и на полученный тенью урон, и на её попадание. */
function wraithCry(b: BattleState) {
  if (b.p.stamina <= 0) return;
  const cut = Math.min(WRAITH_CRY_STAMINA, b.p.stamina);
  b.p.stamina -= cut;
  push(b, `${b.enemy.def.name} плачет: −${cut} выносливости.`, "e");
}

/* Огненное дыхание: выдох приходит в начале следующего хода дракона — 20 × уровень и горение 5 × уровень на 3 раунда. */
function dragonBreath(b: BattleState) {
  const e = b.enemy;
  if ((e.statuses.breathWindup ?? 0) <= 0 || e.hp <= 0 || b.over) return;
  e.statuses.breathWindup = 0;
  push(b, `${e.def.name} выдыхает пламя!`, "e");
  const landed = incoming(b, Math.round(20 * e.level * enemyChill(b)), "magic", `${e.def.name} выдыхает пламя`, false);
  if (landed && b.p.hp > 0 && !immuneNote(b, "burn")) {
    setPlayerTick(b, "burn", statusRounds(b, 3), 5 * e.level);
    push(b, `Горение на ${statusRounds(b, 3)} раунда: ${5 * e.level} за тик.`, "e");
  }
}

/* Призрачный огонёк «Мерцание»: в начале своего хода с шансом 25% становится неосязаемым до конца хода героя. */
function ghostShimmer(b: BattleState) {
  const e = b.enemy;
  if (e.def.id !== "ghost_light" || e.hp <= 0 || b.over) return;
  if (Math.random() < GHOST_SHIMMER_CHANCE) {
    e.statuses.intangible = 1;
    push(b, `${e.def.name} мерцает и становится неосязаемым до конца твоего хода.`, "e");
  }
}

/* Вампир-лорд «Кровяной барьер»: каждый удар, нанёсший герою урон, даёт ему барьер 10% макс. ОЗ; накопление до 30%. */
function lordBloodBarrier(b: BattleState) {
  const e = b.enemy;
  const cap = Math.round(e.maxHp * 0.3);
  const gain = Math.round(e.maxHp * 0.1);
  const before = e.barrier ?? 0;
  e.barrierMax = cap;
  e.barrier = Math.min(cap, before + gain);
  if (e.barrier > before) push(b, `${e.def.name} питается кровью: барьер +${e.barrier - before} (${e.barrier}/${cap}).`, "e");
}

/* Неосязаемый огонёк: удар героя проходит сквозь него, и на героя обрушивается его атака. */
function ghostPassThrough(b: BattleState) {
  const e = b.enemy;
  push(b, `Твой удар проходит сквозь ${e.def.name}: он неосязаем, и его атака бьёт тебя.`, "e");
  const base = enemyMoveRaw(b, "attack", randInt(e.atk[0], e.atk[1]), null).value;
  incoming(b, Math.round(base * enemyChill(b)), "phys", `${e.def.name} бьёт сквозь твой удар`);
}

/* Ведьма-паучиха в начале своего хода вытягивает 2% макс. ОЗ героя и лечится на столько же. */
function spiderDrain(b: BattleState) {
  const e = b.enemy;
  if (e.def.id !== "witch_spider" || e.hp <= 0 || b.over || b.p.hp <= 0) return;
  const amt = Math.max(1, Math.round(b.p.maxHp * 0.02));
  push(b, `${e.def.name} вытягивает ${amt} ОЗ у героя.`, "e");
  incoming(b, amt, "pure", `${e.def.name} вытягивает жизнь`);
  if (b.over) return;
  const heal = healEnemy(b, amt);
  if (heal > 0) push(b, `${e.def.name} лечится на ${heal} ОЗ.`, "e");
}

/* Демон-пожиратель: атака из стойки защиты — 10% макс. ОЗ героя чистым уроном и лечение 5% своего макс. ОЗ. */
function devourerStanceStrike(b: BattleState) {
  const e = b.enemy;
  const dmg = Math.max(1, Math.round(b.p.maxHp * 0.1));
  push(b, `${e.def.name} бьёт из стойки защиты: ${dmg} чистого урона.`, "e");
  incoming(b, dmg, "pure", `${e.def.name} бьёт из стойки`);
  if (b.over) return;
  const heal = healEnemy(b, Math.max(1, Math.round(e.maxHp * 0.05)));
  if (heal > 0) push(b, `${e.def.name} восстанавливает ${heal} ОЗ.`, "e");
}

/* Пожиратель Сводов: каждые 20% ОЗ, которые он потерял, — заканчивает ход героя, бьёт по земле и оглушает героя на ход. */
function bossQuakeCheck(b: BattleState) {
  const e = b.enemy;
  const lostShare = (e.maxHp - e.hp) / e.maxHp;
  const due = Math.min(4, Math.floor(lostShare / 0.2 + 1e-9));
  if (due <= (e.quakesDone ?? 0)) return;
  e.quakesDone = due;
  push(b, `${e.def.name} теряет ${due * 20}% ОЗ и бьёт по земле!`, "e");
  if (b.queue[b.idx] === "p") e.endHeroTurn = true;
  if (b.p.hp > 0) {
    const base = enemyMoveRaw(b, "attack", randInt(e.atk[0], e.atk[1]), null).value;
    incoming(b, Math.round(base * enemyChill(b)), "phys", `${e.def.name} бьёт по земле`);
  }
  if (b.p.hp > 0 && !b.over && !immuneNote(b, "stun")) {
    b.p.statuses.stunAp = Math.max(b.p.statuses.stunAp, 1);
    push(b, "Удар по земле оглушает тебя: −1 ход.", "e");
  }
}

function slimeRegen(b: BattleState) {
  const e = b.enemy;
  if (e.def.id !== "slime" || e.hp <= 0 || e.hp >= e.maxHp || b.over) return;
  const heal = healEnemy(b, Math.max(1, Math.round(e.maxHp * (0.01 + 0.01 * e.level))));
  if (heal > 0) push(b, `${e.def.name} регенерирует ${heal} ОЗ.`, "e");
}

/** Железный голем в начале своего хода выбирает режим: защитный ниже половины ОЗ, иначе боевой. */
function ironModeCheck(b: BattleState) {
  const e = b.enemy;
  if (e.def.id !== "iron_guardian" || e.hp <= 0 || b.over) return;
  const mode = e.hp < e.maxHp * 0.5 ? "defense" : "combat";
  if (mode === e.ironMode) return;
  e.ironMode = mode;
  push(b, mode === "defense"
    ? `${e.def.name} переходит в защитный режим: броня +25%, урон −25%, шипы ${5 * e.level}.`
    : `${e.def.name} переходит в боевой режим: урон +25%, броня −25%.`, "e");
}

/** Гнилой ходок в начале своего хода теряет 2 × уровень ОЗ и столько же магического урона наносит герою. */
function huskBlood(b: BattleState) {
  const e = b.enemy;
  if (e.def.id !== "husk" || e.hp <= 0 || b.over) return;
  const cost = 2 * e.level;
  e.hp -= cost;
  push(b, `${e.def.name} теряет ${cost} здоровья и выплёскивает гниль.`, "e");
  incoming(b, cost, "magic", `${e.def.name} выплёскивает гниль`);
  if (e.hp <= 0 && !b.over && !tryRevive(b)) defeatEnemy(b);
}

/** Броня полководца тает на ходах героя. */
function tickWarlordArmor(b: BattleState) {
  const e = b.enemy;
  if (!e.warlordArmorTurns || e.warlordArmorTurns <= 0) return;
  e.warlordArmorTurns -= 1;
  if (e.warlordArmorTurns <= 0) {
    e.warlordArmor = 0;
    push(b, `Броня ${e.def.name} спадает.`, "e");
  }
}

/** Множитель магического урона героя от свойства «Магическое усиление» (проценты предметов). */
export function magicPowerMult(effectPower: Partial<Record<GearEffectId, number>>): number {
  return 1 + (effectPower.magic_power ?? 0) / 100;
}
/**
 * Магический множитель героя: все магические добавки складываются в один:
 * магическое усиление предметов, Единение стихий (+15%), Запретный канон (+12%).
 */
function magicMultNow(b: BattleState): number {
  return magicPowerMult(b.p.effectPower) + (hasPassive(b, "arch_archmage_5") ? 0.15 : 0) +
    (hasGearPassive(b, "archmage_library") ? passivePower(b, "archmage_library", "magic") / 100 : 0) + quillBonusNow(b);
}

export function hitEnemy(
  b: BattleState,
  raw: number,
  kind: HitKind,
  note = "",
  strike = kind === "phys",
  element?: DamageElement,
  accuracy?: number,
): number {
  /* Любая попытка удара героя отмечает раунд: без ударов комбо Дуэлянта сгорает в конце раунда. */
  b.p.statuses.comboRound = b.round;
  /* Голем-колосс: каждая атака героя снимает 5 из его бонусной брони. */
  if (strike && kind === "phys" && b.enemy.def.id === "golem_colossus" && (b.enemy.colossusArmor ?? 0) > 0) {
    b.enemy.colossusArmor = Math.max(0, (b.enemy.colossusArmor ?? 0) - 5);
    push(b, `Удар сбивает броню колосса: −5 (осталось ${b.enemy.colossusArmor}).`, "p");
  }
  /* Магическое усиление: любой магический удар героя, включая свитки и расходники. */
  if (kind === "magic") raw = Math.round(raw * magicMultNow(b));
  /* Комбо Дуэлянта: +5% за стак; при полном комбо и рубеже 10 удар ×1,5, стаки тратятся. */
  if (isDuelist(b) && comboStacks(b) > 0) {
    raw = Math.round(raw * (1 + DUELIST_COMBO_STEP * comboStacks(b)));
    if (hasPassive(b, "arch_duelist_10") && comboStacks(b) >= DUELIST_COMBO_MAX) {
      raw = Math.round(raw * DUELIST_COMBO_BURST);
      b.p.statuses.comboStacks = 0;
      push(b, "Расколотый строй: удар ×1,5, стаки комбо потрачены.", "p");
    }
  }
  /* Побои: враг получает больше урона от героя, пока эффект действует. */
  if ((b.enemy.statuses.beatRounds ?? 0) > 0) raw = Math.round(raw * (1 + (b.enemy.statuses.beatMult ?? 0)));
  /* Слабое место (Тихий шаг): враг получает больше урона от ударов героя. */
  if ((b.enemy.statuses.vulnRounds ?? 0) > 0) raw = Math.round(raw * (1 + (b.enemy.statuses.vulnPct ?? 0) / 100));
  /* Острота на клинке: урон атак героя растёт, пока смазка держится. */
  if (kind === "phys" && b.p.statuses.oilType === "edge" && b.p.statuses.oilRounds > 0) {
    raw = Math.round(raw * (1 + (b.p.statuses.oilPower ?? 0) / 100));
  }
  /* Крысиный рой: ниже половины ОЗ рой разлетается — физический удар героя режется вдвое. */
  if (kind === "phys" && b.enemy.def.id === "rat_swarm" && b.enemy.hp < b.enemy.maxHp * 0.5) {
    raw = Math.round(raw / 2);
    push(b, `Рой разлетается: удар режется вдвое.${note}`, "p");
  }
  /* Ведьма-паучиха: весь урон по ней вдвое меньше. */
  if (b.enemy.def.id === "witch_spider") raw = Math.round(raw * 0.5);
  /* Обратный хват: в этом ходу весь урон героя ÷2. */
  if ((b.p.statuses.halfDmg ?? 0) > 0) raw = Math.round(raw / 2);
  /* Рёв дракона: физические удары героя режутся вдвое. */
  if (kind === "phys" && (b.p.statuses.roarRounds ?? 0) > 0) raw = Math.round(raw / 2);
  /* Ловкий «без рода»: часть физических ударов он уводит и сам контратакует без урона для себя.
     Контратака героя сюда не попадает — иначе цепочка ударов не кончится. */
  if (
    strike && kind === "phys" && b.enemy.hp > 0 && b.enemy.def.race === "none" && b.enemy.mtype === "agile" &&
    !note.includes("[Контратака]") && Math.random() < NONE_AGILE_COUNTER_CHANCE
  ) {
    flash(b, "e", "miss", 0);
    push(b, `${b.enemy.def.name} уходит от удара и сам контратакует!${note}`, "e");
    const base = enemyEffectDamage(b, randInt(b.enemy.atk[0], b.enemy.atk[1]));
    incoming(b, Math.round(base * enemyChill(b)), "phys", `${b.enemy.def.name} контратакует`);
    return 0;
  }
  /* Физический удар героя промахивается по меткости: мрак и тьма уже снижают её (см. heroAccuracy). */
  const accurateStrike = strike && kind === "phys";
  const darkMiss = accurateStrike || (b.torchTurns ?? 0) > 0 ? 0 : biomeMissChance(b.biome);
  if (strike && darkMiss > 0 && !b.skillNoMiss && Math.random() < darkMiss) {
    flash(b, "e", "miss", 0);
    push(b, `Мрак скрывает цель: удар проходит мимо.${note}`, "sys");
    if (b.enemy.def.id === "goblin_scout") b.enemy.critNext = true;
    harpyCounter(b);
    return 0;
  }
  /* «Мрак» вампира: до конца раунда половина ударов героя уходит в пустоту. */
  if (!accurateStrike && strike && b.p.statuses.darkness > 0 && Math.random() < 0.5) {
    flash(b, "e", "miss", 0);
    push(b, `Мрак вампира съедает удар: промах.${note}`, "e");
    return 0;
  }
  /* Горгулья в окаменении: физический урон не проходит до её следующего хода. */
  if (kind === "phys" && (b.enemy.statuses.petrified ?? 0) > 0) {
    flash(b, "e", "guard", 0);
    push(b, `${b.enemy.def.name} в окаменении: физический удар не проходит.${note}`, "e");
    return 0;
  }
  /* Костяной воин: поднятый щит принимает первую физическую атаку раунда. */
  if (b.enemy.shield && kind === "phys") {
    b.enemy.shield = false;
    flash(b, "e", "miss", 0);
    push(b, `Костяной щит принимает удар.${note}`, "e");
    return 0;
  }
  /* Пророк предвидит повтор прошлого приёма и уходит от него. */
  if (b.enemy.def.id === "seer" && b.repeatSkill && Math.random() < SEER_REPEAT_DODGE) {
    flash(b, "e", "miss", 0);
    push(b, `${b.enemy.def.name} предвидел повтор приёма и уходит от удара.${note}`, "e");
    return 0;
  }
  /* Базовое уклонение — параметр породы и телосложения, оно остаётся;
     уклонение от эффектов при истощении гаснет. */
  if (accurateStrike) {
    if (!b.skillNoMiss) {
      const acc = accuracy ?? heroAccuracy(b, mainHandClass(b), "normal");
      if (!b.p.statuses.buffs?.sure_hit && !rollHeroHit(acc, heroEvasion(b))) {
        flash(b, "e", "miss", 0);
        push(b, `Удар мимо: ${b.enemy.def.name} уклоняется.${note}`, "e");
        if (b.enemy.def.id === "goblin_scout") b.enemy.critNext = true;
        harpyCounter(b);
        return 0;
      }
    }
  } else {
    const effectEvade = effectsDepleted(b) ? 0 : eChance(b, "evade");
    const evade = kind === "phys" && !b.skillNoMiss ? effectEvade + enemyEvade(b) : 0;
    if (evade > 0 && Math.random() < evade) {
      flash(b, "e", "miss", 0);
      push(b, `${b.enemy.def.name} уклоняется от удара.${note}`, "e");
      harpyCounter(b);
      return 0;
    }
  }
  if (b.enemy.def.id === "skeleton_guard") {
    b.enemy.heroHits = (b.enemy.heroHits ?? 0) + 1;
    if (b.enemy.heroHits % 3 === 0) {
      b.enemy.blockArmor = (b.enemy.blockArmor ?? 0) + 2 * b.enemy.level;
      push(b, `${b.enemy.def.name} полностью блокирует третий удар и поднимает броню на ${2 * b.enemy.level}.`, "p");
      return 0;
    }
  }
  const mitigated = damageAfterEnemyDefense(b, raw, kind);
  const d = absorbEnemyBarrier(b, mitigated);
  b.enemy.hp -= d;
  flash(b, "e", "hit", d, element ?? kind);
  push(b, `${b.enemy.def.name} получает ${d} урона.${note}`, "p", element);
  /* Пожиратель Сводов: каждые 20% ОЗ, которые он теряет, — удар по земле и оглушение героя. */
  if (d > 0 && b.enemy.def.id === "boss_devourer" && b.enemy.hp > 0) bossQuakeCheck(b);
  /* Плачущая тень: каждый полученный урон снимает у героя выносливость. */
  if (d > 0 && b.enemy.def.id === "wraith") wraithCry(b);
  /* Тёмный жрец: 20% урона, полученного им, возвращается герою. */
  if (mitigated > 0 && b.enemy.def.id === "dark_priest" && b.p.hp > 0) {
    incoming(b, Math.round(mitigated * 0.2), "magic", `${b.enemy.def.name} возвращает часть урона`);
  }
  /* Тролль: огонь и кислота останавливают регенерацию на 2 хода. */
  if (d > 0 && b.enemy.def.id === "troll" && b.enemy.hp > 0 && (element === "fire" || element === "acid")) {
    b.enemy.statuses.regenBlock = 2;
    push(b, `${b.enemy.def.name}: рана от огня или кислоты — регенерация остановлена на 2 хода.`, "p");
  }
  /* Матка глубины: каждый физический удар героя отравляет и самого героя. */
  if (strike && kind === "phys" && d > 0 && b.enemy.def.id === "boss_queen" && b.p.hp > 0 && !hasLeg(b, "titan_heart") && Math.random() > playerResistChance(b)) {
    const stacks = applyPlayerDot(b, "poison", 3, dotSkillTick("poison", b.enemy.level));
    if (stacks > 0) push(b, `Яд Матки достаёт тебя через твой же удар: отравление на 3 раунда, наложений ${stacks}.`, "e");
  }
  /* Мимик-малыш просыпается от первого урона и контратакует; ход героя на этом заканчивается. */
  if (b.enemy.dormant && b.enemy.def.id === "mimic_larva" && d > 0) {
    b.enemy.dormant = false;
    push(b, `${b.enemy.def.name} раскрывается и контратакует!`, "e");
    if (b.queue[b.idx] === "p" && b.enemy.hp > 0) b.enemy.endHeroTurn = true;
  }
  /* Урон героя за его ход (для Эхо) и оглушение Обратного хвата (шанс 25%). */
  if (b.queue[b.idx] === "p") b.p.statuses.turnDealt = (b.p.statuses.turnDealt ?? 0) + d;
  if ((b.p.statuses.gripTurn ?? 0) > 0 && strike && kind === "phys" && d > 0 && b.enemy.hp > 0 && !bossResists(b) && Math.random() < 0.25) {
    b.enemy.statuses.stunAp = Math.min(4, b.enemy.statuses.stunAp + 1);
    push(b, `Обратный хват: ${b.enemy.def.name} оглушён!`, "p");
  }
  /* Шипы врага ранят только того, кто бьёт вплотную: обычная атака, второй
     удар, контратака и физические приёмы. Магический урон их не будит. */
  const thorns = !effectsDepleted(b) && kind === "phys" ? eEffect(b, "thorns") : 0;
  if (thorns > 0 && b.p.hp > 0) {
    const thornsRest = absorbBarrier(b, thorns);
    b.p.hp -= thornsRest;
    push(b, `Шипы противника ранят тебя: −${thornsRest} ОЗ.`, "e");
  }
  /* Железный голем в защитном режиме: каждый физический удар получает ответ шипами 5 × уровень. */
  if (b.enemy.def.id === "iron_guardian" && b.enemy.ironMode === "defense" && kind === "phys" && d > 0 && b.p.hp > 0) {
    const spikes = absorbBarrier(b, 5 * b.enemy.level);
    if (spikes > 0) {
      b.p.hp -= spikes;
      push(b, `Шипы голема ранят тебя: −${spikes} ОЗ.`, "e");
    }
  }
  /* Шлаковая шкура: 10% физического урона по стражу возвращается герою. */
  if (b.enemy.def.id === "golem" && kind === "phys" && d > 0 && b.p.hp > 0) {
    const back = Math.round(d * GOLEM_REFLECT_SHARE);
    const backRest = absorbBarrier(b, back);
    if (backRest > 0) {
      b.p.hp -= backRest;
      push(b, `Шлаковая шкура возвращает тебе ${backRest} урона.`, "e");
    }
  }
  /* Дракон копит ярость: после трёх твоих попаданий бьёт вдвое и залечивает раны. */
  if (b.enemy.def.race === "dragon" && b.enemy.hp > 0 && !effectsDepleted(b)) {
    b.enemy.hitsTaken += 1;
    /* Ярость приходит один раз за бой: иначе дракон просто не убивается. */
    if (!b.enemy.furyUsed && b.enemy.fury <= 0 && b.enemy.hitsTaken >= 3) {
      b.enemy.hitsTaken = 0;
      b.enemy.fury = 3;
      b.enemy.furyUsed = true;
      push(b, `${b.enemy.def.name} впадает в ярость: 3 хода двойного урона и лечения!`, "e");
    }
  }
  return d;
}

/**
 * Урон стихией. Стихийный урон всегда магический: броню и уклонение игнорирует,
 * режется магическим сопротивлением. Уязвимый род получает в полтора раза больше,
 * а иммунный — ничего. Стихию знают свитки, зелья и часть приёмов.
 */
function elementalHit(
  b: BattleState,
  raw: number,
  note: string,
  element: DamageElement | undefined,
  strike = false,
): number {
  const mult = enemyElementMult(b, element);
  /* Едкая кислота (Мастер ядов, P2): кислотный урон +%. */
  if (element === "acid" && skOn(b, "toxin_p2")) raw = Math.round(raw * (1 + skv(b, "toxin_p2", "pct") / 100));
  if (element && mult <= 0) {
    flash(b, "e", "miss", 0);
    push(b, `${b.enemy.def.name} не получает урона от стихии (${ELEMENT_NAMES[element]}).${note}`, "sys", element);
    return 0;
  }
  /* Уязвимость (×>1) и сопротивление (×<1, например правило голема против огня) меняют сырой урон до брони. */
  if (element && mult !== 1) {
    push(
      b,
      mult > 1
        ? `Уязвимость к стихии: ${ELEMENT_NAMES[element]} бьёт в ×${mult}.`
        : `Сопротивление стихии: ${ELEMENT_NAMES[element]} бьёт в ×${mult}.`,
      "p",
      element,
    );
    return hitEnemy(b, Math.round(raw * mult), "magic", note, strike, element);
  }
  return hitEnemy(b, raw, "magic", note, strike, element);
}

/** Множитель стихии с учётом правил вида: огонь по Стражу из шлака вдвое слабее. */
export function enemyElementMult(b: BattleState, element: DamageElement | undefined): number {
  const base = raceElementMult(b.enemy.def.race, element);
  if (b.enemy.def.id === "golem" && element === "fire") return base * GOLEM_FIRE_MULT;
  return base;
}

/** Множитель брони врага в защите (глухая стойка монстра). */
export const GUARD_ARMOR_MULT = 1.25;
/** В защите (кнопка «Защита») броня героя растёт на 10 до его следующего хода. Урон не делится. */
export const GUARD_ARMOR_FLAT = 10;

/** Броня героя в бою сейчас: надетая, временная, тоник и раскол; в защите — +10. */
export function playerArmorNow(b: BattleState): number {
  const base = Math.max(0, b.p.armor + b.p.statuses.tempArmor + (b.p.statuses.ironTonic > 0 ? 4 : 0) - b.p.statuses.sundered - (b.p.statuses.rot ?? 0) + skc(b, "wallGrow"));
  const withPrep = base + ((b.p.statuses.prepRounds ?? 0) > 0 ? 25 : 0);
  const walled = (b.p.statuses.wallRounds ?? 0) > 0 ? Math.round(withPrep * 1.25) : withPrep;
  return (b.p.guard ? walled + GUARD_ARMOR_FLAT : walled) + skc(b, "huntArmor");
}

/** false означает, что враг промахнулся: побочные эффекты атаки тоже не срабатывают. */
/** Строка подсчёта урона: значение после шага. note — множитель или поправка, видны в подсказке. */
export interface DamageLine {
  label: string;
  value: number;
  note?: string;
}

/** Проценты для подсказок: 0.25 → «25%». */
export function pctText(v: number): string {
  return `${Math.round(v * 100)}%`;
}

/**
 * Защиты героя по шагам: броня, укрепление, сопротивления, стойка.
 * Последняя строка — урон после всех защит. Без бросков и побочных эффектов.
 */
function playerDefenseLines(
  b: BattleState,
  raw: number,
  kind: HitKind,
  strike: boolean,
  ignoreDefense: boolean,
  /* Пробитие брони: плачущая тень не даёт броне держать больше половины удара. */
  piercing: boolean = b.piercing ?? false,
): DamageLine[] {
  /* Чистый урон проходит сквозь все защиты героя: ни брони, ни стойки, ни сопротивлений. */
  if (kind === "pure") return [{ label: "Чистый урон", value: Math.max(1, raw) }];
  const lines: DamageLine[] = [];
  let d = raw;
  if (strike) {
    const mult = biomeStrikeMult(b.biome);
    d = Math.round(d * mult);
    if (mult !== 1) lines.push({ label: "Ледяной биом", value: d, note: `×${mult}` });
  }
  const effArmor = playerArmorNow(b);
  if (kind === "phys") {
    if (!ignoreDefense) {
      const cut = piercing ? piercingArmorCap(d, effArmor) : effArmor;
      d -= cut;
      if (cut !== 0) {
        lines.push({
          label: piercing ? "Броня (пробита: не больше половины удара)" : "Броня героя",
          value: d,
          note: `−${cut}`,
        });
      }
      const fortify = heroChance(b, b.p.chanceLayers.fortify);
      d = Math.round(d * (1 - fortify));
      if (fortify > 0) lines.push({ label: "Укрепление героя", value: d, note: `−${pctText(fortify)}` });
    }
  } else if (!ignoreDefense) {
    const magic = heroChance(b, b.p.chanceLayers.magicResist);
    d = Math.round(d * (1 - magic));
    if (magic > 0) lines.push({ label: "Сопротивление магии", value: d, note: `−${pctText(magic)}` });
  }
  if (!ignoreDefense) {
    const flat = effectPower(b, "damage_resist");
    d -= flat;
    if (flat > 0) lines.push({ label: "Сопротивление урону", value: d, note: `−${flat}` });
  }
  if (b.p.statuses.stone > 0) {
    const stoneMult = 1 - (b.p.statuses.stonePct ?? 0.3);
    d = Math.round(d * stoneMult);
    lines.push({ label: "Каменная кожа", value: d, note: `×${stoneMult.toFixed(1)}` });
  }
  if (skOn(b, "berserk_p5") && b.p.hp < b.p.maxHp * 0.5) {
    const berserkMult = 1 - skv(b, "berserk_p5", "pct") / 100;
    d = Math.round(d * berserkMult);
    lines.push({ label: "Бешеная стойка", value: d, note: `×${berserkMult.toFixed(2)}` });
  }
  if (skOn(b, "vitality_p5") && b.p.hp < b.p.maxHp * 0.5) {
    const vitMult = 1 - skv(b, "vitality_p5", "pct") / 100;
    d = Math.round(d * vitMult);
    lines.push({ label: "Стойкость", value: d, note: `×${vitMult.toFixed(2)}` });
  }
  let guardMult = 1;
  if (b.p.guard) {
    guardMult -= effectPower(b, "guard_bonus") / 100;
    if (hasPassive(b, "arch_bulwark_5")) guardMult -= 0.15;
    if (hasGearPassive(b, "bulwark_wall")) guardMult -= passivePower(b, "bulwark_wall", "guard") / 100;
  }
  const guardFactor = Math.max(0.2, guardMult);
  d = Math.round(d * guardFactor);
  if (b.p.guard && guardFactor !== 1) lines.push({ label: "Защита героя", value: d, note: `×${guardFactor.toFixed(2)}` });
  if (hasGearPassive(b, "fortress")) {
    const resist = passivePower(b, "fortress", "resist");
    d = Math.round(d * (1 - resist / 100));
    lines.push({ label: "Крепость", value: d, note: `−${resist}%` });
  }
  d = Math.max(1, d);
  lines.push({ label: "Итог после защит", value: d });
  return lines;
}

/** Урон по герою после всех защит: броня, укрепление, сопротивления, стойка. Без бросков и побочных эффектов. */
function damageAfterPlayerDefense(
  b: BattleState,
  raw: number,
  kind: HitKind,
  strike: boolean,
  ignoreDefense: boolean,
): number {
  const lines = playerDefenseLines(b, raw, kind, strike, ignoreDefense);
  return lines[lines.length - 1].value;
}

/** Шанс попасть и причины промаха: мрак, ослепление светом, уклонение. blocked — блокировка, которая срабатывает всегда. */
export interface HitParts {
  chance: number;
  blocked: string | null;
  misses: { label: string; chance: number }[];
}

function playerHitParts(b: BattleState, kind: HitKind, strike: boolean, ignoreDefense: boolean): HitParts {
  if (b.p.statuses.fullGuard > 0 || b.p.statuses.invulnerable > 0 || b.p.statuses.dodgeNext > 0 || b.p.statuses.smoke > 0) {
    return { chance: 0, blocked: "защита героя поглощает удар", misses: [] };
  }
  if (!ignoreDefense && kind === "phys" && b.p.statuses.evadeTurn > 0) {
    return { chance: 0, blocked: "герой уклоняется в этом ходу", misses: [] };
  }
  let chance = 1;
  const misses: { label: string; chance: number }[] = [];
  const darkMiss = (b.torchTurns ?? 0) > 0 ? 0 : biomeMissChance(b.biome);
  if (!ignoreDefense && strike && darkMiss > 0) {
    chance *= 1 - darkMiss;
    misses.push({ label: "мрак", chance: darkMiss });
  }
  if (!ignoreDefense && kind === "phys") {
    const evade = combatChance(b.p.chanceLayers.evade);
    if (evade > 0) {
      chance *= 1 - evade;
      misses.push({ label: "уклонение героя", chance: evade });
    }
  }
  return { chance, blocked: null, misses };
}

/** Первый удар героя в бою оглушает врага на ход (Ассасин 10). Босс устойчив, как и к другим оглушениям. */
function firstStrikeStun(b: BattleState) {
  if (b.enemy.hp <= 0 || bossResists(b)) return;
  b.enemy.statuses.stunAp = Math.min(2, b.enemy.statuses.stunAp + 1);
  push(b, `Первый удар в бою оглушает ${b.enemy.def.name}.`, "p");
}

/** Железный голем и Голем-колосс: при промахе всё равно наносят половину урона. */
const HALF_ON_MISS = ["iron_guardian", "golem_colossus"];

function glancingBlow(b: BattleState, raw: number, kind: HitKind, src: string) {
  if (!HALF_ON_MISS.includes(b.enemy.def.id) || b.enemy.hp <= 0 || b.p.hp <= 0) return;
  const half = Math.round(raw * 0.5);
  if (half <= 0) return;
  const d = absorbBarrier(b, damageAfterPlayerDefense(b, half, kind, false, false));
  if (d <= 0) return;
  b.p.hp -= d;
  flash(b, "p", "hit", d, kind);
  push(b, `${src} — промах, но задевает: тебе ${d} урона.`, "e");
  heroDeathCheck(b);
}

export function incoming(
  b: BattleState,
  raw: number,
  kind: HitKind,
  src: string,
  strike = kind === "phys",
  /** Пробивает броню, сопротивление и уклонение (холодное касание призрака). */
  ignoreDefense = false,
): boolean {
  /* Раунд последней атаки врага по герою: нужен приёму «Встречный выпад». */
  b.p.statuses.incomingRound = b.round;
  const heroHpBefore = b.p.hp;
  /* Побои: урон по герою +20%, пока эффект держится. */
  raw = beatenDamage(raw, b.p.statuses.beat);
  /* Лич-хранитель: все его удары — магические. */
  if (kind === "phys" && b.queue[b.idx] === "e" && b.enemy.def.id === "lich_tender") kind = "magic";
  /* Метка врага: его удары на свои ходы не промахиваются, уклонение и тьма не работают. */
  const sureHit = b.queue[b.idx] === "e" && ((b.enemy.statuses.markRounds ?? 0) > 0 || ((b.enemy.statuses.prepRounds ?? 0) > 0 && !b.p.guard));
  /* Засада мимика: его первая атака не уклоняется. */
  const unevadable = b.queue[b.idx] === "e" && b.enemy.ambushLive === true;
  const noEvade = sureHit || unevadable;
  const darkMiss = (b.torchTurns ?? 0) > 0 ? 0 : biomeMissChance(b.biome);
  if (!sureHit && !ignoreDefense && strike && darkMiss > 0 && Math.random() < darkMiss) {
    flash(b, "p", "miss", 0);
    push(b, `Мрак скрывает тебя: ${src} — промах.`, "sys");
    glancingBlow(b, raw, kind, src);
    return false;
  }
  /* Чистый урон не знает ни неуязвимости, ни полной защиты, ни уклонения, ни дыма. */
  const pure = kind === "pure";
  if (!pure && b.p.statuses.invulnerable > 0) {
    flash(b, "p", "guard", 0);
    push(b, `Неуязвимость поглощает удар (${src}).`, "p");
    return false;
  }
  if (!pure && b.p.statuses.fullGuard > 0) {
    flash(b, "p", "guard", 0);
    /* Слово защиты (Стихийный T1): барьер впитывает магический урон первым. */
    if (skOn(b, "element_t1") && kind === "magic" && raw > 0) {
      const pool = b.p.barrier ?? 0;
      const soaked = Math.min(pool, raw);
      b.p.barrier = pool - soaked;
    }
    push(b, `Полная защита поглощает удар (${src}).`, "p");
    return false;
  }
  if (!noEvade && !pure && b.p.statuses.dodgeNext > 0) {
    b.p.statuses.dodgeNext--;
    b.strikeEvaded = true;
    flash(b, "p", "miss", 0);
    push(b, `Пустой шаг: атака (${src}) полностью ускользает.`, "p");
    grantDodgeAction(b);
    glancingBlow(b, raw, kind, src);
    return false;
  }
  if (!noEvade && !pure && b.p.statuses.smoke > 0) {
    b.p.statuses.smoke--;
    b.strikeEvaded = true;
    flash(b, "p", "miss", 0);
    push(b, `Дымовая завеса скрыла тебя от атаки. Осталось укрытий: ${b.p.statuses.smoke}.`, "p");
    grantDodgeAction(b);
    glancingBlow(b, raw, kind, src);
    return false;
  }
  if (!noEvade && !ignoreDefense && kind === "phys" && b.p.statuses.evadeTurn > 0) {
    flash(b, "p", "miss", 0);
    push(b, `Неуловимость: ${src} проходит мимо.`, "e");
    b.strikeEvaded = true;
    glancingBlow(b, raw, kind, src);
    return false;
  }
  if (!noEvade && !ignoreDefense && kind === "phys" && Math.random() < combatChance(b.p.chanceLayers.evade)) {
    flash(b, "p", "miss", 0);
    push(b, `Ты уходишь с линии удара — промах!`, "e");
    b.strikeEvaded = true;
    grantDodgeAction(b);
    b.p.statuses.dodgedRound = b.round;
    venomDodge(b);
    glancingBlow(b, raw, kind, src);
    return false;
  }
  let d = damageAfterPlayerDefense(b, raw, kind, strike, ignoreDefense);
  /* Маг. барьер первым принимает удар, до стены щитов. Чистый урон барьер не останавливает. */
  if (!pure) d = absorbBarrier(b, d);
  b.p.hp -= d;
  flash(b, "p", "hit", d, kind);
  push(b, `${src} — тебе ${d} урона.`, "e");
  /* Озлобление копит стаки на каждый удар врага; Шипы — на физический. */
  if (skOn(b, "berserk_p1")) {
    const gain = skOn(b, "berserk_t3") && b.p.guard ? 2 : 1;
    const furyBefore = skc(b, "fury");
    sks(b, "fury", Math.min(skv(b, "berserk_p1", "max"), furyBefore + gain));
  }
  /* Угольный бес: каждое попадание поджигает героя на раунд. */
  if (b.enemy.def.id === "imp" && b.p.hp > 0) {
    setPlayerTick(b, "burn", statusRounds(b, 1), dotBaseTick("burn", b.enemy.level));
    push(b, "Угольный жар поджигает тебя на 1 раунд.", "e");
  }

  // Ядовитый враг отравляет игрока физическим уроном.
  if (b.enemy.passive?.id === "venom" && kind === "phys" && b.p.hp > 0 && !tryResist(b, "яд")) {
    const stacks = applyPlayerDot(b, "poison", 2, dotBaseTick("poison", b.enemy.level));
    if (stacks > 0) push(b, `Яд врага попал в кровь: отравление на 2 раунда, наложений ${stacks}.`, "e");
  }

  /* Шипы отвечают только на физическую атаку: магический выпад тварь
     проводит на расстоянии и не накалывается. */
  const thorns = kind === "phys" ? playerThorns(b) : 0;
  if (thorns > 0 && b.enemy.hp > 0) {
    b.enemy.hp = Math.max(1, b.enemy.hp - thorns);
    push(b, `Шипы возвращают ${b.enemy.def.name} ${thorns} урона.`, "p");
  }

  /* Контратака / ответный выпад */
  const counterChance = Math.min(1, effectPower(b, "counter") / 100 + passivePower(b, "dance", "counter") / 100 + passivePower(b, "duelist_phantom", "counter") / 100 +
    (hasPassive(b, "arch_assassin_10") ? 0.10 : 0) + (isDuelist(b) && hasPassive(b, "arch_duelist_5") ? 0.10 : 0));
  if (b.p.hp > 0 && b.enemy.hp > 0 && counterChance > 0 && Math.random() < counterChance) {
    const { d: cd0, crit: cc } = calcWeaponRoll(b, 0.6, 0, isDuelist(b) ? { counter: true } : {});
    const cd = Math.round(cd0 * counterDamageMult(b));
    const dealt = duelistCounterHit(b, cd, ` [Контратака]${critTag(cc)}`);
    comboOnCounter(b, dealt);
    duelistCounterFx(b, dealt);
    applyVamp(b, dealt, 0, "weapon");
  }
  /* Выпад и Копьё вперёд: ответ на первые физические удары врага. */
  if (kind === "phys" && (b.p.statuses.counterNext ?? 0) > 0 && (b.p.statuses.counterTurns ?? 0) > 0 && b.p.hp > 0 && b.enemy.hp > 0) {
    b.p.statuses.counterNext = (b.p.statuses.counterNext ?? 0) - 1;
    const { d: cd, crit: cc } = calcWeaponRoll(b, 0.6);
    const dealt = hitEnemy(b, cd, "phys", ` [Контратака]${critTag(cc)}`);
    applyVamp(b, dealt, 0, "weapon");
  }
  /* Ответный замах: каждый физический удар, который прошёл, получает ответ. */
  if (kind === "phys" && b.p.statuses.counterTurn > 0 && b.p.hp > 0 && b.enemy.hp > 0) {
    const { d: cd, crit: cc } = calcWeaponRoll(b, 0.6);
    const dealt = hitEnemy(b, cd, "phys", ` [Ответный замах]${critTag(cc)}`);
    applyVamp(b, dealt, 0, "weapon");
  }

  /* Плачущая тень: каждое её попадание по герою тоже снимает выносливость. */
  if (b.queue[b.idx] === "e" && b.enemy.def.id === "wraith") wraithCry(b);
  if (b.queue[b.idx] === "e" && b.enemy.def.id === "vampire_lord" && b.p.hp < heroHpBefore) lordBloodBarrier(b);
  heroDeathCheck(b);
  return true;
}

/**
 * Смерть героя: ОЗ ≤ 0 — бой проигран сразу, после любого урона: удара монстра, шипов, ожога или
 * ответа. Два пассивных спасения (Непробиваемый и Печать бессмертия) действуют один раз за бой.
 */
function heroDeathCheck(b: BattleState) {
  if (b.p.hp > 0) return;
  if (hasPassive(b, "arch_bulwark_10") && !b.p.immortalUsed) {
    b.p.immortalUsed = true;
    b.p.hp = 0;
    const heal = healPlayer(b, 1);
    b.p.guard = true;
    flash(b, "p", "heal", heal);
    push(b, `Непробиваемый: смертельный удар оставил ${heal} ОЗ и включил Защиту!`, "p");
    return;
  }
  if (hasLeg(b, "immortal_pact") && !b.p.immortalUsed) {
    b.p.immortalUsed = true;
    b.p.hp = 0;
    const heal = healPlayer(b, 18);
    b.p.guard = true;
    flash(b, "p", "heal", heal);
    push(b, `Печать бессмертия вспыхивает! Ты остаёшься на ногах с ${heal} ОЗ и в Защите.`, "p");
    return;
  }
  b.p.hp = 0;
  b.over = "lose";
}

/** Опыт за монстра с поправкой на разницу уровней: сильнее враг — больше опыта. */
function enemyXpFor(b: BattleState): number {
  return scaledEnemyXp(b.enemy.xp, b.p.level, b.enemy.level);
}

function gainLoot(b: BattleState) {
  const e = b.enemy;
  if (b.isBoss) {
    // Боссы сохраняют прежний щедрый дроп: золото, припасы и гарантированный трофей.
    const gold = monsterGold(randInt(e.gold[0], e.gold[1]));
    const items = rollConsumableLoot(b.floor, 2);
    // Босс — единственный, кто может оставить легендарное: 50/10/1.
    const gear: GearItem[] = [rollGearDrop(b.floor, BOSS_RARITY_WEIGHTS, e.level)];
    b.loot = { gold, items, gear, xp: enemyXpFor(b) };
    return;
  }

  // Обычный монстр: золото, реагенты, припасы и снаряжение выпадают каждое своим броском.
  const drop = rollEnemyLoot(e.level, b.floor, e.threat);
  b.loot = { gold: drop.gold, items: drop.items, gear: drop.gear, xp: enemyXpFor(b) };
}

/** Environmental tick at the start of the active side's turn. Called once per queue step. */
/**
 * Страх героя. Не обновляется, пока держится, и не возвращается сразу после окончания:
 * после него 1 раунд иммунитета. Срок — один ход героя: счётчик уменьшается в конце его хода.
 */
/** После страха герой ещё столько раундов не боится (иммунитет тает по одному в конце раунда). */
export const FEAR_IMMUNE_ROUNDS = 3;

function applyHeroFear(b: BattleState, note: string) {
  if (b.p.statuses.fear > 0) return;
  if (b.p.statuses.fearImmune > 0) {
    push(b, "Страх не действует: ты держишься после прошлого приступа.", "sys");
    return;
  }
  b.p.statuses.fear = 1;
  push(b, note, "e");
}

/* ───── Периодический урон: тик в начале хода носителя, первый тик — сразу при наложении ───── */

/** Тик героя по одному статусу. true — урон прошёл (для первого тика наложения). */
function heroDotTick(b: BattleState, key: "wound" | "poison" | "burn" | "chill" | "curse"): boolean {
  if (b.over || b.p.hp <= 0 || b.p.statuses.invulnerable > 0) return false;
  const s = b.p.statuses;
  let d = 0;
  if (key === "wound") {
    if (s.wound <= 0 || hasLeg(b, "titan_heart")) return false;
    const stacks = playerDotStacks(b, "wound");
    d = s.woundTick * stacks;
    b.p.hp -= d;
    if (d > 0) flash(b, "p", "hit", d, "bleed");
    push(b, `Кровотечение отнимает ${d} здоровья${stacks > 1 ? ` (${stacks} наложения)` : ""}.`, "sys");
  } else if (key === "poison") {
    if (s.poison <= 0) return false;
    const stacks = playerDotStacks(b, "poison");
    d = s.poisonTick * stacks;
    b.p.hp -= d;
    if (d > 0) flash(b, "p", "hit", d, "poison");
    push(b, `Яд в твоей крови отнимает ${d} здоровья${stacks > 1 ? ` (${stacks} наложения)` : ""}.`, "e");
  } else if (key === "burn") {
    if (s.burn <= 0) return false;
    d = absorbBarrier(b, s.burnTick);
    b.p.hp -= d;
    if (d > 0) flash(b, "p", "hit", d, "fire");
    push(b, `Горение отнимает ${d} здоровья.`, "e");
  } else if (key === "chill") {
    if (s.chill <= 0) return false;
    d = absorbBarrier(b, magicTickFrom(s.chillTick, heroChance(b, b.p.chanceLayers.magicResist)));
    b.p.hp -= d;
    if (d > 0) flash(b, "p", "hit", d, "ice");
    push(b, `Обморожение отнимает ${d} здоровья и режет лечение вдвое.`, "e");
  } else {
    if (s.curse <= 0) return false;
    d = absorbBarrier(b, magicTickFrom(s.curseTick, heroChance(b, b.p.chanceLayers.magicResist)));
    b.p.hp -= d;
    if (d > 0) flash(b, "p", "hit", d, "magic");
    push(b, `Проклятие выжигает ${d} здоровья.`, "e");
  }
  if (b.p.hp <= 0) {
    b.p.hp = 0;
    b.over = "lose";
  }
  return true;
}

/** Первый тик героя при наложении: проходит сразу и засчитывается в срок. */
function heroFirstTick(b: BattleState, key: "wound" | "poison" | "burn" | "chill" | "curse") {
  if (heroDotTick(b, key)) b.p.statuses[key] = Math.max(0, b.p.statuses[key] - 1);
}

/** Тик врага по одному статусу. true — урон прошёл. Победу на этом не засчитывает (см. finishIfEnemyDead). */
function enemyDotTick(b: BattleState, key: "bleed" | "poison" | "burn" | "chill" | "curse" | "blight"): boolean {
  if (b.over || b.enemy.hp <= 0) return false;
  const s = b.enemy.statuses;
  const name = b.enemy.def.name;
  if (key === "bleed") {
    if (s.bleed <= 0) return false;
    const stacks = enemyDotStacks(b, "bleed");
    const d = s.bleedTick * stacks;
    b.enemy.hp -= d;
    if (d > 0) flash(b, "e", "hit", d, "bleed");
    push(b, `${name} истекает кровью: −${d} ОЗ${stacks > 1 ? ` (${stacks} наложения)` : ""}.`, "p");
  } else if (key === "poison") {
    if (s.poison <= 0) return false;
    const stacks = enemyDotStacks(b, "poison");
    const d = Math.round(s.poisonTick * stacks * toxinTickMult(b));
    b.enemy.hp -= d;
    if (d > 0) flash(b, "e", "hit", d, "poison");
    /* Магический вампиризм (Мастер ядов, P4): тик яда возвращает часть урона в ОЗ. */
    if (d > 0 && skOn(b, "toxin_p4")) applyVamp(b, d, 0, "any", "magic");
    push(b, `Яд разъедает ${name}: −${d} ОЗ${stacks > 1 ? ` (${stacks} наложения)` : ""}.`, "p");
  } else if (key === "burn") {
    if (s.burn <= 0) return false;
    const d = Math.round(s.burnTick * (skOn(b, "element_n1") ? 1 + skv(b, "element_n1", "pct") / 100 : 1));
    b.enemy.hp -= d;
    if (d > 0) flash(b, "e", "hit", d, "fire");
    push(b, `${name} горит: −${d} ОЗ.`, "p");
  } else if (key === "chill") {
    if (s.chill <= 0) return false;
    const d = magicTickFrom(s.chillTick, enemyMagicResist(b));
    b.enemy.hp -= d;
    if (d > 0) flash(b, "e", "hit", d, "ice");
    push(b, `Обморожение отнимает ${d} ОЗ у ${name}.`, "p");
  } else if (key === "curse") {
    if (s.curse <= 0) return false;
    const d = magicTickFrom(s.curseTick, enemyMagicResist(b));
    b.enemy.hp -= d;
    if (d > 0) flash(b, "e", "hit", d, "magic");
    push(b, `Проклятие выжигает ${d} ОЗ у ${name}.`, "p");
  } else {
    if (s.blight <= 0 || s.blightTick <= 0) return false;
    const d = s.blightTick;
    b.enemy.hp -= d;
    if (d > 0) flash(b, "e", "hit", d, "poison");
    push(b, `Порча разъедает ${name}: −${d} ОЗ.`, "p");
  }
  return true;
}

/** Первый тик врага при наложении: проходит сразу и засчитывается в срок. Победа — если урон добил врага. */
function enemyFirstTick(b: BattleState, key: "bleed" | "poison" | "burn" | "chill" | "curse" | "blight") {
  if (!enemyDotTick(b, key)) return;
  b.enemy.statuses[key] = Math.max(0, b.enemy.statuses[key] - 1);
  finishIfEnemyDead(b);
}

/** Масло огня или льда на враге: тик за ход врага. true — урон прошёл. */
function enemyOilTick(b: BattleState): boolean {
  const kind = b.enemy.statuses.oilType;
  if (!kind || b.enemy.statuses.oilRounds <= 0 || b.enemy.hp <= 0 || kind === "drain") return false;
  const element = kind === "fire" || kind === "ice" ? kind : undefined;
  const mult = element ? enemyElementMult(b, element) : 1;
  const raw = oilTickDamage(kind, b.enemy.statuses.oilTick, enemyMagicResist(b));
  if (raw <= 0 || mult <= 0) return false;
  const d = Math.max(1, Math.round(raw * mult));
  b.enemy.hp -= d;
  flash(b, "e", "hit", d, element ?? (kind === "magic" ? "magic" : "phys"));
  const weak = mult > 1 ? ` Уязвимость ×${mult}.` : "";
  push(b, `${OIL_NAMES[kind]} масла отнимает ${d} ОЗ у ${b.enemy.def.name}.${weak}`, "p", element);
  return true;
}

/** Выброс: тик врага за ход врага. true — урон прошёл. */
function enemyEruptTick(b: BattleState): boolean {
  const tick = b.enemy.statuses.eruptTick ?? 0;
  if ((b.enemy.statuses.eruptRounds ?? 0) <= 0 || tick <= 0 || b.enemy.hp <= 0 || b.over) return false;
  b.enemy.hp -= tick;
  flash(b, "e", "hit", tick, "fire");
  push(b, `Выброс жжёт ${b.enemy.def.name}: −${tick} ОЗ.`, "p");
  return true;
}

/** Иссушение: кража ОЗ у врага за его ход; герой получает столько же. true — кража прошла. */
function enemyDrainSteal(b: BattleState): boolean {
  if ((b.enemy.statuses.drainRounds ?? 0) <= 0 || b.enemy.hp <= 0 || b.over) return false;
  const stolen = b.enemy.statuses.drainTick ?? 0;
  if (stolen <= 0) return false;
  const taken = Math.min(stolen, b.enemy.hp);
  b.enemy.hp -= taken;
  flash(b, "e", "hit", taken, "magic");
  const got = b.p.hp > 0 ? healPlayer(b, taken) : 0;
  push(b, `Иссушение: ${b.enemy.def.name} −${taken} ОЗ, ты +${got} здоровья.`, "p");
  return true;
}

/** Периодический урон героя в начале его хода. */
function heroPeriodicTicks(b: BattleState) {
  for (const key of ["wound", "poison", "burn", "chill", "curse"] as const) heroDotTick(b, key);
}

/** Периодический урон врага в начале его хода: кровотечение, яд, горение, обморожение, проклятие, порча, масло, выброс, иссушение. */
function enemyPeriodicTicks(b: BattleState) {
  for (const key of ["bleed", "poison", "burn", "chill", "curse", "blight"] as const) enemyDotTick(b, key);
  enemyOilTick(b);
  enemyEruptTick(b);
  enemyDrainSteal(b);
}

/**
 * Сроки по ходам. Тики, страх и раскол врага уменьшаются в конце хода того, на ком висят:
 * герой — в конце своего хода, враг — в конце своего. Остальное (ярость, приёмы и т. п.) — по раундам.
 */
function endTurnDurations(b: BattleState) {
  const side = b.queue[b.idx];
  if (side === "p") tickWarlordArmor(b);
  /* Мерцание призрачного огонька кончается с ходом героя. */
  if (side === "p") b.enemy.statuses.intangible = 0;
  if (side === "p" && (b.p.statuses.spit ?? 0) > 0) b.p.statuses.spit = (b.p.statuses.spit ?? 0) - 1;
  if (side === "e" && (b.enemy.statuses.regenBlock ?? 0) > 0) b.enemy.statuses.regenBlock = (b.enemy.statuses.regenBlock ?? 0) - 1;
  if (side === "e" && (b.enemy.statuses.prepRounds ?? 0) > 0) b.enemy.statuses.prepRounds = (b.enemy.statuses.prepRounds ?? 0) - 1;
  if (side === "p" && (b.enemy.statuses.retreatEvade ?? 0) > 0) b.enemy.statuses.retreatEvade = (b.enemy.statuses.retreatEvade ?? 0) - 1;
  if (side === "e" && (b.enemy.statuses.markRounds ?? 0) > 0) b.enemy.statuses.markRounds = (b.enemy.statuses.markRounds ?? 0) - 1;
  if (side === "e" && (b.enemy.statuses.heat ?? 0) > 0) b.enemy.statuses.heat = (b.enemy.statuses.heat ?? 0) - 1;
  if (side === "p") {
    const s = b.p.statuses;
    const prevCurse = s.curse;
    const prevWound = s.wound;
    const prevPoison = s.poison;
    if (s.fear > 0) {
      s.fear -= 1;
      if (s.fear === 0) {
        s.fearImmune = FEAR_IMMUNE_ROUNDS;
        push(b, `Страх отпустил. Ещё ${FEAR_IMMUNE_ROUNDS} раунда тебя не испугать.`, "sys");
      }
    }
    s.wound = Math.max(0, s.wound - 1);
    if (!isBattleCurse(s.curse)) s.curse = Math.max(0, s.curse - 1);
    s.poison = Math.max(0, s.poison - 1);
    s.burn = Math.max(0, s.burn - 1);
    s.chill = Math.max(0, s.chill - 1);
    if (prevCurse > 0 && s.curse === 0) push(b, "Проклятие рассеялось! Твой урон вернулся к норме.", "sys");
    if (prevWound > 0 && s.wound === 0) push(b, "Раны затянулись — кровотечение остановилось.", "sys");
    if (prevPoison > 0 && s.poison === 0) push(b, "Яд вышел из крови.", "sys");
  } else if (side === "e") {
    const es = b.enemy.statuses;
    if (es.oilRounds > 0) {
      es.oilRounds -= 1;
      if (es.oilRounds === 0) {
        const name = es.oilType ? OIL_NAMES[es.oilType] : "";
        es.oilType = null;
        if (name) push(b, `${name} масла на ${b.enemy.def.name} угасло.`, "sys");
      }
    }
    es.chill = Math.max(0, es.chill - 1);
    es.bleed = Math.max(0, es.bleed - 1);
    es.poison = Math.max(0, es.poison - 1);
    es.blight = Math.max(0, es.blight - 1);
    es.burn = Math.max(0, es.burn - 1);
    es.curse = Math.max(0, es.curse - 1);
    if ((es.breaks ?? []).length > 0) {
      const before = es.breaks ?? [];
      es.breaks = before.map((x) => ({ ...x, rounds: x.rounds - 1 }));
      for (const x of before) {
        if (x.rounds - 1 <= 0 && x.rounds > 0) push(b, `Снижение брони «${x.source}» у ${b.enemy.def.name} спадает.`, "e");
      }
      syncEnemyBreaks(es);
    }
    if ((es.eruptRounds ?? 0) > 0) {
      es.eruptRounds = (es.eruptRounds ?? 0) - 1;
      if (es.eruptRounds === 0) {
        es.eruptTick = 0;
        es.eruptDown = 0;
        es.eruptWither = 0;
        push(b, `Выброс иссяк: ${b.enemy.def.name} снова в силе.`, "p");
      }
    }
    if ((es.drainRounds ?? 0) > 0) {
      es.drainRounds = (es.drainRounds ?? 0) - 1;
      if (es.drainRounds === 0) es.drainTick = 0;
    }
  }
}

/** Волколак: каждый третий ход — перевоплощение: +30% урона в этом ходу и лечение 5% макс. ОЗ. */
function werewolfTurn(b: BattleState) {
  const e = b.enemy;
  if (e.def.id !== "werewolf" || e.hp <= 0) return;
  e.turnsTaken = (e.turnsTaken ?? 0) + 1;
  e.rageTurn = e.turnsTaken % 3 === 0;
  if (!e.rageTurn) return;
  const heal = healEnemy(b, Math.round(e.maxHp * 0.05));
  push(b, `${e.def.name} перевоплощается: +${heal} ОЗ, урон +30% в этом ходу.`, "e");
}

/** Гарпия: когда герой промахнулся, с шансом 25% она бросается в ответ. */
function harpyCounter(b: BattleState) {
  if (b.enemy.def.id !== "harpy" || b.enemy.hp <= 0 || b.p.hp <= 0 || Math.random() >= 0.25) return;
  push(b, `${b.enemy.def.name} срывается с места и бьёт в ответ!`, "e");
  const base = enemyEffectDamage(b, randInt(b.enemy.atk[0], b.enemy.atk[1]));
  incoming(b, Math.round(base * enemyChill(b)), "phys", `${b.enemy.def.name} бьёт в ответ`);
}

function beginTurn(b: BattleState) {
  if (b.over) return;
  const side = b.queue[b.idx];
  if (!side) return;
  /* Защита героя держится до начала его следующего хода; внутри хода её не сбрасывают другие действия. */
  if (side === "p") {
    /* Второе дыхание тьмы (Скрытый убийца, P5): прошлый ход закончен с выносливостью 0 и комбо из двух и более разных действий —
       в этом ходу восстанавливается доля макс. выносливости. Проверка до сброса комбо и до Передышки. */
    /* Лёгкая рука (Артист, N1): каждый стак комбо восстанавливает выносливость в начале хода. */
    /* Закладка (Ученый P4): в начале хода барьер растёт, если он уже есть. */
    if (skOn(b, "scholar_p4") && (b.p.barrier ?? 0) > 0) {
      const add = skv(b, "scholar_p4", "barrier");
      b.p.barrier = (b.p.barrier ?? 0) + add;
      b.p.barrierMax = Math.max(b.p.barrierMax ?? 0, b.p.barrier);
      push(b, `Закладка: барьер +${add}.`, "p");
    }
    if (isDuelist(b) && skOn(b, "artist_n1") && comboStacks(b) > 0) {
      const gain = Math.min(b.p.staminaMax - b.p.stamina, comboStacks(b) * skv(b, "artist_n1", "stam"));
      if (gain > 0) {
        b.p.stamina += gain;
        push(b, `Лёгкая рука: +${gain} выносливости.`, "p");
      }
    }
    if (skOn(b, "unseen_p5") && b.p.stamina === 0 && popcountKinds(skc(b, "comboMask")) >= 2) {
      const gain = Math.min(b.p.staminaMax, Math.round((b.p.staminaMax * skv(b, "unseen_p5", "pct")) / 100));
      b.p.stamina = gain;
      sks(b, "breathFresh", 1);
      push(b, `Второе дыхание тьмы: +${gain} выносливости.`, "p");
    }
    /* Тайник ассасина (P7): расходники +25% только в том ходу, где использован. */
    sks(b, "stashTurn", 0);
    sks(b, "huntArmor", 0);
    /* Навыки: что было в прошлом ходу героя. */
    sks(b, "prevAttack", skc(b, "turnAttacked"));
    sks(b, "turnAttacked", 0);
    sks(b, "turnStrikes", 0);
    /* Комбо: новый ход — новая маска типов действий. */
    sks(b, "comboMask", 0);
    sks(b, "comboLast", 0);
    /* Ритм (Универсальный боец, P6): выносливость в начале хода. */
    if (skOn(b, "fighter_p6")) {
      const gain = Math.min(b.p.staminaMax - b.p.stamina, skv(b, "fighter_p6", "stamina"));
      if (gain > 0) {
        b.p.stamina += gain;
        push(b, `Ритм: +${gain} выносливости.`, "p");
      }
    }
    /* Копящаяся броня (Стена, P1): +armor за каждый раунд боя, один раз за раунд. */
    if (skOn(b, "wall_p1") && skc(b, "wallRound") !== b.round) {
      sks(b, "wallRound", b.round);
      sks(b, "wallGrow", skc(b, "wallGrow") + skv(b, "wall_p1", "armor"));
      push(b, `Копящаяся броня: +${skv(b, "wall_p1", "armor")} брони (всего ${Math.round(playerArmorNow(b))}).`, "p");
    }
    /* Очищение светом (Священный свет, P3): снимает один негативный эффект и лечит в начале хода. */
    if (skOn(b, "light_p3")) {
      const cleansed = clearHeroNegativesUpTo(b, 1);
      const lightHeal = healPlayer(b, Math.max(1, Math.round((b.p.maxHp * skv(b, "light_p3", "pct")) / 100)));
      push(b, `Очищение светом: снято негативов ${cleansed}, +${lightHeal} здоровья.`, "p");
    }
    /* Регенерация из брони (Стена, N1): лечение от текущей брони в начале хода. */
    if (skOn(b, "wall_n1")) {
      const wallHeal = healPlayer(b, Math.max(1, Math.round((playerArmorNow(b) * skv(b, "wall_n1", "pct")) / 100)));
      if (wallHeal > 0) push(b, `Регенерация из брони: +${wallHeal} здоровья.`, "p");
    }
    b.p.guard = false;
    /* Каменная стойка (Великан, T3): защита держится ещё один ход героя. */
    if ((b.p.statuses.stoneRounds ?? 0) > 0) {
      b.p.guard = true;
      b.p.statuses.stoneRounds = (b.p.statuses.stoneRounds ?? 0) - 1;
    }
  }

  /* Периодический урон в начале хода носителя: герой — на своём ходу, враг — на своём. */
  if (side === "p") heroPeriodicTicks(b);
  else enemyPeriodicTicks(b);
  if (side === "e") {
    refreshLichBarrier(b);
    huskBlood(b);
    /* Окаменение горгульи кончается с её следующим ходом. */
    b.enemy.statuses.petrified = 0;
    slimeRegen(b);
    ironModeCheck(b);
    werewolfTurn(b);
    trollRegen(b);
    ghostShimmer(b);
    dragonBreath(b);
    spiderDrain(b);
  }

  /* Страх: атаки и приёмы закрыты; защиту, сумку, побег или конец хода герой выбирает сам. */
  if (side === "p" && b.p.statuses.fear > 0) {
    push(b, "Страх сковывает волю: атаки и приёмы закрыты. Доступны сумка, защита, побег или конец хода.", "e");
  }

  /* Регенерация снаряжения: срабатывает в начале каждого хода героя, полным значением. */
  if (side === "p" && (b.p.regenTurn ?? 0) > 0 && b.p.hp > 0 && b.p.hp < b.p.maxHp) {
    const heal = healPlayer(b, b.p.regenTurn ?? 0);
    if (heal > 0) push(b, `Регенерация снаряжения: +${heal} здоровья.`, "p");
  }
  /* Единение стихий (рубеж 5): бонусный тик горения и обморожения срабатывает в начале каждого хода героя. */
  if (side === "p" && b.enemy.hp > 0) archProcTick(b);
  /* Выносливость: каждый ход героя восстанавливает STAMINA_TURN_RECOVERY, не больше максимума. */
  if (side === "p" && b.p.hp > 0 && b.p.stamina < b.p.staminaMax) {
    const gain = Math.min(STAMINA_TURN_RECOVERY, b.p.staminaMax - b.p.stamina);
    b.p.stamina += gain;
    push(b, `Передышка: +${gain} выносливости.`, "p");
  }
  /* Целебный дождь: в начале каждого хода героя лечит 5 + 2×ИНТ, пока держится. */
  if (side === "p" && (b.p.statuses.rainRounds ?? 0) > 0 && b.p.hp > 0) {
    const rainHeal = healPlayer(b, 5 + 2 * Math.min(TECHNIQUE_STAT_CAP, b.p.stats.int));
    if (rainHeal > 0) push(b, `Целебный дождь: +${rainHeal} здоровья.`, "p");
  }
  if (b.biome === "ice" && side === "p") {
    b.p.hp = Math.max(0, b.p.hp - absorbBarrier(b, ICE_TURN_DAMAGE, false));
    flash(b, "p", "hit", ICE_TURN_DAMAGE, "ice");
    push(b, `Ледяные просторы: холод отнимает ${ICE_TURN_DAMAGE} здоровья в начале твоего хода.`, "sys");
  }

  /* Огненные недра жгут только в бою и только когда ходит герой:
     в свой ход монстр не получает урона от жара, а на карте горения нет вовсе. */
  if (b.biome === "fire" && side === "p") {
    b.p.statuses.burning += 1;
    const dmg = fireBurnDamage(b.p.statuses.burning);
    b.p.hp = Math.max(0, b.p.hp - absorbBarrier(b, dmg, false));
    flash(b, "p", "hit", dmg, "fire");
    push(b, `Огненные недра: горение ×${b.p.statuses.burning} отнимает ${dmg} здоровья (каждый слой +${FIRE_BURN_STEP}).`, "sys");
    b.enemy.statuses.burning += 1;
    const eDmg = fireBurnDamage(b.enemy.statuses.burning);
    b.enemy.hp = Math.max(0, b.enemy.hp - eDmg);
    flash(b, "e", "hit", eDmg, "fire");
    push(b, `Огненные недра: ${b.enemy.def.name} горит ×${b.enemy.statuses.burning} и теряет ${eDmg} здоровья.`, "sys");
  }

  if (b.enemy.hp <= 0 && !tryRevive(b)) {
    defeatEnemy(b);
    return;
  }
  if (b.p.hp <= 0) {
    b.p.hp = 0;
    b.over = "lose";
  }
}

/** Правила, которые готовятся в начале раунда: щит костяного воина и объявление пророка. */
function prepareRoundRules(b: BattleState) {
  const e = b.enemy;
  if (e.def.id === "bone") {
    e.shield = boneShieldUp(b.round);
    if (e.shield) push(b, `${e.def.name} поднимает костяной щит: первая атака героя в этом раунде будет заблокирована.`, "e");
  }
  if (e.def.id === "boss_warlord" && e.hp > 0 && !b.over) {
    const kinds = ["attack", "guard", "skill"] as const;
    e.guessAction = kinds[Math.floor(Math.random() * kinds.length)];
    push(b, `${e.def.name} загадывает действие. Выполнишь его — контрудар, и твой ход окончен.`, "e");
  }
  if (e.def.id === "boss_sphinx" && e.hp > 0 && !b.over) {
    /* Четыре действия героя, кроме побега; одно из них — правильное, какое — игрок не знает. */
    const kinds = GUESS_KINDS;
    e.guessAction = kinds[Math.floor(Math.random() * kinds.length)];
    push(b, `${e.def.name} загадывает одно из четырёх действий: ${GUESS_KINDS.map((k) => GUESS_LABEL[k]).join(", ")}. Сделай загаданное в свой ход — магическое сопротивление и укрепление −25%.`, "e");
  }
  if (e.def.id === "seer" && e.hp > 0 && !b.over) {
    e.announced = chooseEnemyMove(b);
    push(b, `${e.def.name} объявляет: ${MOVE_LABELS[e.announced] ?? e.announced}.`, "e");
  } else if (e.def.id !== "seer" && e.hp > 0 && !b.over && !e.announced && !(e.def.id === "orc_raider" && !e.actsTaken) && (e.moves.length ? e.moves : e.def.moves).includes("heavy")) {
    /* Обычный монстр готовит сокрушительный удар заранее: игрок видит его и успевает ответить. */
    if (chooseEnemyMove(b) === "heavy") {
      e.announced = "heavy";
      push(b, `${e.def.name} готовит сокрушительный удар.`, "e");
    }
  }
}

/** Пузырь заканчивается: поглощённый урон возвращается врагу магическим уроном. */
function endBubble(b: BattleState) {
  const absorbed = b.p.statuses.bubbleAbsorbed ?? 0;
  b.p.statuses.bubbleAbsorbed = 0;
  b.p.barrier = 0;
  push(b, "Пузырь лопается: барьер пропал.", "p");
  if (absorbed > 0 && b.enemy.hp > 0) hitEnemy(b, absorbed, "magic", " [Пузырь]", false);
}

/** Враг пал от приёма вне основного пути боя (эхо, пузырь, обманка). */
function finishIfEnemyDead(b: BattleState): boolean {
  if (b.over || b.enemy.hp > 0) return false;
  if (tryRevive(b)) return false;
  defeatEnemy(b);
  return true;
}

/* Угольный бес при смерти вспыхивает огнём: магический урон 20 × уровень. */
function imbuedDeathBurn(b: BattleState) {
  const e = b.enemy;
  if (e.def.id !== "imp" || b.p.hp <= 0) return;
  const dmg = 20 * e.level;
  push(b, `${e.def.name} вспыхивает при смерти: огонь ${dmg} урона.`, "e");
  incoming(b, dmg, "magic", `${e.def.name} вспыхивает огнём`);
}

/** Старший мимик-лабиринт: при смерти бьёт героя магией 10 × уровень. */
function mimicDeathTrap(b: BattleState) {
  const e = b.enemy;
  if (e.def.id !== "mimic_elder" || b.p.hp <= 0) return;
  const dmg = 10 * e.level;
  push(b, `${e.def.name} взрывается ловушкой: магический урон ${dmg}.`, "e");
  incoming(b, dmg, "magic", `${e.def.name} в ловушке`);
}

/** Враг повержен. Ловушка мимика срабатывает до победы: если герой пал от неё, победы нет. */
function defeatEnemy(b: BattleState) {
  b.enemy.hp = 0;
  mimicDeathTrap(b);
  imbuedDeathBurn(b);
  if (b.over) return;
  b.over = "win";
  gainLoot(b);
  push(b, `${b.enemy.def.name} повержен! (+${enemyXpFor(b)} опыта)`, "sys");
}

/** Приёмы: что кончается вместе с ходом героя и ходом врага. */
function endTurnTechniques(b: BattleState) {
  if (b.queue[b.idx] === "p") {
    const st = b.p.statuses;
    if ((st.fencingTurns ?? 0) > 0) st.fencingTurns = (st.fencingTurns ?? 0) - 1;
    st.halfDmg = 0;
    st.gripTurn = 0;
    st.turnActs = 0;
    st.turnDealt = 0;
    if ((st.bubbleTurns ?? 0) > 0) {
      st.bubbleTurns = (st.bubbleTurns ?? 0) - 1;
      if (st.bubbleTurns === 0) endBubble(b);
    }
    if ((st.bloodOathTurns ?? 0) > 0) st.bloodOathTurns = (st.bloodOathTurns ?? 0) - 1;
    if ((st.bloodVeilTurns ?? 0) > 0) {
      st.bloodVeilTurns = (st.bloodVeilTurns ?? 0) - 1;
      if (st.bloodVeilTurns === 0) endBloodVeil(b);
    }
    if ((st.throwPending ?? 0) > 0) {
      st.throwPending = 0;
      b.enemy.statuses.throwDown = 1;
      push(b, `${b.enemy.def.name} не уходит в защиту до конца своего хода: его удары вдвое слабее.`, "p");
    }
  } else if (b.queue[b.idx] === "e") {
    const es = b.enemy.statuses;
    es.throwDown = 0;
    es.feint = 0;
    if ((es.echoDue ?? 0) > 0) {
      const amount = es.echoDue ?? 0;
      es.echoDue = 0;
      if (b.enemy.hp > 0) hitEnemy(b, amount, "phys", " [Эхо]", false);
      finishIfEnemyDead(b);
    }
  }
}

function advance(b: BattleState) {
  if (b.over) return;
  endTurnTechniques(b);
  endTurnDurations(b);
  if (b.over) return;
  /* Счётчики хода героя начинаются заново, когда очередь уходит дальше. */
  b.p.turnConsumables = 0;
  b.p.turnScrolls = 0;
  b.p.turnPouch = 0;
  //.Печати живут ровно один ход игрока: снимаются после его действия.
  if (b.queue[b.idx] === "p") {
    b.p.statuses.sealSkills = Math.max(0, b.p.statuses.sealSkills - 1);
    b.p.statuses.sealAttack = Math.max(0, b.p.statuses.sealAttack - 1);
  }
  const idx = b.idx + 1;
  if (idx >= b.queue.length) {
    /* конец раунда */
    if (b.enemy.passive?.id === "regen" && !raceCannotHeal(b.enemy.def.race) && b.enemy.hp > 0 && b.enemy.hp < b.enemy.maxHp) {
      const heal = healEnemy(b, 4);
      push(b, `${b.enemy.def.name} затягивает раны (+${heal} ОЗ).`, "e");
    }
    const eRegen = eEffect(b, "regen");
    if (eRegen > 0 && !raceCannotHeal(b.enemy.def.race) && b.enemy.hp > 0 && b.enemy.hp < b.enemy.maxHp) {
      const heal = healEnemy(b, eRegen);
      push(b, `Эффект противника затягивает раны (+${heal} ОЗ).`, "e");
    }

    shineRoundTick(b);
    /* Ярость дракона: лечится в конце своего хода и держится три раунда. */
    if (b.enemy.fury > 0 && b.enemy.hp > 0) {
      const heal = healEnemy(b, Math.round(b.enemy.maxHp * 0.1));
      if (heal > 0) push(b, `Ярость дракона затягивает раны (+${heal} ОЗ).`, "e");
      b.enemy.fury -= 1;
      if (b.enemy.fury === 0) push(b, `${b.enemy.def.name} выдыхается: ярость угасла.`, "sys");
    }

    const regen = (hasPassive(b, "iron_will") ? 3 : 0) + rarePower(b, "regen", "heal") +
      effectPower(b, "regen") +
      (hasPassive(b, "arch_bulwark_5") ? 3 + Math.floor(playerArmorNow(b) / 10) : 0) +
      passivePower(b, "bulwark_wall", "regen") +
      (hasPassive(b, "arch_barbarian_10") ? Math.round(b.p.maxHp * 0.01 * Math.min(10, Math.floor(missingHpRatio(b) * 10))) : 0) +
      (b.p.statuses.ironTonic > 0 ? 4 : 0) +
      (b.p.statuses.regenPotion > 0 ? 5 : 0);
    if (regen > 0 && b.p.hp > 0) {
      const healed = healPlayer(b, regen);
      if (healed > 0) push(b, `Регенерация: +${healed} здоровья.`, "p");
    }

    const prevRage = b.p.statuses.rage;
    if (b.p.statuses.fearImmune > 0) b.p.statuses.fearImmune -= 1;

    /* Гниение: слои держатся два раунда, потом броня возвращается. */
    if ((b.p.statuses.rotRounds ?? 0) > 0) {
      b.p.statuses.rotRounds = (b.p.statuses.rotRounds ?? 0) - 1;
      if (b.p.statuses.rotRounds === 0 && (b.p.statuses.rot ?? 0) > 0) {
        b.p.statuses.rot = 0;
        push(b, "Гниение отступило: броня вернулась.", "sys");
      }
    }
    b.p.statuses.wither = Math.max(0, b.p.statuses.wither - 1);
    b.p.statuses.rage = Math.max(0, b.p.statuses.rage - 1);
    b.p.statuses.ironTonic = Math.max(0, b.p.statuses.ironTonic - 1);
    b.p.statuses.regenPotion = Math.max(0, b.p.statuses.regenPotion - 1);
    b.p.statuses.resistPotion = Math.max(0, b.p.statuses.resistPotion - 1);
    b.p.statuses.bloodRage = Math.max(0, b.p.statuses.bloodRage - 1);
    b.p.statuses.noHeal = Math.max(0, b.p.statuses.noHeal - 1);
    b.p.statuses.darkness = Math.max(0, b.p.statuses.darkness - 1);
    b.p.statuses.sealItems = Math.max(0, b.p.statuses.sealItems - 1);
    b.p.statuses.roarRounds = Math.max(0, (b.p.statuses.roarRounds ?? 0) - 1);
    b.p.statuses.beat = Math.max(0, b.p.statuses.beat - 1);
    b.p.statuses.weaken = Math.max(0, b.p.statuses.weaken - 1);
    b.p.statuses.coverRounds = Math.max(0, (b.p.statuses.coverRounds ?? 0) - 1);
    b.p.statuses.shatter = Math.max(0, b.p.statuses.shatter - 1);
    drainRoundTick(b);
    b.p.statuses.quickblade = Math.max(0, b.p.statuses.quickblade - 1);
    b.p.statuses.pactElixir = Math.max(0, b.p.statuses.pactElixir - 1);
    const guardedBefore = b.p.statuses.fullGuard > 0;
    b.p.statuses.fullGuard = Math.max(0, b.p.statuses.fullGuard - 1);
    /* Угасающий щит (Стихийный P5): когда защита кончается, враг горит; Жар угасания (P6) добавляет раунды. */
    if (guardedBefore && b.p.statuses.fullGuard === 0 && skOn(b, "element_p5") && b.enemy.hp > 0) {
      const burnRounds = skv(b, "element_p5", "rounds") + (skOn(b, "element_p6") ? skv(b, "element_p6", "rounds") : 0);
      applyEnemyStatus(b, "burn", burnRounds, skillDotTick("burn", b.p.level, b.enemy.maxHp));
      push(b, `Полная защита кончилась: ${b.enemy.def.name} горит.`, "p");
    }
    b.p.statuses.invulnerable = Math.max(0, b.p.statuses.invulnerable - 1);
    b.p.statuses.evadeTurn = Math.max(0, b.p.statuses.evadeTurn - 1);
    b.p.statuses.counterTurn = Math.max(0, b.p.statuses.counterTurn - 1);
    for (const k of IMMUNITY_EFFECTS) {
      const left = b.p.statuses.immune[k] ?? 0;
      if (left <= 0) continue;
      b.p.statuses.immune[k] = left - 1;
      if (left === 1) push(b, `Иммунитет: ${IMMUNITY_NAMES[k]} снова может накладываться.`, "sys");
    }
    for (const k of IMMUNITY_EFFECTS) {
      const rf = b.p.statuses.resistFx?.[k];
      if (!rf) continue;
      if (rf.rounds <= 1) delete b.p.statuses.resistFx![k];
      else b.p.statuses.resistFx![k] = { ...rf, rounds: rf.rounds - 1 };
    }
    for (const k of Object.keys(b.p.statuses.buffs ?? {}) as ("vamp" | "magic_vamp" | "sure_hit")[]) {
      const bf = b.p.statuses.buffs![k];
      if (!bf) continue;
      if (bf.rounds <= 1) delete b.p.statuses.buffs![k];
      else b.p.statuses.buffs![k] = { ...bf, rounds: bf.rounds - 1 };
    }

    if (b.p.statuses.rage === 0) b.p.statuses.rageStep = undefined;
    if (prevRage > 0 && b.p.statuses.rage === 0)
      push(b, "Ярость угасла: урон вернулся к обычному.", "sys");

    if (b.p.statuses.oilRounds > 0) {
      b.p.statuses.oilRounds -= 1;
      if (b.p.statuses.oilRounds === 0) {
        b.p.statuses.oilType = null;
        push(b, "Масло на клинке высохло.", "sys");
      }
    }
    b.enemy.statuses.wither = Math.max(0, b.enemy.statuses.wither - 1);
    b.enemy.statuses.sealMoves = Math.max(0, b.enemy.statuses.sealMoves - 1);
    b.enemy.statuses.breakExtra = 0;
    if ((b.enemy.statuses.vulnRounds ?? 0) > 0) {
      b.enemy.statuses.vulnRounds = (b.enemy.statuses.vulnRounds ?? 0) - 1;
      if (b.enemy.statuses.vulnRounds === 0) b.enemy.statuses.vulnPct = 0;
    }
    if ((b.enemy.statuses.beatRounds ?? 0) > 0) {
      b.enemy.statuses.beatRounds = (b.enemy.statuses.beatRounds ?? 0) - 1;
      if (b.enemy.statuses.beatRounds === 0) b.enemy.statuses.beatMult = 0;
    }
    if (b.enemy.depleted > 0) {
      b.enemy.depleted -= 1;
      if (b.enemy.depleted === 0) push(b, `Истощение спадает: ${b.enemy.def.name} снова чувствует свои эффекты.`, "e");
    }

    /* Приёмы: таймеры раунда героя. */
    if ((b.p.statuses.wallRounds ?? 0) > 0) {
      b.p.statuses.wallRounds = (b.p.statuses.wallRounds ?? 0) - 1;
      if (b.p.statuses.wallRounds === 0) push(b, "Стена: броня и стойкость вернулись к обычным.", "sys");
    }
    if ((b.p.statuses.prepRounds ?? 0) > 0) b.p.statuses.prepRounds = (b.p.statuses.prepRounds ?? 0) - 1;
    if ((b.p.statuses.rainRounds ?? 0) > 0) b.p.statuses.rainRounds = (b.p.statuses.rainRounds ?? 0) - 1;
    if ((b.p.statuses.counterTurns ?? 0) > 0) {
      b.p.statuses.counterTurns = (b.p.statuses.counterTurns ?? 0) - 1;
      if (b.p.statuses.counterTurns === 0) b.p.statuses.counterNext = 0;
    }
    if ((b.p.statuses.noEvade ?? 0) > 0) b.p.statuses.noEvade = (b.p.statuses.noEvade ?? 0) - 1;
    /* Приёмы: таймеры раунда врага. */
    if ((b.enemy.statuses.noEvade ?? 0) > 0) b.enemy.statuses.noEvade = (b.enemy.statuses.noEvade ?? 0) - 1;
    if ((b.enemy.statuses.shatterRounds ?? 0) > 0) b.enemy.statuses.shatterRounds = (b.enemy.statuses.shatterRounds ?? 0) - 1;
    if ((b.enemy.statuses.noGuard ?? 0) > 0) b.enemy.statuses.noGuard = (b.enemy.statuses.noGuard ?? 0) - 1;
    for (const k of Object.keys(b.p.techCds)) {
      if (b.p.techCds[k] <= 0) continue;
      b.p.techCds[k] -= 1;
      /* Тень за спиной: заряды возвращаются, когда кончается её перезарядка. */
      if (b.p.techCds[k] === 0 && techniqueById(b, k)?.effect === "shadow_behind") b.p.statuses.shadowCharges = 2;
    }
    for (const k of Object.keys(b.p.epicCds)) {
      if (b.p.epicCds[k] > 0) b.p.epicCds[k] -= 1;
    }
    for (const k of Object.keys(b.p.armorCds)) {
      if (b.p.armorCds[k] > 0) b.p.armorCds[k] -= 1;
    }

    /* Комбо Дуэлянта сгорает, если герой в этом раунде не ударил. Ветка «Серия» A — после 2 раундов без удара. */
    const comboIdle = b.round - (b.p.statuses.comboRound ?? 0);
    const comboGrace = 1;
    if (isDuelist(b) && comboStacks(b) > 0 && comboIdle >= comboGrace) {
      b.p.statuses.comboStacks = 0;
      push(b, "Комбо сгорело: в раунде не было ни одного удара.", "p");
    }

    b.round += 1;
    b.idx = 0;
    const hasteBonus = b.p.statuses.haste > 0 ? 1 : 0;
    const shadowAp = b.p.statuses.shadowStep;
    /* Дополнительных ходов не бывает больше трёх за раунд. */
    const berserkAp = berserkExtraAp(b);
    const extraAp = Math.min(MAX_EXTRA_AP, hasteBonus + shadowAp + berserkAp);
    const pAp = Math.max(1, b.p.ap + extraAp);
    const eAp = Math.max(1, b.enemy.ap);
    if (hasteBonus > 0) push(b, `Зелье скорости: в этом раунде у тебя +1 ход (осталось ${b.p.statuses.haste}).`, "p");
    if (shadowAp > 0) push(b, `Шаг в тень даёт +${shadowAp} ход в этом раунде.`, "p");
    if (berserkAp > 0) push(b, `Звериный ритм: +${berserkAp} ход в этом раунде.`, "p");
    b.p.statuses.shadowStep = 0;
    const prevHaste = b.p.statuses.haste;
    const prevStone = b.p.statuses.stone;
    b.p.statuses.haste = Math.max(0, b.p.statuses.haste - 1);
    b.p.statuses.stone = Math.max(0, b.p.statuses.stone - 1);
    if (prevHaste > 0 && b.p.statuses.haste === 0)
      push(b, "Действие зелья скорости закончилось: количество ходов вернулось к норме.", "sys");
    if (prevStone > 0 && b.p.statuses.stone === 0)
      push(b, "Каменная кожа осыпалась: входящий урон больше не снижен.", "sys");
    b.queue = buildQueue(slowedTurns(pAp, b.p.statuses.slow), eAp);
    b.p.statuses.slow = Math.max(0, b.p.statuses.slow - 1);
    push(b, `— Раунд ${b.round} —`, "sys");
    prepareRoundRules(b);

    if (b.enemy.hp <= 0 && !tryRevive(b)) {
      b.enemy.hp = 0;
      b.over = "win";
      gainLoot(b);
      return;
    }
    if (b.p.hp <= 0) {
      b.p.hp = 0;
      b.over = "lose";
      return;
    }
    beginTurn(b);
    return;
  }
  b.idx = idx;
  beginTurn(b);
}

const CREATED_SCROLLS = ["scroll_bolt", "scroll_heal", "scroll_frost", "scroll_terror"];
/* ═══════════  СОЗДАННОЕ В БОЮ И КОНЦЕНТРАЦИЯ  ═══════════ */

/** Созданное в бою кладётся в боевые копии и помечается, чтобы не перейти герою после боя. */
function addConjured(b: BattleState, id: string) {
  b.bag[id] = (b.bag[id] ?? 0) + 1;
  b.conjured[id] = (b.conjured[id] ?? 0) + 1;
}

/** Расход предмета: сначала тратится созданное в бою, поэтому личный запас не меняется. */
function spendBagItem(b: BattleState, id: string) {
  b.bag[id] = (b.bag[id] ?? 0) - 1;
  if (b.bag[id] <= 0) delete b.bag[id];
  const c = b.conjured[id] ?? 0;
  if (c > 0) {
    if (c === 1) delete b.conjured[id];
    else b.conjured[id] = c - 1;
  }
}

/** Рюкзак героя после боя (победа, побег, сохранение): без созданного в бою. Весь рюкзак остаётся в сохранении, в бою из него доступна только сумка. */
export function persistentBag(b: BattleState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(b.bag)) {
    const left = n - (b.conjured[id] ?? 0);
    if (left > 0) out[id] = left;
  }
  return out;
}

/**
 * Герой с состоянием боя, которое переживает бой: здоровье, выносливость, статусы и личная сумка.
 * Боевые эффекты (проклятие врага и прочие) не переносятся.
 */
export function heroAfterBattle(player: Player, b: BattleState): Player {
  return {
    ...player,
    hp: b.p.hp,
    stamina: b.p.stamina,
    bag: persistentBag(b),
    statuses: {
      wound: b.p.statuses.wound,
      curse: isBattleCurse(b.p.statuses.curse) ? 0 : b.p.statuses.curse,
      poison: b.p.statuses.poison,
      cursePower: isBattleCurse(b.p.statuses.curse) ? 0 : b.p.statuses.cursePower,
      chill: b.p.statuses.chill,
      fear: b.p.statuses.fear,
      wither: b.p.statuses.wither,
      burn: b.p.statuses.burn,
      woundTick: b.p.statuses.woundTick, poisonTick: b.p.statuses.poisonTick, burnTick: b.p.statuses.burnTick,
      chillTick: b.p.statuses.chillTick, curseTick: b.p.statuses.curseTick,
    },
  };
}

export const MAX_CONCENTRATION = 7;
/** Спец-приём архетипа открывается при этом порогу концентрации и тратит ровно столько же. */
export const SPECIAL_CONCENTRATION = 5;
/** Слово созидания создаёт 2 свитка. */
const SPECIAL_SCROLLS = 2;
const WARLOCK_HP_SHARE = 0.5;
/** Колдун: цена каждого приёма — доля макс. ОЗ героя. */
const PACT_HP_COST = 0.03;
/** Колдун: иссушение обычного приёма и спец-приёма (раунды); рубеж 10 добавляет +2. */
const PACT_DRAIN_ROUNDS = 2;
/** Колдун: тик иссушения — доля макс. ОЗ врага за раунд (как DRAIN_SHARE текущего иссушения). */
const PACT_DRAIN_SHARE = 0.06;
/**
 * «Кровавый путь»: цена приёма в долях ОЗ. У приёма без указанной цены — 5% макс. ОЗ (минимум ветки).
 * Клятва крови платит от текущего ОЗ, остальные — от макс.
 */
const BLOOD_TECH_COST: Record<string, { share: number; of: "max" | "current" }> = {
  blood_oath: { share: 0.25, of: "current" },
  blood_veil: { share: 0.05, of: "max" },
  pact_call: { share: 0.15, of: "max" },
};
const BLOOD_DEFAULT_COST = 0.05;

/** Цена приёма колдуна: доля и от чего считается. Отток пакта платит 5%, только если открыт узел «Отток пакта» «Кровавого пути». */
function pactBaseCost(
  ranks: Record<string, number> | undefined,
  techId: string,
): { share: number; of: "max" | "current" } {
  if (BLOOD_TECH_COST[techId]) return BLOOD_TECH_COST[techId];
  if (techId === "pact_drain" && (ranks?.blood_t2 ?? 0) > 0) return { share: BLOOD_DEFAULT_COST, of: "max" };
  return { share: PACT_HP_COST, of: "max" };
}
/** Цена приёма колдуна. Крепкий пакт (Живучесть P4) снижает долю на несколько п.п. макс. ОЗ. */
export function pactTechCost(
  ranks: Record<string, number> | undefined,
  techId: string,
): { share: number; of: "max" | "current" } {
  const price = pactBaseCost(ranks, techId);
  if ((ranks?.vitality_p4 ?? 0) <= 0) return price;
  return { share: Math.max(0, price.share - skillNum(ranks, "vitality_p4", "pp") / 100), of: price.of };
}

/** Концентрация спец-приёма: 5, а с «Коротким пактом» (колдун, узел blood_p7) — 4. */
export function specialConcentrationCost(
  archetype: ArchetypeId | null | undefined,
  ranks: Record<string, number> | undefined,
): number {
  return archetype === "warlock" && (ranks?.blood_p7 ?? 0) > 0 ? 4 : SPECIAL_CONCENTRATION;
}
/** Любой приём (оружия, эпический, брони) требует концентрации и тратит её на использование (−1). */
const TECHNIQUE_CONCENTRATION = 1;
/** Мощный удар тратит 1 концентрации и без неё недоступен: кнопка заблокирована, сервер отказывает. */
const RISKY_CONCENTRATION = 1;
/** Причина, по которой мощный удар сейчас недоступен (или null). */
export function riskyAttackBlock(b: BattleState): string | null {
  if (b.p.concentration >= RISKY_CONCENTRATION) return null;
  return `Мощный удар требует ${RISKY_CONCENTRATION} концентрации (сейчас ${b.p.concentration}).`;
}
function techniqueConcentrationMsg(b: BattleState): string {
  return `Приём требует ${TECHNIQUE_CONCENTRATION} концентрации (сейчас ${b.p.concentration}).`;
}

/** Концентрация за ход: мощная атака −1, обычная 0, безопасная +1, приём −1, расходник +1, защита +2. Только для хода героя, не для внутренних розыгрышей. */
/** Базовое изменение концентрации действием (без пассивов): то же, что применяет бой и что видит игрок в подсказке. */
export function concentrationDelta(type: PlayerAction["type"], kind: AttackKind = "normal"): number {
  if (type === "attack") return kind === "risky" ? -1 : kind === "safe" ? 1 : 0;
  if (type === "weapon_skill" || type === "epic_skill" || type === "armor_skill") return -1;
  if (type === "item") return 1;
  if (type === "guard") return 2;
  if (type === "archetype_skill") return -SPECIAL_CONCENTRATION;
  return 0;
}

function adjustConcentration(b: BattleState, type: PlayerAction["type"], kind: AttackKind = "normal") {
  /* Спец-приём тратит концентрацию сам, в своём case: здесь его не учитываем, иначе спишется дважды. */
  if (type === "archetype_skill") return;
  const before = b.p.concentration;
  /* Призыв пакта не тратит концентрацию: +3 к базовой −1 за приём дают +2. */
  const pactGain = type === "weapon_skill" ? (b.p.statuses.pactCallGain ?? 0) : 0;
  b.p.statuses.pactCallGain = 0;
  const delta = concentrationDelta(type, kind) + pactGain;
  if (delta === 0) return;
  b.p.concentration = Math.max(0, Math.min(MAX_CONCENTRATION, before + delta));
  const specialCost = specialConcentrationCost(b.p.archetype, b.p.skillRanks);
  if (before < specialCost && b.p.concentration >= specialCost && b.p.archetype) {
    push(b, `Концентрация ${b.p.concentration}/${MAX_CONCENTRATION}: спец-приём «${ARCHETYPES[b.p.archetype].special.name}» готов.`, "p");
  }
}

/** Причина, по которой спец-приём сейчас нельзя применить (или null). Концентрация не тратится при отказе. */
function archetypeSpecialBlock(b: BattleState): string | null {
  const arch = b.p.archetype;
  if (!arch) return "У тебя нет архетипа: спец-приём недоступен.";
  const specialCost = specialConcentrationCost(arch, b.p.skillRanks);
  if (b.p.concentration < specialCost) {
    return `Спец-приём открывается при концентрации ${specialCost} (сейчас ${b.p.concentration}).`;
  }
  if (b.p.statuses.sealSkills > 0) return "Печать забвения запрещает приёмы в этот ход.";
  if (arch === "barbarian" && b.p.hp >= b.p.maxHp) return "Кровавый расчёт нужен недостающее здоровье: концентрация не потрачена.";
  if (b.p.statuses.sealItems > 0) return "Немота запрещает спец-приём в этот ход.";
  return null;
}

/** Спец-приём архетипа. Вызывается только после archetypeSpecialBlock. */
function runArchetypeSpecial(b: BattleState, arch: ArchetypeId) {
  const sp = ARCHETYPES[arch].special;
  push(b, `«${sp.name}»: концентрация потрачена.`, "p");
  if (arch === "barbarian") {
    const missing = b.p.maxHp - b.p.hp;
    /* Звериный расчёт (P7): каждый стак Озлобления +10% к удару и кровотечение на 2 раунда. */
    const furyBonus = skOn(b, "berserk_p7") ? 1 + skc(b, "fury") * 0.1 : 1;
    const specialRaw = Math.max(1, Math.round(missing * furyBonus));
    const specialTag = ` [${sp.name}: недостающее здоровье ${missing}]`;
    /* Стихийный расчёт (Природа P7): удар стихией вместо физического. */
    if (skOn(b, "nature_p7")) elementalHit(b, specialRaw, specialTag, pickElements(1)[0], true);
    else hitEnemy(b, specialRaw, "phys", specialTag);
    if (skOn(b, "berserk_p7") && b.enemy.hp > 0) {
      applyEnemyStatus(b, "bleed", 2, skillDotTick("bleed", b.p.level, b.enemy.maxHp));
    }
    /* Тяжёлая плата (Великан P7): рана на героя и сломанная броня врага на 2 раунда. */
    if (skOn(b, "giant_p7")) {
      selfWound(b, 2);
      applyEnemyBreak(b, 0, 0.25, 2, "Тяжёлая плата");
    }
  } else if (arch === "bulwark") {
    b.p.guard = true;
    const armorNow = Math.max(1, Math.round(playerArmorNow(b)));
    /* Стена, P7: лечение вдвое больше от брони и шипы врагу (20% брони). */
    const wallSpec = skOn(b, "wall_p7");
    const heal = healPlayer(b, wallSpec ? armorNow * 2 : armorNow);
    /* Комбо-спец (Универсальный боец, P7): снимает по одному негативу за каждый разный тип действия сверх первого. */
    if (skOn(b, "fighter_p7")) {
      const cleanse = Math.max(0, comboKindsNow(b) - 1);
      const cleansed = cleanse > 0 ? clearHeroNegativesUpTo(b, cleanse) : 0;
      if (cleansed > 0) push(b, `Комбо-спец: снято негативов ${cleansed}.`, "p");
    }
    if (heal > 0) flash(b, "p", "heal", heal);
    b.p.statuses.bulwarkStrike = armorNow;
    push(b, `Стойка-щит: +${heal} здоровья; следующая атака получит +${armorNow} урона от брони.`, "p");
    if (wallSpec && b.enemy.hp > 0) hitEnemy(b, Math.max(1, Math.round(armorNow * 0.2)), "phys", ` [${sp.name}: шипы]`);
    /* Стойка света (Священный свет, P7): половина брони светом врагу. */
    if (skOn(b, "light_p7") && b.enemy.hp > 0) lightStrike(b, Math.max(1, Math.round(armorNow * 0.5)), ` [${sp.name}: свет]`, false);
  } else if (arch === "assassin") {
    const { d } = calcWeaponRoll(b, 1, 0, { forceCrit: true });
    const dealt = hitEnemy(b, d, "phys", ` [${sp.name}, КРИТ!]`);
    applyVamp(b, dealt, 0.2, "weapon");
    if (dealt > 0) oilOnHit(b, dealt);
    weaponHitEffects(b);
    unseenOnCrit(b, true);
    /* Токсичный клинок (Мастер ядов, P7): яд на врага на 3 раунда. */
    if (skOn(b, "toxin_p7") && b.enemy.hp > 0) applyEnemyStatus(b, "poison", toxinRounds(b, 3), skillDotTick("poison", b.p.level, b.enemy.maxHp));
    /* Охота во тьме (Скрытый убийца, P7): +20% макс. выносливости. */
    if (skOn(b, "unseen_p7")) {
      const gain = Math.min(b.p.staminaMax - b.p.stamina, Math.round(b.p.staminaMax * 0.2));
      if (gain > 0) {
        b.p.stamina += gain;
        push(b, `Охота во тьме: +${gain} выносливости.`, "p");
      }
    }
    /* Тайник ассасина (Лазутчик, P7): метательный кинжал; расходники в этом ходу +25% урона. */
    if (skOn(b, "scout_p7")) {
      addConjured(b, "throwing_knife");
      sks(b, "stashTurn", 1);
      push(b, "Тайник ассасина: метательный кинжал; расходники в этом ходу +25% урона.", "p");
    }
  } else if (arch === "duelist") {
    duelistCounterVolley(b);
  } else if (arch === "warlock") {
    /* Жертвенный пакт: здоровье становится ровно половиной макс. ОЗ (поднимает и снижает). */
    b.p.hp = Math.max(1, Math.round(b.p.maxHp * WARLOCK_HP_SHARE));
    push(b, `Жертвенный пакт: здоровье ${b.p.hp}/${b.p.maxHp}.`, "p");
    /* P7 веток: Тёмный отпечаток — проклятие и обморожение врагу на 2 раунда; Живучесть — +5% макс. ОЗ. */
    if (skOn(b, "brand_p7") && b.enemy.hp > 0) {
      archCurseEnemy(b, 2);
      warlockChillEnemy(b, 2);
      push(b, `Жертвенный пакт: ${b.enemy.def.name} проклят и обморожен.`, "p");
    }
    if (skOn(b, "vitality_p7")) {
      const heal = healPlayer(b, Math.max(1, Math.round(b.p.maxHp * 0.05)));
      if (heal > 0) push(b, `Жертвенный пакт: +${heal} здоровья.`, "p");
    }
  } else if (arch === "archmage") {
    const created = createScrolls(b, SPECIAL_SCROLLS);
    push(b, `Слово созидания создаёт свитки: ${created.join(", ")}.`, "p");
    /* Свод (P7): применяются оба свитка; иначе — один. */
    if (skOn(b, "scholar_p7")) {
      for (const name of created) castCreatedScroll(b, name);
    } else if (created.length > 0) {
      castCreatedScroll(b, created[0]);
    }
    if (b.enemy.hp > 0) {
      if (skOn(b, "forbidden_p7")) {
        /* Запрет (P7): на враге проклятие и обморожение на 3 раунда; на герое кровотечение на 2 раунда. */
        archCurseEnemy(b, 3);
        archChillEnemy(b, 3);
        selfWound(b, 2);
        push(b, `Слово созидания: ${b.enemy.def.name} проклят и скован холодом на 3 раунда; на тебе кровотечение на 2 раунда.`, "p");
      } else if (skOn(b, "element_p7")) {
        /* Стихия (P7): горение и обморожение на 3 раунда вместо одного. */
        archBurnEnemy(b, 3);
        archChillEnemy(b, 3);
        push(b, `Слово созидания: ${b.enemy.def.name} горит и скован холодом на 3 раунда.`, "p");
      } else {
        /* Слово созидания сразу накладывает на врага горение или обморожение на 3 раунда (случайно). */
        const kind = Math.random() < 0.5 ? "burn" : "chill";
        const dot = magicDot(b, kind, 3, skillDotTick(kind, b.p.level, b.enemy.maxHp));
        applyEnemyStatus(b, kind, dot.rounds, dot.tick);
        push(b, `Слово созидания: ${b.enemy.def.name} ${kind === "burn" ? "горит" : "скован холодом"} на 3 раунда.`, "p");
      }
    }
  }
}

/** Ответный залп: контратака по врагу, затем раскол брони −3 на 2 раунда. */
function duelistCounterVolley(b: BattleState, repeat = false) {
  const { d, crit } = calcWeaponRoll(b, 0.6, 0, { counter: true });
  const dealt = duelistCounterHit(b, Math.round(d * counterDamageMult(b)), ` [Ответный залп]${critTag(crit)}`);
  comboOnCounter(b, dealt);
  duelistCounterFx(b, dealt);
  applyEnemyBreak(b, 3, 0, 2, "Ответный залп");
  /* P7 каждой ветки: Охотник — ловушка; Артист — случайный эффект и повтор при трёх типах; Мастер — перехват. */
  if (skOn(b, "hunter_p7")) setTrap(b);
  if (skOn(b, "artist_p7") && b.enemy.hp > 0) {
    duelistRandomEffect(b);
    if (!repeat && comboKindsNow(b) >= 3 && b.enemy.hp > 0) duelistCounterVolley(b, true);
  }
  if (skOn(b, "duel_master_p7") && b.p.hp > 0) duelistIntercept(b);
}

/**
 * Архимаг: горение и обморожение от приёмов и свитков.
 * Единение стихий (рубеж 5): тик не меняется, проки идут отдельно (archmageProc). Запретный канон: +1 раунд.
 * Абсолютное знание (рубеж 10): горение и обморожение держатся до конца боя. Пожар B: горение от свитка +1 за каждый свиток в бою (до 5).
 */
function magicDot(b: BattleState, kind: "burn" | "chill", rounds: number, tick: number): { rounds: number; tick: number } {
  let r = rounds + (hasGearPassive(b, "archmage_library") ? passivePower(b, "archmage_library", "round") : 0);
  let t = tick;
  if ((kind === "burn" || kind === "chill") && hasPassive(b, "arch_archmage_10")) r = BURN_UNTIL_END;
  return { rounds: r, tick: t };
}
function createScrolls(b: BattleState, count: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const id = pick(CREATED_SCROLLS);
    /* Лишний свиток (дерево): каждый N-й созданный в бою свиток создаётся дважды. */
    const every = skOn(b, "scholar_p5") ? skv(b, "scholar_p5", "every") : 0;
    const copies = every > 0 && ((b.scrollsMade ?? 0) + 1) % every === 0 ? 2 : 1;
    for (let c = 0; c < copies; c++) {
      addConjured(b, id);
      b.scrollsMade = (b.scrollsMade ?? 0) + 1;
      if (copies > 1) sks(b, "extraTriggered", 1);
      /* Барьерный слой (Ученый P2): каждый созданный свиток даёт барьер; Щитовой отзвук (N2) иногда удваивает его. */
      if (skOn(b, "scholar_p2")) {
        const gain = skv(b, "scholar_p2", "barrier");
        const doubled = skOn(b, "scholar_n2") && Math.random() < skv(b, "scholar_n2", "chance") / 100;
        b.p.barrier = (b.p.barrier ?? 0) + (doubled ? gain * 2 : gain);
        b.p.barrierMax = Math.max(b.p.barrierMax ?? 0, b.p.barrier);
      }
      out.push(ITEMS[id]?.name ?? id);
    }
  }
  return out;
}
/** Применение созданного свитка. Запретный канон: 15% без траты. opts — бонусы приёмов: сила и множитель. */
function castCreatedScroll(b: BattleState, name: string, opts: { mult?: number; power?: number } = {}) {
  const id = CREATED_SCROLLS.find((x) => ITEMS[x]?.name === name);
  if (!id || !b.bag[id]) return;
  const def = ITEMS[id];
  const reapply = hasGearPassive(b, "archmage_library") && Math.random() < passivePower(b, "archmage_library", "reapply") / 100;
  if (reapply) push(b, `Запретный канон: свиток «${def.name}» применяется ещё раз без траты.`, "p");
  const times = 1 + (reapply ? 1 : 0);
  for (let i = 0; i < times; i++) resolveCreatedScroll(b, def, opts);
  spendBagItem(b, id);
}
function resolveCreatedScroll(b: BattleState, def: ItemDef, opts: { mult?: number; power?: number } = {}) {
  const power = consumablePower(def, scaleStatsNow(b)) + (opts.power ?? 0);
  const mult = consumableDamageMult(b, def) * (opts.mult ?? 1);
  if (def.use?.type === "heal") {
    const amt = healPlayer(b, Math.round(power * mult));
    push(b, `${def.name} сразу применяется: +${amt} здоровья.`, "p");
  } else if (def.use?.type === "chill") {
    const dealt = elementalHit(b, Math.round(power * mult), ` [${def.name}, сотворён]`, def.use?.element ?? "ice");
    const chill = magicDot(b, "chill", 3, dotBaseTick("chill", b.p.level));
    applyEnemyStatus(b, "chill", chill.rounds, chill.tick);
    applyVamp(b, dealt, 0, "scroll", "magic");
  } else if (def.use?.type === "terror") {
    b.enemy.forceGuard = Math.max(b.enemy.forceGuard, 2);
    push(b, `${def.name} сразу применяется: враг держит защиту.`, "p");
  } else {
    const dealt = elementalHit(b, Math.round(power * mult), ` [${def.name}, сотворён]`, def.use?.element);
    applyVamp(b, dealt, 0, "scroll", "magic");
  }
}
function consumableDamageMult(b: BattleState, def: { kind: string; use?: { type: string } }) {
  const isScroll = def.kind === "scroll";
  const cs = scaleStatsNow(b);
  const spellPowerMult = (hasPassive(b, "resonance") ? 1.4 : 1) * (1 + legPower(b, "archmage_blood", "spellDamage") / 100);
  let m = isScroll ? spellPowerMult : 1;
  if (isScroll) {
    m *= 1 + ((cs.int * effectPower(b, "wisdom")) / 100) * weakMult(b) + effectPower(b, "scroll_damage") / 100;
  } else if (def.use?.type !== "heal" && def.use?.type !== "cleanse") {
    m *= 1 + ((cs.agi * effectPower(b, "precision")) / 100) * weakMult(b) + effectPower(b, "consumable_damage") / 100;
  }
  const debuffs = enemyDebuffCount(b);
  m *= 1 + (effectPower(b, "debuff_damage") / 100) * Math.min(4, debuffs);
  return m;
}
function consumablePowerWithGear(b: BattleState, def: ItemDef) {
  return consumablePower(def, scaleStatsNow(b));
}

/** Приём брони: урон и лечение от характеристики приёма, эффекты — из его данных. */
function applyArmorSkill(b: BattleState, sk: ArmorSkillView) {
  const st = b.p.stats[sk.scaleStat];
  if (sk.dmg && b.enemy.hp > 0) {
    const raw = sk.dmg.base + sk.dmg.stat * st * weakMult(b) + (sk.dmg.armor ?? 0) * b.p.armor;
    const kind = techniqueHitKind({ magic: sk.dmg.magic });
    const amount = Math.max(1, Math.round(raw));
    const dealt = sk.dmg.element ? elementalHit(b, amount, ` [${sk.name}]`, sk.dmg.element) : hitEnemy(b, amount, kind, ` [${sk.name}]`);
    applyVamp(b, dealt, 0, "skill", kind);
  }
  if (sk.heal) {
    const heal = healPlayer(b, Math.max(1, Math.round(sk.heal.base + sk.heal.stat * st)));
    flash(b, "p", "heal", heal);
    push(b, `${sk.name}: +${heal} здоровья.`, "p");
  }
  const e = sk.enemy ?? {};
  if (e.stun && b.enemy.hp > 0 && !bossResists(b)) {
    b.enemy.statuses.stunAp = Math.min(2, b.enemy.statuses.stunAp + e.stun);
    push(b, `${b.enemy.def.name} теряет ${e.stun} ход (${sk.name}).`, "p");
  }
  if (e.bleed && b.enemy.hp > 0) applyEnemyStatus(b, "bleed", e.bleed, skillDotTick("bleed", b.p.level, b.enemy.maxHp));
  if (e.poison && b.enemy.hp > 0) applyEnemyStatus(b, "poison", e.poison, skillDotTick("poison", b.p.level, b.enemy.maxHp));
  if (e.chill && b.enemy.hp > 0) {
    const chill = magicDot(b, "chill", e.chill, skillDotTick("chill", b.p.level, b.enemy.maxHp));
    applyEnemyStatus(b, "chill", chill.rounds, chill.tick);
  }

  const s = sk.self ?? {};
  if (s.guard) b.p.guard = true;
  if (s.cleanse) {
    b.p.statuses.wound = 0;
    b.p.statuses.woundStacks = 0;
    b.p.statuses.poison = 0;
    b.p.statuses.poisonStacks = 0;
  }
  if (s.fullGuard) b.p.statuses.fullGuard = Math.max(b.p.statuses.fullGuard, s.fullGuard);
  if (s.immune) {
    for (const k of IMMUNITY_EFFECTS) b.p.statuses.immune[k] = Math.max(b.p.statuses.immune[k] ?? 0, s.immune);
  }
  if (s.evadeTurn) b.p.statuses.evadeTurn = Math.max(b.p.statuses.evadeTurn, s.evadeTurn);
  if (s.counterTurn) b.p.statuses.counterTurn = Math.max(b.p.statuses.counterTurn, s.counterTurn);
  if (s.dodgeNext) b.p.statuses.dodgeNext += s.dodgeNext;
  if (s.shadowStep) b.p.statuses.shadowStep += s.shadowStep;
  if (s.smoke) b.p.statuses.smoke = Math.max(b.p.statuses.smoke, s.smoke);
  if (s.stone) b.p.statuses.stone = Math.max(b.p.statuses.stone, s.stone);
  if (s.rage) b.p.statuses.rage = Math.max(b.p.statuses.rage, s.rage);
  if (s.ironTonic) b.p.statuses.ironTonic = Math.max(b.p.statuses.ironTonic, s.ironTonic);
  push(b, `«${sk.name}»: ${armorSkillDesc(ARMOR_SKILLS[sk.id])}`, "p");
}

/**
 * Оглушение: ход героя пропускается целиком. Действие не тратится и не засчитывается,
 * очередь сразу уходит дальше. Экран вызывает это сам, без кнопки.
 */
export function skipStunnedTurn(b0: BattleState): BattleState {
  if (b0.over || b0.queue[b0.idx] !== "p" || b0.p.statuses.stunAp <= 0) return b0;
  const b = clone(b0);
  b.p.statuses.stunAp--;
  push(b, "Оглушение: ты пропускаешь этот ход.", "e");
  advance(b);
  return b;
}

/** Выносливость за обычную атаку: сумма ударов по рукам; без оружия — как лёгкое. */
/** Харчок тролля: пока яд держится, каждое действие героя с выносливостью стоит на 5 больше. */
export const SPIT_STAMINA_EXTRA = 5;
export function spitSurcharge(b: BattleState, cost: number): number {
  return cost > 0 && (b.p.statuses.spit ?? 0) > 0 ? cost + SPIT_STAMINA_EXTRA : cost;
}

export function attackStaminaCost(b: BattleState): number {
  const hands = b.p.hands ?? [];
  if (!hands.length) return spitSurcharge(b, STAMINA_UNARMED);
  return spitSurcharge(b, hands.reduce((sum, h) => sum + h.cost, 0));
}

/** Приём: вес сильнейшего оружия (по среднему урону) + добавка. */
export function techniqueStaminaCost(b: BattleState, ws: WeaponSkillDef | null = b.p.weaponSkill): number {
  /* Второе дыхание стоит фиксированно, остальные приёмы — по весу оружия. */
  if (ws?.effect === "second_wind") return spitSurcharge(b, SECOND_WIND_COST);
  const hands = b.p.hands ?? [];
  const base = hands.length ? hands.reduce((best, h) => (h.power > best.power ? h : best)).cost : STAMINA_UNARMED;
  return spitSurcharge(b, base + STAMINA_TECHNIQUE_EXTRA);
}

/** Выносливость, которую тратит действие. Спец-приём архетипа, побег и конец хода — бесплатны. */
export function actionStaminaCost(b: BattleState, a: PlayerAction): number {
  return comboStaminaDiscount(b, a, actionStaminaCostBase(b, a));
}
/** Быстрая смена (P3): первое новое действие в ходу дешевле. Подхват (N2): приём после другого типа дешевле. */
function comboStaminaDiscount(b: BattleState, a: PlayerAction, cost: number): number {
  const kind = comboKindOf(a);
  if (cost <= 0 || !kind) return cost;
  const mask = skc(b, "comboMask");
  let pct = 0;
  if (skOn(b, "fighter_p3") && !(mask & kind) && popcountKinds(mask) === 1) pct += skv(b, "fighter_p3", "pct");
  const last = skc(b, "comboLast");
  if (skOn(b, "fighter_n2") && kind === COMBO_KIND_TECH && last !== 0 && last !== COMBO_KIND_TECH) pct += skv(b, "fighter_n2", "pct");
  return pct > 0 ? Math.max(1, Math.round((cost * (100 - pct)) / 100)) : cost;
}
function actionStaminaCostBase(b: BattleState, a: PlayerAction): number {
  switch (a.type) {
    case "attack":
      return attackStaminaCost(b);
    case "weapon_skill":
      return techniqueStaminaCost(b, techniqueById(b, a.id));
    case "epic_skill":
      return techniqueStaminaCost(b);
    case "armor_skill": {
      const sk = b.p.armorSkills.find((x) => x.id === a.id);
      return sk ? spitSurcharge(b, STAMINA_BY_WEIGHT[sk.gearClass] + STAMINA_TECHNIQUE_EXTRA) : 0;
    }
    case "guard":
      return spitSurcharge(b, STAMINA_GUARD);
    case "struggle":
      return spitSurcharge(b, STAMINA_STRUGGLE);
    case "item":
      return isFreePouchUse(b, a.id) ? 0 : scoutItemCost(b, spitSurcharge(b, STAMINA_BACKPACK));
    default:
      return 0;
  }
}

/**
 * Предмет доступен в бою: из сумки (зелье, свиток, расходник, бурдюк; факел — нет) или созданный в бою.
 * Остальное из рюкзака в бой не переходит.
 */
export function battleItemAvailable(b: BattleState, id: string): boolean {
  if ((b.bag[id] ?? 0) <= 0) return false;
  if ((b.conjured[id] ?? 0) > 0) return true;
  return b.pouch.includes(id) && usableFromPouchInBattle(id);
}

/** Личные копии предмета: всё, что есть в рюкзаке героя, без созданного в бою. */
export function personalCount(b: BattleState, id: string): number {
  return Math.max(0, (b.bag[id] ?? 0) - (b.conjured[id] ?? 0));
}

/** Бесплатно, если предмет из сумки и есть личная копия. Созданное в бою без личной копии стоит выносливость. */
export function isFreePouchUse(b: BattleState, id: string): boolean {
  return b.pouch.includes(id) && personalCount(b, id) > 0;
}

/** Ход продолжается, пока хватает выносливости хотя бы на одну платную трату или есть бесплатный предмет в сумке. */
function canKeepActing(b: BattleState): boolean {
  if (b.p.stamina >= STAMINA_MIN_PAID) return true;
  return b.pouch.some((id) => isFreePouchUse(b, id) && (b.bag[id] ?? 0) > 0 && usableFromPouchInBattle(id));
}

export function playerAct(b0: BattleState, a: PlayerAction): BattleState {
  if (b0.over || b0.queue[b0.idx] !== "p") return b0;
  if (a.type === "trap_pick") {
    const index = Math.max(0, Math.min(TRAP_KINDS.length - 1, Math.floor(a.index)));
    return { ...b0, p: { ...b0.p, skillState: { ...b0.p.skillState, trapPick: index } } };
  }
  const b = { ...b0, flashes: [] };
  if (b.p.statuses.stunAp > 0) return skipStunnedTurn(b);
  /* Кобольд-рудокоп: любое действие героя — шум, он злится и бьёт сильнее на свой уровень. */
  const noisy = b.enemy.def.id === "kobold" && b.enemy.hp > 0
    ? { ...b, enemy: { ...b.enemy, noise: (b.enemy.noise ?? 0) + 1 } }
    : b;
  return actInternal(noisy, a, true);
}

/** takeTurn=false — внутренний розыгрыш (бросок расходника приёмом дуэлянт): ход не тратится, концентрация не меняется. */
function actInternal(b0: BattleState, a: PlayerAction, takeTurn: boolean, repeat = false): BattleState {
  if (b0.over || b0.queue[b0.idx] !== "p") return b0;
  const b = clone(b0);
  /* Страх: защиту герой уже занял в начале хода (beginTurn). Пока страх держится,
     атаковать и применять приёмы нельзя; сумка, защита и побег доступны. */
  const fearTurn = b.p.statuses.fear > 0;

  const err = (msg: string) => {
    push(b, msg, "sys");
    return b;
  };

  if (fearTurn && a.type !== "item" && a.type !== "guard" && a.type !== "flee" && a.type !== "end_turn") {
    return err("Страх: атаковать и применять приёмы нельзя. Доступны сумка, защита, побег и конец хода.");
  }

  /* Выносливость: действие тратит её только в свой ход; списывается после успешного действия. */
  /* Опутан: кроме «выбраться» ничего нельзя. Пропуск хода — только когда выносливости на выход не хватает. */
  if (takeTurn && b.p.statuses.webbed && a.type !== "struggle" && !(a.type === "end_turn" && b.p.stamina < actionStaminaCost(b, { type: "struggle" }))) {
    return err("Паутина держит: можно только выбраться.");
  }
  const cost = takeTurn ? actionStaminaCost(b, a) : 0;
  if (cost > b.p.stamina) return err(`Не хватает выносливости: нужно ${cost}, осталось ${b.p.stamina}.`);
  let spent = cost;

  const spellPowerMult =
    (hasPassive(b, "resonance") ? 1.4 : 1) * (1 + legPower(b, "archmage_blood", "spellDamage") / 100);

  if (a.type === "attack" && b.p.statuses.sealAttack > 0) return err("Печать оков запрещает обычную атаку в этот ход.");
  if ((a.type === "weapon_skill" || a.type === "epic_skill" || a.type === "armor_skill") && b.p.statuses.sealSkills > 0) return err("Печать забвения запрещает приёмы в этот ход.");
  /* Пророк запоминает приём: повтор того же приёма подряд он предвидит. */
  if (takeTurn) {
    const skillKey =
      a.type === "weapon_skill" || a.type === "epic_skill" || a.type === "armor_skill" || a.type === "archetype_skill"
        ? `${a.type}:${(a as { id?: string }).id ?? ""}`
        : null;
    b.repeatSkill = skillKey !== null && skillKey === b.lastSkill;
    b.lastSkill = skillKey;
  }
  if (a.type === "item" && b.p.statuses.sealItems > 0 && ITEMS[a.id]?.kind === "scroll") return err("Немота запрещает свитки в этот ход.");
  if (a.type === "attack" && a.kind === "risky") {
    const block = riskyAttackBlock(b);
    if (block) return err(block);
  }
  /* Комбо: тип действия фиксируется после всех проверок, до розыгрыша урона. */
  if (takeTurn) comboCommit(b, a);

  switch (a.type) {
    case "attack": {
      /* Призрачный огонёк неосязаем: обычная атака проходит сквозь него, и бьёт его атака. Приёмы не проходят. */
      if (b.enemy.statuses.intangible) {
        ghostPassThrough(b);
        break;
      }
      heroAttackStart(b, undefined);
      bloodAttackCost(b);
      const firstStrike = !b.p.firstAttackDone && hasPassive(b, "arch_assassin_10");
      /* Каждое оружие в руках — отдельный удар: свой бросок, свой крит, свои эффекты. Кулаки — один удар. */
      /* Навыки архетипа: первое действие хода открывает Тяжёлый замах и Разгон; защита, стоявшая подряд, копит Упор. */
      const opening = skc(b, "turnStrikes") === 0;
      sks(b, "turnStrikes", skc(b, "turnStrikes") + 1);
      b.skillNoMiss = false;
      b.armorIgnore = 0;
      const strikes = (b.p.hands ?? []).length ? b.p.hands : [undefined];
      const kind: AttackKind = a.kind ?? "normal";
      /* Бросок с плеча (Лазутчик, P5): атака с шансом создаёт метательный кинжал. */
      if (skOn(b, "scout_p5") && Math.random() < skv(b, "scout_p5", "chance") / 100) {
        addConjured(b, "throwing_knife");
        push(b, "Бросок с плеча: в сумке появился метательный кинжал.", "p");
      }
      for (let i = 0; i < strikes.length && b.enemy.hp > 0; i++) {
        const hand = strikes[i];
        const label =
          (strikes.length > 1 && hand ? ` [${hand.name}]` : "") +
          (kind === "normal" ? "" : ` [${ATTACK_KIND_META[kind].name}]`);
        const acc = heroAccuracy(b, hand?.cls ?? "light", kind);
        const { d: rollD, crit } = calcWeaponRoll(b, 1, 0, { hand, kind, opening: opening && i === 0 });
        /* Клятва крови: атака +25%, пока длится (Кровавый путь). */
        const d = (b.p.statuses.bloodOathTurns ?? 0) > 0 ? Math.round(rollD * 1.25) : rollD;
        /* Бастион: после стойки следующая обычная атака получает броню стойки как прямой урон (один раз). */
        const strikeBonus = b.p.statuses.bulwarkStrike;
        b.p.statuses.bulwarkStrike = 0;
        /* Освящённый удар (Священный свет, P1): часть удара идёт светом; свет — ослепление и лечение. */
        const lightPart = lightSplitNow(b, d + strikeBonus);
        const physDealt = hitEnemy(
          b,
          d + strikeBonus - lightPart,
          archBasicKind(b),
          label + (crit ? " Критический удар!" : "") + (strikeBonus > 0 ? ` [Стойка: +${strikeBonus}]` : ""),
          true,
          undefined,
          acc,
        );
        const lightDealt = physDealt > 0 && lightPart > 0 && b.enemy.hp > 0 ? lightStrike(b, lightPart, label + " [Свет]", true) : 0;
        const dealt = physDealt + lightDealt;
        applyVamp(b, dealt, 0, "weapon");
        warlockAttackRiders(b, dealt);
        if (dealt > 0) oilOnHit(b, dealt);
        b.p.firstAttackDone = true;
        if (firstStrike && i === 0) firstStrikeStun(b);
        weaponHitEffects(b);
        unseenOnCrit(b, crit);
        if (crit && hasPassive(b, "arch_assassin_10")) {
          const heal = healPlayer(b, Math.max(1, Math.round(dealt * 0.15)));
          if (heal > 0) push(b, `Тень смерти: крит возвращает +${heal} здоровья.`, "p");
        }
        const stunChance = combatChance(b.p.chanceLayers.stun, [
          effectPower(b, "stun_chance") / 100,
          passivePower(b, "heavy_blow", "stun") / 100,
          passivePower(b, "barbarian_rage", "stun") / 100,
          hasPassive(b, "arch_barbarian_10") ? 0.15 : 0,
        ]);
        if (b.enemy.hp > 0 && stunChance > 0 && Math.random() < stunChance && !bossResists(b)) {
          b.enemy.statuses.stunAp = Math.min(2, b.enemy.statuses.stunAp + 1);
          push(b, `${b.enemy.def.name} оглушён и потеряет 1 ход в следующем раунде!`, "p");
        }
      }
      /* Атака отмечается для пассивов: Разгон (прошлый ход) и Выжидание (прошлый раунд). */
      sks(b, "turnAttacked", 1);
      sks(b, "lastAttack", b.round);
      /* Абсолютное знание (рубеж 10): обычная атака сокращает перезарядку одного приёма на 1 раунд. */
      if (hasPassive(b, "arch_archmage_10")) reduceOneTechniqueCooldown(b);
      b.skillNoMiss = false;
      b.armorIgnore = 0;
      bloodAttackRiders(b);
      berserkAttackRiders(b);
      wallAttackRiders(b);
      giantAttackRiders(b);
      natureAttackRiders(b);
      break;
    }

    case "weapon_skill": {
      const ws = techniqueById(b, a.id);
      if (!ws) return err(a.id ? "Этого приёма нет у героя." : "У этого оружия нет особого приёма.");
      if (b.p.concentration < TECHNIQUE_CONCENTRATION) return err(techniqueConcentrationMsg(b));
      const cd = techCdOf(b, ws.id);
      if (cd > 0) return err(`Приём «${ws.name}» перезаряжается ещё ${cd} р.`);
      if (ws.effect === "shadow_behind") {
        if ((b.p.statuses.turnActs ?? 0) > 0) return err("Тень за спиной работает только первым действием хода.");
        if ((b.p.statuses.shadowCharges ?? 2) <= 0) return err("Тень за спиной: заряды ещё восстанавливаются.");
      }
      if (ws.effect === "repeat_last" && !b.lastRepeat) return err("Повторять пока нечего: ни приёма, ни свитка ещё не было.");
      const req = Math.max(1, ws.intReq - b.p.intDiscount);
      if (b.p.stats.int < req) return err(`Для приёма «${ws.name}» требуется ИНТ ${req}.`);

      /* Повторение: розыгрыш последнего приёма или свитка; своей стоимости у повтора нет, перезарядка повтора не мешает. */
      if (ws.effect === "repeat_last") {
        const last = b.lastRepeat;
        if (!last) return err("Повторять пока нечего.");
        /* Свиток повторяется без сумки, но его условия действуют: Немота и нужный ИНТ. Отказ — без траты и перезарядки. */
        if (last.kind === "item") {
          const lastDef = ITEMS[last.id];
          if (!lastDef?.use) return err("Повторять пока нечего: последний свиток не читается.");
          if (b.p.statuses.sealItems > 0) return err("Немота запрещает свитки в этот ход.");
          const lastReq = consumableIntReq(lastDef, b.p.intDiscount);
          if (b.p.stats.int < lastReq) return err(`Для «${lastDef.name}» нужен Интеллект ${lastReq}.`);
        }
        const savedSkill = b.p.weaponSkill;
        if (last.kind === "tech") {
          setTechCd(b, last.ws.id, 0);
          b.p.weaponSkill = last.ws;
        }
        const repeated = actInternal(b, last.kind === "tech" ? { type: "weapon_skill" } : { type: "item", id: last.id }, false, true);
        Object.assign(b, repeated);
        b.p.weaponSkill = savedSkill;
        push(b, `Повторение: ${last.kind === "tech" ? last.ws.name : (ITEMS[last.id]?.name ?? last.id)}.`, "p");
        setTechCd(b, ws.id, ws.cooldown);
        break;
      }
      /* Слабость не приговор: снимает свои негативные эффекты, за каждый +25 урона в этом ударе. */
      const cleared = ws.effect === "no_verdict" ? clearHeroNegatives(b) : 0;
      /* Воронка: плюс СИЛ × М(СИЛ). */
      const funnelBonus = ws.effect === "funnel" ? b.p.stats.str * Math.min(TECHNIQUE_STAT_CAP, b.p.stats.str) : 0;
      const bonus = techniqueBonusNow(b, ws) + cleared * 25 + funnelBonus;
      const eff = ws.effect;
      /* Навыки архетипа: первое действие хода и стаки, которые приём тратит, считаем до ударов. */
      const opening = skc(b, "turnStrikes") === 0;
      sks(b, "turnStrikes", skc(b, "turnStrikes") + 1);
      /* Кровавый вихрь (T4): Озлобление сразу до максимума; Яростный размах (T1) тратит стаки. */
      const vortexFill = eff === "berserk_vortex" && skOn(b, "berserk_t4");
      if (vortexFill) sks(b, "fury", BERSERK_FURY_MAX);
      const furyBefore = ((ws.id === "rage_sweep" && skOn(b, "berserk_t1")) || vortexFill) ? skc(b, "fury") : 0;
      /* Стихийный удар тратит заряды стихий по +3%, приёмы Озлобления — по +4%. */
      const chargeBefore = ws.id === "nature_strike" ? skc(b, "charge") : 0;
      const furyMult = 1 + (furyBefore * BERSERK_FURY_PER_STACK + chargeBefore * NATURE_CHARGE_PER_STACK) / 100;
      if (b.p.statuses.sealItems > 0 && techniqueHitKind({ magic: ws.magic, effect: eff }) === "magic") return err("Немота запрещает магические приёмы в этот ход.");
      if (eff === "dagger_volley" || eff === "precise_throw") {
        if (!battleItemAvailable(b, "throwing_knife")) return err("Нужен метательный кинжал в сумке или созданный в бою.");
      }
      const trueDamage = eff === "pierce" || eff === "chill" || eff === "leech" || eff === "skill_leech" || eff === "life_thread" || eff === "life_harvest";
      const hits = DUEL_TECH_HITS[eff ?? ""] ?? COMBO_TECH_HITS[eff ?? ""] ?? (eff === "double_attack" ? scaleIntegerByLevel(2, ws.level ?? 1) : eff === "double_cut" || eff === "berserk_vortex" || eff === "elemental_pair" ? 2 : NO_ATTACK_EFFECTS.has(eff ?? "") ? 0 : eff === "execution_dark" && b.enemy.hp < b.enemy.maxHp * 0.5 ? 2 : 1);
      /* Кровавый путь: Клятва крови даёт атаке +25% на 3 хода (включая этот приём); Призыв пакта — +2 концентрации (−1 за приём компенсирует adjustConcentration). */
      if (eff === "blood_oath") {
        b.p.statuses.bloodOathTurns = 3;
        push(b, "Клятва крови: атака +25% на 3 хода.", "p");
      }
      if (eff === "pact_call") b.p.statuses.pactCallGain = 3;
      /* Казнь: при ОЗ врага ниже половины удар сильнее. Проверка до удара. */
      const executeNow = eff === "execute" && b.enemy.hp < b.enemy.maxHp * 0.5;
      /* Колдун: каждый приём платит 3% макс. ОЗ (не меньше 1). Плата не убивает: ОЗ не ниже 1. */
      const hpBeforePact = b.p.hp;
      if (b.p.archetype === "warlock") {
        const price = pactTechCost(b.p.skillRanks, ws.id);
        const cost = Math.max(1, Math.round((price.of === "current" ? b.p.hp : b.p.maxHp) * price.share));
        b.p.hp = Math.max(1, b.p.hp - cost);
        if (b.p.hp < hpBeforePact) push(b, `Плата пакта: −${hpBeforePact - b.p.hp} ОЗ.`, "p");
        bloodSkinBarrier(b, hpBeforePact - b.p.hp);
      }
      /* Цена знания (Запретный P1): приём магией платит долю макс. ОЗ (Тонкая плата N1 снижает). */
      if (skOn(b, "forbidden_p1") && techniqueHitKind({ magic: ws.magic, effect: eff }) === "magic") {
        archSelfCost(b, skv(b, "forbidden_p1", "pct") - (skOn(b, "forbidden_n1") ? skv(b, "forbidden_n1", "pct") : 0));
      }
      heroAttackStart(b, eff);
      /* Последний приём, который можно повторить (не сам Повтор). */
      b.lastRepeat = { kind: "tech", ws: { ...ws } };
      /* Тень за спиной: удар сквозь броню; заряд тратится, перезарядка — когда заряды кончились. */
      if (eff === "shadow_behind") {
        b.p.statuses.shadowCharges = (b.p.statuses.shadowCharges ?? 2) - 1;
        b.p.statuses.ignoreArmorNow = 1;
        if ((b.p.statuses.shadowCharges ?? 0) <= 0) setTechCd(b, ws.id, ws.cooldown);
      }
      /* Захват: без уклонения героя и врага на 2 раунда. */
      if (eff === "seize") {
        b.p.statuses.noEvade = 2;
        b.enemy.statuses.noEvade = 2;
      }
      /* Кувалда и Метеор: удар без промаха; у Кувалды промах всё равно даёт половину урона. */
      if (eff === "sledge" || eff === "meteor") b.skillNoMiss = true;
      let dealtTotal = 0;
      /* Кровавый путь: Отток пакта (T2) — часть урона магическая (P4 повышает), своего лечения нет; N2 — +% по иссушенному врагу. */
      const bloodDrain = ws.id === "pact_drain" && skOn(b, "blood_t2");
      const magicShare = bloodDrain ? 0.5 : 0;
      const drainedMult = skOn(b, "blood_n2") && (b.enemy.statuses.drainRounds ?? 0) > 0 ? 1 + skv(b, "blood_n2", "pct") / 100 : 1;
      /* Стихийные приёмы: стихия выбирается при ударе; Пробуждение бьёт двумя разными стихиями. */
      const elementList: DamageElement[] = eff === "elemental_pair" ? pickElements(2) : ELEMENTAL_EFFECTS.has(eff ?? "") ? pickElements(1) : [];
      const firstStrike = !b.p.firstAttackDone && hasPassive(b, "arch_assassin_10");
      for (let i = 0; i < hits; i++) {
        //.Multi-hit: каждый удар — отдельная обычная атака без бонуса приёма.
        const isMulti = eff === "double_attack" || eff === "berserk_vortex" || COMBO_TECH_HITS[eff ?? ""] !== undefined;
        /* Гарантированный крит: Метка смерти (первые 2 раунда), Удар из тени, Казнь во тьме. */
        const guaranteedCrit = eff === "shadow_strike" || eff === "execution_dark" || (eff === "guaranteed_crit" && b.round <= DEATH_MARK_ROUNDS);
        const rolled = calcWeaponRoll(b, 1, isMulti ? 0 : bonus, {
          skill: !isMulti,
          multi: isMulti,
          tech: ws.id,
          opening: opening && i === 0,
          forceCrit: !isMulti && guaranteedCrit,
        });
        const crit = rolled.crit;
        const halfAttack = eff === "sweep" || eff === "snake_lunge" || eff === "seize";
        const sledgeMiss = eff === "sledge" && !rollHeroHit(heroAccuracy(b, mainHandClass(b), "normal"), heroEvasion(b));
        /* Мастер ядов: кислотные приёмы +% (P2); Затаённый выпад удваивает урон при комбо из трёх разных действий. */
        const acidMult = (eff === "acid_spit" || eff === "deadly_cocktail") && skOn(b, "toxin_p2") ? 1 + skv(b, "toxin_p2", "pct") / 100 : 1;
        const lungeMult = eff === "veiled_lunge" && comboKindsNow(b) >= 3 ? 2 : 1;
        const oathMult = (b.p.statuses.bloodOathTurns ?? 0) > 0 ? 1.25 : 1;
        const d = Math.round(rolled.d * furyMult * drainedMult * oathMult * acidMult * lungeMult * (executeNow ? 1.5 : 1) * (halfAttack || sledgeMiss ? 0.5 : 1) * techniqueExtraMultNow(b, ws, chargeBefore) * duelistTechMult(b, eff));
        /* Пробивающие приёмы (пронзить, холод, высасывание) — магические удары, но вампиризм считают физическим. */
        const hitKind = techniqueHitKind({ magic: ws.magic, effect: eff });
        const tag = ` [Приём: ${ws.name}${crit ? ", КРИТ!" : ""}${hits > 1 ? ` ${i + 1}/${hits}` : ""}]`;
        let dealt: number;
        /* Магическая часть удара (Смертельный коктейль): вампиризм считается магическим. */
        let magicVamp = 0;
        if (isDuelist(b) && (eff === "final_act" || (eff === "cross_strike" && i === 1))) {
          /* Контрудар приёма: урон контратаки, эффекты контратаки (Финальный номер — гарантированный случайный эффект). */
          dealt = duelistCounterHit(b, Math.round(d * counterDamageMult(b)), tag);
          comboOnCounter(b, dealt);
          duelistCounterFx(b, dealt);
          if (eff === "final_act" && b.enemy.hp > 0) duelistRandomEffect(b);
        } else if (bloodDrain) {
          /* Отток пакта: физическая часть проходит сквозь броню, магическая — отдельным ударом. */
          const magicPart = Math.round(d * magicShare);
          b.p.statuses.ignoreArmorNow = 1;
          dealt = hitEnemy(b, d - magicPart, "phys", tag, true);
          b.p.statuses.ignoreArmorNow = 0;
          if (magicPart > 0 && b.enemy.hp > 0) dealt += hitEnemy(b, magicPart, "magic", tag + " [магическая часть]", true);
        } else if (eff === "deadly_cocktail") {
          /* Смертельный коктейль (Мастер ядов, T4): половина урона магическая. */
          const magicPart = Math.round(d * 0.5);
          dealt = hitEnemy(b, d - magicPart, "phys", tag, true);
          if (magicPart > 0 && b.enemy.hp > 0) {
            magicVamp = hitEnemy(b, magicPart, "magic", tag + " [магическая часть]", true);
            dealt += magicVamp;
          }
        } else if (LIGHT_TECH_EFFECTS.has(eff ?? "")) {
          /* Световой приём: урон оружия светом (P2 — в множителе приёма). */
          dealt = lightStrike(b, d, tag, false);
        } else if (elementList.length > 0) {
          /* Стихийный удар: стихия этого удара; Вихрь ярости и Стихийный приём — множитель. */
          const element = elementList[i % elementList.length];
          dealt = elementalHit(b, Math.max(1, Math.round(d * elementalBonusNow(b))), tag, element, true);
          if (dealt > 0 && b.enemy.hp > 0 && skOn(b, "nature_n1")) natureWound(b, element);
        } else {
          dealt = hitEnemy(b, d, hitKind, tag, true);
        }
        dealtTotal += dealt;
      /* Коронный выход (Артист, T4): каждый удар даёт стак комбо и случайный эффект. */
      if (isDuelist(b) && eff === "grand_finale" && b.enemy.hp > 0) {
        addCombo(b);
        duelistRandomEffect(b);
      }
        applyVamp(b, dealt - magicVamp, 0, "weapon", trueDamage ? "phys" : hitKind);
        if (magicVamp > 0) applyVamp(b, magicVamp, 0, "weapon", "magic");
        unseenOnCrit(b, crit);
        if (dealt > 0) oilOnHit(b, dealt);
        if (crit && hasPassive(b, "arch_assassin_10")) {
          healPlayer(b, Math.max(1, Math.round(dealt * 0.15)));
        }
        if (isMulti) b.p.firstAttackDone = true;
        if (isMulti && b.enemy.hp > 0) {
          const stunChance = combatChance(b.p.chanceLayers.stun, [
            effectPower(b, "stun_chance") / 100,
            passivePower(b, "heavy_blow", "stun") / 100,
            passivePower(b, "barbarian_rage", "stun") / 100,
            hasPassive(b, "arch_barbarian_10") ? 0.15 : 0,
          ]);
          if (stunChance > 0 && Math.random() < stunChance && !bossResists(b)) {
            b.enemy.statuses.stunAp = Math.min(2, b.enemy.statuses.stunAp + 1);
            push(b, `${b.enemy.def.name} оглушён ударом ${i + 1}/${hits}!`, "p");
          }
        }
        if (b.enemy.hp <= 0) break;
      }
      b.p.firstAttackDone = true;
      b.skillNoMiss = false;
      b.p.statuses.ignoreArmorNow = 0;
      /* Приём тратит стаки: Размах оставляет часть озлобления, Метка тратит все чутьё, Приговор — шипы; Стихийный удар — заряды. */
      if (furyBefore > 0) sks(b, "fury", 0);
      if (chargeBefore > 0) sks(b, "charge", 0);
      if (ELEMENTAL_EFFECTS.has(eff ?? "")) gainNatureCharge(b);
      if (firstStrike) firstStrikeStun(b);

      /* Ответ бастиона включает Защиту (как у Стены). */
      if (ws.id === "bulwark_answer" || eff === "combo_double") b.p.guard = true;
      dealtTotal += techniqueDirectEffect(b, ws, executeNow);
      /* Эффекты узлов «Новый эффект» у приёмов: слабое место, сломанная броня, кровотечение, оглушение захвата. */
      /* Раздробление (Великан N2): приём сбивает броню врага. Сбивающий удар (Природа N2): снимает один положительный эффект врага. */
      if (hits > 0 && skOn(b, "giant_n2") && b.enemy.hp > 0) applyEnemyBreak(b, 0, 0.25, skv(b, "giant_n2", "rounds"), "Раздробление");
      if (hits > 0 && skOn(b, "nature_n2") && b.enemy.hp > 0 && Math.random() < skv(b, "nature_n2", "chance") / 100) applyDepletion(b, 0);
      /* Кровавый удар (N2): приём с уроном накладывает кровотечение. */
      if (skOn(b, "berserk_n2") && dealtTotal > 0 && b.enemy.hp > 0) {
        applyEnemyStatus(b, "bleed", skv(b, "berserk_n2", "rounds"), skillDotTick("bleed", b.p.level, b.enemy.maxHp));
      }

      /* Кислотный ожог (Мастер ядов, N2): кислотный удар снижает броню врага на 2 раунда. */
      if ((eff === "acid_spit" || eff === "deadly_cocktail") && dealtTotal > 0 && b.enemy.hp > 0 && skOn(b, "toxin_n2")) {
        applyEnemyBreak(b, skv(b, "toxin_n2", "armor"), 0, toxinRounds(b, 2), "Кислотный ожог");
      }
      if (eff === "bleed") {
        applyEnemyStatus(b, "bleed", techValue(ws, 3), skillDotTick("bleed", b.p.level, b.enemy.maxHp));
        push(b, `${b.enemy.def.name} истекает кровью (${b.enemy.statuses.bleed} раундов).`, "p");
      } else if (eff === "poison") {
        applyEnemyStatus(b, "poison", toxinRounds(b, techValue(ws, 3)), skillDotTick("poison", b.p.level, b.enemy.maxHp));
        push(b, `${b.enemy.def.name} отравлен на ${b.enemy.statuses.poison} раунда.`, "p");
      } else if (eff === "deadly_cocktail") {
        /* Смертельный коктейль (Мастер ядов, T4): яд на врага на 2 раунда. */
        if (b.enemy.hp > 0) applyEnemyStatus(b, "poison", toxinRounds(b, 2), skillDotTick("poison", b.p.level, b.enemy.maxHp));
      } else if (eff === "venom_fog") {
        /* Ядовитый туман (Мастер ядов, T3): яд на 3 раунда и −10 брони врага до конца боя (решение пользователя). */
        if (b.enemy.hp > 0) {
          applyEnemyStatus(b, "poison", toxinRounds(b, 3), skillDotTick("poison", b.p.level, b.enemy.maxHp));
          applyEnemyBreak(b, 10, 0, BATTLE_LONG_ROUNDS, "Ядовитый туман");
        }
      } else if (eff === "poison_knife") {
        /* Отравленный кинжал (Лазутчик, T1): кинжал создаётся и бросается; яд на 2 раунда. */
        addConjured(b, "throwing_knife");
        throwKnife(b, 1);
        if (b.enemy.hp > 0) applyEnemyStatus(b, "poison", itemRounds(b, 2, 2), scoutTick(b, dotBaseTick("poison", b.p.level)));
      } else if (eff === "dagger_volley") {
        /* Залп кинжалов (Лазутчик, T2): три броска подряд, каждый тратит кинжал. */
        for (let k = 0; k < 3 && b.enemy.hp > 0 && battleItemAvailable(b, "throwing_knife"); k++) throwKnife(b, 1);
      } else if (eff === "precise_throw") {
        /* Точный бросок (Лазутчик, T3): бросок с двойным уроном. */
        throwKnife(b, 2);
      } else if (eff === "blade_storm") {
        /* Град клинков (Лазутчик, T4): два кинжала создаются и бросаются. */
        addConjured(b, "throwing_knife");
        addConjured(b, "throwing_knife");
        throwKnife(b, 1);
        throwKnife(b, 1);
      } else if (eff === "guard") {
        b.p.guard = true;
        push(b, "Ответная стойка: ты в Защите до следующего хода.", "p");
      } else if (eff === "guard_wall") {
        b.p.guard = true;
        const wallArmor = techValue(ws, 4);
        b.p.statuses.tempArmor += wallArmor;
        push(b, `Стена щитов: Защита и +${wallArmor} брони до конца боя.`, "p");
      } else if (eff === "sunlight_enemy" || eff === "sacred_judgment") {
        /* Сияние на враге (T2, T4); Священный суд (T4) — ещё и на герое. */
        applyShine(b, true);
        if (eff === "sacred_judgment") applyShine(b, false);
      } else if (eff === "wall_shed") {
        /* Снятие груза (Стена, P3): защита; тратит долю накопленной брони и снимает негативы героя. */
        b.p.guard = true;
        const grown = skc(b, "wallGrow");
        const spent = Math.min(grown, Math.floor((grown * skv(b, "wall_p3", "pct")) / 100));
        sks(b, "wallGrow", grown - spent);
        const lifted = clearHeroNegativesUpTo(b, skv(b, "wall_p3", "neg"));
        push(b, `Снятие груза: защита; −${spent} накопленной брони, снято негативов: ${lifted}.`, "p");
      } else if (eff === "wall_unbreak") {
        /* Неприступная стена (Стена, T4): защита и барьер, равный броне, пока он не поглотит урон. */
        b.p.guard = true;
        const barrierAdd = playerArmorNow(b);
        b.p.barrier = (b.p.barrier ?? 0) + barrierAdd;
        push(b, `Неприступная стена: защита и барьер ${barrierAdd}.`, "p");
      } else if (eff === "giant_strike" || eff === "giant_weight") {
        /* Удар великана и Гнёт: рана на себя и сломанная броня врага на 2 раунда. */
        selfWound(b, 2);
        applyEnemyBreak(b, 0, 0.25, 2, "Сломанная броня");
      } else if (eff === "giant_heavy") {
        selfWeaken(b, 1);
      } else if (eff === "giant_stone") {
        b.p.guard = true;
        b.p.statuses.stoneRounds = 1;
        const stoneBarrier = Math.round(2 * Math.min(TECHNIQUE_STAT_CAP, b.p.stats.str));
        b.p.barrier = (b.p.barrier ?? 0) + stoneBarrier;
        push(b, `Каменная стойка: защита на 2 хода и барьер ${stoneBarrier}.`, "p");
        selfWeaken(b, 1);
      } else if (eff === "nature_cover") {
        const coverBarrier = Math.round(2 * Math.min(TECHNIQUE_STAT_CAP, b.p.stats.str));
        b.p.barrier = (b.p.barrier ?? 0) + coverBarrier;
        b.p.statuses.coverRounds = 2;
        push(b, `Лесной покров: барьер ${coverBarrier}, +20% сопротивления магии на 2 раунда.`, "p");
      } else if (eff === "chill") {
        const chill = magicDot(b, "chill", techValue(ws, 2), skillDotTick("chill", b.p.level, b.enemy.maxHp));
        applyEnemyStatus(b, "chill", chill.rounds, chill.tick);
        push(b, `${b.enemy.def.name} обморожен: лечение −50% и периодический урон (${b.enemy.statuses.chill} раунда).`, "p");
      } else if (eff === "sunder") {
        const breakAmount = techValue(ws, ws.id === "crushing_blow" ? 3 : 2);
        if (!bossResists(b)) {
          b.enemy.armor = Math.max(0, b.enemy.armor - breakAmount);
          push(b, `Броня противника расколота (−${breakAmount} брони, осталось ${b.enemy.armor}).`, "p");
        }
      } else if (eff === "stun") {
        const stunAp = techValue(ws, 1);
        if (!bossResists(b)) {
          b.enemy.statuses.stunAp = Math.min(4, b.enemy.statuses.stunAp + stunAp);
          push(b, `${b.enemy.def.name} оглушён и потеряет ${stunAp} ход в следующем раунде!`, "p");
        }
      } else if (eff === "counter_thrust") {
        /* Встречный выпад: если враг атаковал в прошлом раунде — контратака по нему. */
        if (b.p.statuses.incomingRound === b.round - 1 && b.enemy.hp > 0) {
          const { d: cd, crit: cc } = calcWeaponRoll(b, 0.6, 0, { counter: true });
          const dealt = hitEnemy(b, cd, "phys", ` [Встречный выпад]${critTag(cc)}`);
          comboOnCounter(b, dealt);
          push(b, "Встречный выпад: враг атаковал в прошлом раунде — ответный удар.", "p");
        }
      } else if (eff === "hunt_snare") {
        setTrap(b);
      } else if (eff === "trap_strike") {
        springTrap(b, "удар в западню");
      } else if (eff === "hunt_trap") {
        setTrap(b);
        springTrap(b, "охотничий капкан", b.enemy.hp < b.enemy.maxHp * 0.5 ? 2 : 1);
      } else if (eff === "split_blow") {
        applyEnemyBreak(b, 3, 0, 2, "Раскол");
      } else if (eff === "master_strike") {
        if (b.enemy.hp > 0) {
          const { d: cd, crit: cc } = calcWeaponRoll(b, 0.6, 0, { counter: true, forceCrit: true });
          const dealtC = duelistCounterHit(b, Math.round(cd * counterDamageMult(b)), ` [Удар мастера]${critTag(cc)}`);
          comboOnCounter(b, dealtC);
          duelistCounterFx(b, dealtC);
          applyEnemyBreak(b, 3, 0, 2, "Удар мастера");
        }
      } else if (eff === "curse_brand") {
        /* Печать: проклятие и холод на срок приёма (Глубокая печать — дольше); Обморожение может заставить врага пропустить ход. */
        const brandRounds = techValue(ws, 3);
        applyEnemyStatus(b, "curse", brandRounds, skillDotTick("curse", b.p.level, b.enemy.maxHp));
        applyEnemyStatus(b, "chill", brandRounds, skillDotTick("chill", b.p.level, b.enemy.maxHp));
        b.enemy.statuses.cursePower = 30;
        b.enemy.statuses.fear = Math.max(b.enemy.statuses.fear, statusRounds(b, techValue(ws, 1)));
        push(b, `${b.enemy.def.name} скован печатью проклятия: урон −30% и периодический магический урон.`, "p");
        if (b.enemy.hp > 0) brandFreezeRoll(b);
      } else if (eff === "full_guard") {
        const rounds = techValue(ws, 2);
        b.p.statuses.fullGuard = Math.max(b.p.statuses.fullGuard, rounds);
        push(b, `Слово защиты: полная защита от урона на ${rounds} хода.`, "p");
      } else if (eff === "buff_break") {
        /* Срок фиксирован: истощение держится ровно два хода, уровнем не растягивается. */
        const rounds = 2;
        if (!bossResists(b)) {
          applyDepletion(b);
          push(b, `Истощение ${b.enemy.def.name} на ${rounds} хода: его положительные эффекты гаснут.`, "p");
        }
      } else if (eff === "create_scroll" || eff === "flame_line" || eff === "grand_scroll") {
        /* Слово творения (Ученый T1) и Буря свитков (T3) создают и применяют свитки; Пламенная строка (T2) только создаёт; Большой свод (T4) создаёт 2 и применяет оба. */
        const tempest = ws.id === "scroll_tempest";
        const grand = eff === "grand_scroll";
        const applies = eff !== "flame_line";
        const count = scaleIntegerByLevel(tempest || grand ? 2 : 1, ws.level ?? 1) + effectPower(b, "scroll_create");
        sks(b, "extraTriggered", 0);
        const created = createScrolls(b, count);
        /* Лишний свиток (P5): если сработал в этом ударе, Буря создаёт третий. */
        if (tempest && skc(b, "extraTriggered") > 0) created.push(...createScrolls(b, 1));
        /* Пламенная строка: если на враге горит, создаётся второй свиток. */
        if (eff === "flame_line" && (b.enemy.statuses.burn ?? 0) > 0) created.push(...createScrolls(b, 1));
        push(b, `${ws.name} создаёт свитки: ${created.join(", ")}.`, "p");
        const applyCount = !applies ? 0 : grand ? created.length : Math.min(1, created.length);
        for (let k = 0; k < applyCount; k++) castCreatedScroll(b, created[k], { mult: quillTechMult(b) });
        /* Вихрь (Ученый P6): Буря иногда применяет свитки ещё раз, без траты. */
        if (tempest && applyCount > 0 && skOn(b, "scholar_p6") && Math.random() < skv(b, "scholar_p6", "chance") / 100) {
          for (let k = 0; k < applyCount; k++) {
            const id = CREATED_SCROLLS.find((x) => ITEMS[x]?.name === created[k]);
            if (id) resolveCreatedScroll(b, ITEMS[id], { mult: quillTechMult(b) });
          }
          push(b, "Вихрь: свитки применяются ещё раз.", "p");
        }
        /* Вторая строка (Ученый P3): иногда создаётся ещё свиток; если создающий приём применяет, и он применяется. */
        if (skOn(b, "scholar_p3") && Math.random() < skv(b, "scholar_p3", "chance") / 100) {
          const extra = createScrolls(b, 1);
          push(b, `Вторая строка: создан ещё свиток — ${extra.join(", ")}.`, "p");
          if (applies) castCreatedScroll(b, extra[0], { mult: quillTechMult(b) });
        }
      } else if (eff === "ice_spike") {
        /* Ледяной шип (Стихийный T2): обморожение на 3 раунда. */
        if (b.enemy.hp > 0) archChillEnemy(b, 3);
      } else if (eff === "fire_wall") {
        /* Огненная стена (Стихийный T3): горение на 3 раунда и полная защита на 1 ход. */
        if (b.enemy.hp > 0) archBurnEnemy(b, 3);
        b.p.statuses.fullGuard = Math.max(b.p.statuses.fullGuard, 1);
        push(b, "Огненная стена: полная защита на 1 ход.", "p");
      } else if (eff === "elemental_vortex") {
        /* Стихийный вихрь (Стихийный T4): горение и обморожение на 3 раунда. Множитель ×1,3 — в techniqueExtraMultNow. */
        if (b.enemy.hp > 0) {
          archBurnEnemy(b, 3);
          archChillEnemy(b, 3);
        }
      } else if (eff === "black_mark") {
        /* Чёрная метка (Запретный T1): проклятие на врага на 2 раунда; на герое кровотечение на 1 раунд. */
        if (b.enemy.hp > 0) archCurseEnemy(b, 2);
        selfWound(b, 1);
      } else if (eff === "frost_sacrifice") {
        /* Ледяная жертва (Запретный T2): обморожение на герое и враге на 2 раунда. */
        if (b.enemy.hp > 0) archChillEnemy(b, 2);
        archHeroChill(b, 2);
      } else if (eff === "blood_seal") {
        /* Кровавая печать (Запретный T3): герой теряет 10% макс. ОЗ; враг получает кровотечение на 3 раунда. */
        archSelfCost(b, 10);
        if (b.enemy.hp > 0) applyEnemyStatus(b, "bleed", 3, skillDotTick("bleed", b.p.level, b.enemy.maxHp));
      } else if (eff === "forbidden_word") {
        /* Запретное слово (Запретный T4): на герое яд на 2 раунда; на враге проклятие, обморожение и кровотечение на 2 раунда. */
        applyPlayerDot(b, "poison", 2, dotBaseTick("poison", b.enemy.level));
        if (b.enemy.hp > 0) {
          archCurseEnemy(b, 2);
          archChillEnemy(b, 2);
          applyEnemyStatus(b, "bleed", 2, skillDotTick("bleed", b.p.level, b.enemy.maxHp));
        }
      } else if (eff === "frost_key") {
        /* Ледяной ключ (Тёмный отпечаток T2): обморожение на 2 раунда; если на враге есть проклятие, оно продлевается на 2. */
        if (b.enemy.hp > 0) {
          const cursedLeft = b.enemy.statuses.curse ?? 0;
          warlockChillEnemy(b, 2);
          if (cursedLeft > 0) archCurseEnemy(b, cursedLeft + 2);
          brandFreezeRoll(b);
        }
      } else if (eff === "cursed_gaze") {
        /* Проклятый взгляд (T3): проклятие на 3 раунда; ×1,3 по замороженному врагу — в techniqueExtraMultNow. */
        if (b.enemy.hp > 0) archCurseEnemy(b, warlockCurseRounds(b, 3, true));
      } else if (eff === "abyss_seal") {
        /* Печать бездны (T4): проклятие и обморожение на 3 раунда; ×1,5 по проклятому врагу — в techniqueExtraMultNow. */
        if (b.enemy.hp > 0) {
          archCurseEnemy(b, warlockCurseRounds(b, 3, true));
          warlockChillEnemy(b, 3);
          brandFreezeRoll(b);
        }
      }

      /* Приёмы магией: проки после удара (Пламя, Мороз, Чужая порча, Отметина, Холод врага, Запретный обет). */
      if (b.enemy.hp > 0 || skOn(b, "forbidden_p5")) archmageMagicRiders(b, ws);
      warlockTechRiders(b, ws, dealtTotal);

      let leech = bloodDrain ? 0 : eff === "leech" ? techValue(ws, 0.4, 100) : WARLOCK_LEECH_EFFECTS.has(eff ?? "") ? techValue(ws, leechShareNow(b, ws), 100) : 0;
      if (eff !== "double_attack") applyVamp(b, dealtTotal, leech, "skill", trueDamage ? "magic" : "phys");
      else if (leech > 0) applyVamp(b, dealtTotal, leech, "skill", "phys");
      /* Кровавый путь: Возврат пакта (P4) лечит долю урона Оттока; Кровотечение (P2) — стаки после любого приёма. */
      if (bloodDrain && dealtTotal > 0 && skOn(b, "blood_p4")) {
        const heal = healPlayer(b, Math.round((dealtTotal * skv(b, "blood_p4", "heal")) / 100));
        if (heal > 0) push(b, `Возврат пакта: +${heal} здоровья.`, "p");
      }
      /* Отток пакта (T2) снимает кровотечение с врага; «Цена крови» (P2) после этого накладывает своё. */
      if (bloodDrain && (b.enemy.statuses.bleed ?? 0) > 0) {
        b.enemy.statuses.bleed = 0;
        b.enemy.statuses.bleedStacks = 0;
        b.enemy.statuses.bleedTick = 0;
        push(b, `${b.enemy.def.name}: кровотечение снято Оттоком пакта.`, "p");
      }
      if (skOn(b, "blood_p2") && b.enemy.hp > 0) applyBleedStacks(b, skv(b, "blood_p2", "stacks"));

      /* Колдун: удачный приём накладывает иссушение на врага. Печать пакта лечит 12% урона таких приёмов. */
      if (b.p.archetype === "warlock" && dealtTotal > 0 && b.enemy.hp > 0) {
        applyPactDrain(b, PACT_DRAIN_ROUNDS);
        if (hasGearPassive(b, "warlock_pact")) {
          const heal = healPlayer(b, Math.round(dealtTotal * passivePower(b, "warlock_pact", "vamp") / 100));
          if (heal > 0) push(b, `Печать пакта: +${heal} здоровья.`, "p");
        }
      }
      /* «Эхо» из пассивов: приём иногда не уходит на перезарядку. */
      const noCd = hasPassive(b, "echo") && Math.random() < 0.35;
      if (noCd) {
        push(b, "Приём не ушёл на перезарядку!", "p");
      } else {
        let cd = skillCdAfterUse(b, ws.cooldown);
        /* Тень за спиной с оставшимися зарядами перезарядки не получает. */
        if (eff === "shadow_behind" && (b.p.statuses.shadowCharges ?? 0) > 0) cd = 0;
        if (eff === "skill_leech" && ws.id === "soul_reprise") cd = Math.max(1, cd - techValue(ws, 2) - (skOn(b, "vitality_n1") ? skv(b, "vitality_n1", "cut") : 0));
        setTechCd(b, ws.id, cd);
      }
      sks(b, "turnAttacked", 1);
      sks(b, "lastAttack", b.round);
      break;
    }

    case "epic_skill": {
      const sk = b.p.epicSkills.find((s) => s.id === a.id);
      if (!sk) return err("Эта способность недоступна.");
      if (b.p.concentration < TECHNIQUE_CONCENTRATION) return err(techniqueConcentrationMsg(b));
      const cd = b.p.epicCds[sk.id] ?? 0;
      if (cd > 0) return err(`«${sk.name}» перезаряжается (${cd} р.).`);
      const req = Math.max(1, sk.intReq - b.p.intDiscount);
      if (b.p.stats.int < req) return err(`Для «${sk.name}» требуется ИНТ ${req}.`);

      const skLevel = b.p.epicSkillLevels[sk.id] ?? 1;
      /* Урон эпика = база + коэффициент × свой стат (scaleStat), как в EPIC_SKILL_BASE. */
      const epicStat = b.p.stats[sk.scaleStat];
      const epicDmg = epicMagnitude(sk.id, "base", skLevel) + epicMagnitude(sk.id, "scale", skLevel) * epicStat;
      if (sk.id === "fireball") {
        const dmg = Math.round(epicDmg * weakMult(b) * spellPowerMult * skillDamageMult(b));
        const dealt = elementalHit(b, dmg, " [Огненный шар]", "fire");
        applyVamp(b, dealt, 0, "skill", "magic");
        const burnRounds = epicMagnitude(sk.id, "rounds", skLevel);
        setEnemyTick(b, "burn", burnRounds, skillDotTick("burn", b.p.level, b.enemy.maxHp));
        push(b, `${b.enemy.def.name} объят пламенем (${burnRounds} раунда).`, "p");
      } else if (sk.id === "blood_lance") {
        /* Физический навык: пробивает броню, но не считается ударом оружия (без крита и оглушения). */
        const dmg = Math.round(epicDmg * weakMult(b) * skillDamageMult(b));
        b.p.statuses.ignoreArmorNow = 1;
        b.skillNoMiss = true;
        const dealt = hitEnemy(b, dmg, "phys", " [Кровавое копьё]", false);
        b.skillNoMiss = false;
        b.p.statuses.ignoreArmorNow = 0;
        const heal = healPlayer(b, Math.max(2, Math.round(dealt * (epicMagnitude(sk.id, "leech", skLevel) / 100))));
        flash(b, "p", "heal", heal);
        push(b, `Кровавое копьё возвращает тебе +${heal} здоровья.`, "p");
      } else if (sk.id === "ash_aegis") {
        const heal = healPlayer(b, Math.round((epicMagnitude(sk.id, "base", skLevel) + epicMagnitude(sk.id, "scale", skLevel) * b.p.stats.int) * spellPowerMult));
        b.p.statuses.wound = 0;
        b.p.statuses.woundStacks = 0;
        b.p.statuses.curse = 0;
        b.p.statuses.cursePower = 0;
        b.p.statuses.poison = 0;
        b.p.statuses.poisonStacks = 0;
        b.p.guard = true;
        flash(b, "p", "heal", heal);
        push(b, `Эгида пепла: +${heal} ОЗ, раны сняты, включена Защита.`, "p");
      } else if (sk.id === "shadow_volley") {
        /* Физический навык: сквозь броню, без удара оружия; враг слабее атакует на время порчи. */
        const dmg = Math.round(epicDmg * weakMult(b) * skillDamageMult(b));
        b.p.statuses.ignoreArmorNow = 1;
        b.skillNoMiss = true;
        const dealt = hitEnemy(b, dmg, "phys", " [Теневой росчерк]", false);
        b.skillNoMiss = false;
        b.p.statuses.ignoreArmorNow = 0;
        applyEnemyStatus(b, "blight", epicMagnitude(sk.id, "rounds", skLevel));
        applyVamp(b, dealt, 0, "skill", "phys");
      } else if (sk.id === "frost_nova") {
        /* Холод без стихии: урон магией, без уязвимости и сопротивления стихии. */
        const dmg = Math.round(epicDmg * weakMult(b) * spellPowerMult * skillDamageMult(b));
        const dealt = hitEnemy(b, dmg, "magic", " [Дыхание склепа]", false);
        applyVamp(b, dealt, 0, "skill", "magic");
        setEnemyTick(b, "chill", epicMagnitude(sk.id, "rounds", skLevel), skillDotTick("chill", b.p.level, b.enemy.maxHp));
        b.enemy.statuses.stunAp = Math.min(4, b.enemy.statuses.stunAp + epicMagnitude(sk.id, "stun", skLevel));
        push(b, `${b.enemy.def.name} скован стужей и теряет 1 ход в следующем раунде.`, "p");
      }

      b.p.epicCds[sk.id] = skillCdAfterUse(b, sk.cooldown);
      break;
    }

    case "armor_skill": {
      const sk = b.p.armorSkills.find((s) => s.id === a.id);
      if (!sk) return err("Этот приём брони недоступен.");
      if (b.p.concentration < TECHNIQUE_CONCENTRATION) return err(techniqueConcentrationMsg(b));
      const cd = b.p.armorCds[sk.id] ?? 0;
      if (cd > 0) return err(`«${sk.name}» перезаряжается (${cd} р.).`);
      const req = sk.intReq <= 0 ? 0 : Math.max(1, sk.intReq - (sk.scaleStat === "int" ? b.p.intDiscount : 0));
      if (b.p.stats[sk.scaleStat] < req) return err(`Для «${sk.name}» требуется ${STAT_META[sk.scaleStat].short} ${req}.`);
      applyArmorSkill(b, sk);
      b.p.armorCds[sk.id] = skillCdAfterUse(b, sk.cooldown);
      break;
    }

    case "guard": {
      b.p.guard = true;
      flash(b, "p", "guard", 0);
      push(b, "Ты уходишь в глухую защиту: броня +10 до твоего следующего хода.", "p");
      break;
    }

    case "item": {
      const def = ITEMS[a.id];
      if (!def?.use) return err("Этим нельзя воспользоваться.");
      if ((def.kind === "special" && def.use.type !== "special_water") || def.kind === "reagent") {
        return err("Этот предмет используется только на карте.");
      }
      /* Повтор приёма: свиток не нужен в сумке (условия проверил вызывающий). */
      if (!repeat) {
        if (!b.bag[a.id]) return err(`«${def.name}» закончился.`);
        if (!battleItemAvailable(b, a.id)) return err("В бою доступны только предметы из сумки и созданные в бою.");
      }
      const u = def.use;
      const req = consumableIntReq(def, b.p.intDiscount);
      if (b.p.stats.int < req) return err(`Для «${def.name}» нужен Интеллект ${req}.`);
      const itemPower = consumablePowerWithGear(b, def) * scoutItemMult(b, def);
      const scrollMult = consumableDamageMult(b, def);
      if (u.type === "fear" && isImmuneTo(b.enemy.def.race, "fear")) {
        return err(`${b.enemy.def.name} не знает страха: флакон здесь бесполезен.`);
      }

      switch (u.type) {
        case "heal": {
          const healed = healPlayer(b, itemPower, def.kind === "potion");
          if (def.kind === "scroll") {
            b.p.statuses.wound = 0;
            b.p.statuses.woundStacks = 0;
          }
          flash(b, "p", "heal", healed);
          push(b, `${def.name}: +${healed} здоровья.`, "p");
          break;
        }
        case "damage": {
          let dmg = Math.round(itemPower * scrollMult);
          if (u.vs && b.enemy.def.race === u.vs) dmg = Math.round(dmg * 2);
          if (b.p.statuses.rage > 0) dmg = Math.round(dmg * (1 + ((b.p.statuses.rageStep ?? 10) / 100) * Math.min(10, Math.floor(missingHpRatio(b) * 10))));
          if (b.p.statuses.curse > 0) dmg = Math.round(dmg * (1 - (b.p.statuses.cursePower ?? 30) / 100));
          const dealt = elementalHit(b, dmg, ` [${def.name}]${u.vs && b.enemy.def.race === u.vs ? " · вдвойне против такого рода!" : ""}`, u.element);
          applyVamp(b, dealt, 0, def.kind === "scroll" ? "scroll" : "consumable", def.kind === "scroll" ? "magic" : "phys");
          break;
        }
        case "seal_moves": {
          if (!bossResists(b)) {
            b.enemy.statuses.sealMoves = Math.max(b.enemy.statuses.sealMoves, itemRounds(b, u.rounds, 2));
            push(b, `${b.enemy.def.name} не применяет приёмы ${b.enemy.statuses.sealMoves} раунда.`, "p");
          }
          break;
        }
        case "burn_flask": {
          const dmg = Math.round(itemPower * scrollMult);
          const dealt = elementalHit(b, dmg, ` [${def.name}]`, u.element ?? "fire");
          applyVamp(b, dealt, 0, "consumable", "phys");
          if (b.enemy.hp > 0) applyEnemyStatus(b, "burn", itemRounds(b, u.rounds, 4), scoutTick(b, dotBaseTick("burn", b.p.level)));
          break;
        }
        case "crystal_freeze": {
          const dmg = Math.round(itemPower * scrollMult);
          const dealt = elementalHit(b, dmg, ` [${def.name}]`, u.element ?? "ice");
          applyVamp(b, dealt, 0, "consumable", "phys");
          if (b.enemy.hp > 0) {
            applyEnemyStatus(b, "chill", itemRounds(b, u.rounds, 3), dotBaseTick("chill", b.p.level));
            if (!bossResists(b)) b.enemy.statuses.stunAp = Math.min(2, b.enemy.statuses.stunAp + 1);
          }
          break;
        }
        case "chill": {
          const dmg = Math.round(itemPower * scrollMult);
          const dealt = elementalHit(b, dmg, ` [${def.name}]`, u.element ?? "ice");
          applyVamp(b, dealt, 0, def.kind === "scroll" ? "scroll" : "consumable", def.kind === "scroll" ? "magic" : "phys");
          const chill = def.kind === "scroll" ? magicDot(b, "chill", itemRounds(b, u.rounds, 3), dotBaseTick("chill", b.p.level)) : { rounds: itemRounds(b, u.rounds, 3), tick: dotBaseTick("chill", b.p.level) };
          applyEnemyStatus(b, "chill", chill.rounds, chill.tick);
          push(b, `${b.enemy.def.name} обморожен: лечение −50% и периодический урон.`, "p");
          break;
        }
        case "sunder_damage": {
          let dmg = Math.round(itemPower * scrollMult);
          const dealt = hitEnemy(b, dmg, "magic", ` [${def.name}]`);
          applyVamp(b, dealt, 0, def.kind === "scroll" ? "scroll" : "consumable", def.kind === "scroll" ? "magic" : "phys");
          b.enemy.armor = Math.max(0, b.enemy.armor - 2);
          push(b, `Молния раскалывает броню врага (−2 брони).`, "p");
          break;
        }
        case "stamina": {
          const slot = b.round * 1000 + b.idx;
          if (b.p.statuses.staminaPotionSlot === slot) return err("Зелье выносливости уже пили в этом ходу.");
          b.p.statuses.staminaPotionSlot = slot;
          const before = b.p.stamina;
          b.p.stamina = Math.min(b.p.staminaMax, b.p.stamina + itemPower);
          push(b, `${def.name}: +${b.p.stamina - before} выносливости.`, "p");
          break;
        }
        case "antidote": {
          const healed = itemPower > 0 ? healPlayer(b, itemPower, true) : 0;
          if (u.cleanseAll) clearAllHeroNegatives(b);
          for (const k of u.effects ?? []) clearHeroEffect(b, k);
          if (u.resist) {
            for (const k of u.effects ?? []) {
              b.p.statuses.resistFx = { ...(b.p.statuses.resistFx ?? {}), [k]: { chance: u.resist, rounds: itemRounds(b, u.rounds, 1) } };
            }
          }
          if (healed > 0) flash(b, "p", "heal", healed);
          const what = u.cleanseAll ? "все негативные эффекты сняты" : `снято: ${(u.effects ?? []).map((k) => IMMUNITY_NAMES[k]).join(", ")}`;
          const resistNote = u.resist ? ` На ${itemRounds(b, u.rounds, 1)} раунд: ${Math.round(u.resist * 100)}% сопротивления.` : "";
          push(b, `${def.name}: ${what}${healed > 0 ? `, +${healed} здоровья` : ""}.${resistNote}`, "p");
          break;
        }
        case "cleanse": {
          b.p.statuses.wound = 0;
          b.p.statuses.woundStacks = 0;
          b.p.statuses.curse = 0;
        b.p.statuses.cursePower = 0;
          b.p.statuses.poison = 0;
          b.p.statuses.poisonStacks = 0;
          const amt = healPlayer(b, Math.max(1, Math.round(itemPower)), def.kind === "potion");
          push(b, `${def.name}: раны, проклятие и яд сняты (+${amt} ОЗ).`, "p");
          break;
        }
        case "rage": {
          b.p.statuses.rage = statusRounds(b, itemRounds(b, u.rounds, 5));
          b.p.statuses.rageStep = u.rageStep ?? 10;
          push(b, `${def.name}: ярость на ${b.p.statuses.rage} раунда, +${b.p.statuses.rageStep}% урона за каждые 10% недостающего ОЗ.`, "p");
          break;
        }
        case "flee": {
          b.over = "flee";
          b.fleeRate = u.fleeRate ?? 0.5;
          push(b, `${def.name}: ты ускользаешь во мрак.`, "p");
          break;
        }
        case "throw": {
          const dmg = Math.round(itemPower);
          const dealt = hitEnemy(b, dmg, "phys", ` [${def.name}]`);
          applyVamp(b, dealt, 0, "consumable", "phys");
          break;
        }
        case "poison": {
          const dmg = Math.round(itemPower);
          const dealt = hitEnemy(b, dmg, "phys", ` [${def.name}]`);
          applyVamp(b, dealt, 0, "consumable", "phys");
          if (isImmuneTo(b.enemy.def.race, "poison")) {
            push(b, `${b.enemy.def.name} (${MONSTER_RACE_META[b.enemy.def.race].name.toLowerCase()}) невосприимчив к яду!`, "sys");
          } else if (b.enemy.hp > 0) {
            applyEnemyStatus(b, "poison", itemRounds(b, u.rounds, 3), scoutTick(b, dotBaseTick("poison", b.p.level)));
            push(b, `${b.enemy.def.name} отравлен на ${b.enemy.statuses.poison} раунда.`, "p");
          }
          break;
        }
        case "special_water": {
          /* Бурдюк: снимает горение героя и слои Огненных недр, даёт +5 здоровья. */
          b.p.statuses.burn = 0;
          b.p.statuses.burning = 0;
          const healed = healPlayer(b, 5, false);
          flash(b, "p", "heal", healed);
          push(b, `${def.name}: горение снято, +${healed} здоровья.`, "p");
          break;
        }
        case "smoke": {
          b.p.statuses.smoke = Math.max(b.p.statuses.smoke, itemRounds(b, u.rounds, 2));
          flash(b, "p", "guard", 0);
          push(b, `${def.name}: следующие ${b.p.statuses.smoke} атаки противника пройдут мимо тебя.`, "p");
          break;
        }
        case "explosion": {
          const dmg = Math.round(itemPower);
          const dealt = hitEnemy(b, dmg, "magic", ` [${def.name}, взрыв]`);
          applyVamp(b, dealt, 0, "consumable", "phys");
          break;
        }
        case "fear": {
          applyEnemyStatus(b, "fear", itemRounds(b, u.rounds, 2));
          push(b, `${b.enemy.def.name} в ужасе: автоматически держит защиту ${b.enemy.statuses.fear} хода.`, "p");
          break;
        }
        case "stone": {
          b.p.statuses.stone = statusRounds(b, itemRounds(b, u.rounds, 3));
          b.p.statuses.stonePct = u.power ?? 0.3;
          push(b, `${def.name}: входящий урон −${Math.round((u.power ?? 0.3) * 100)}% на ${b.p.statuses.stone} раунда.`, "p");
          break;
        }
        case "terror": {
          b.enemy.forceGuard = itemRounds(b, u.rounds, 2);
          push(b, `${b.enemy.def.name} охвачен ужасом: держит защиту ${b.enemy.forceGuard} хода.`, "p");
          break;
        }
        case "stun_enemy": {
          if (!bossResists(b)) {
            b.enemy.statuses.stunAp = Math.min(4, b.enemy.statuses.stunAp + (itemRounds(b, u.rounds, 1)));
            push(b, `${b.enemy.def.name} теряет ${itemRounds(b, u.rounds, 1)} ход в следующем раунде.`, "p");
          }
          break;
        }
        case "resist": {
          const fx = u.effects ?? [];
          const rounds = itemRounds(b, u.rounds, 1);
          for (const k of fx) {
            b.p.statuses.resistFx = { ...(b.p.statuses.resistFx ?? {}), [k]: { chance: u.resist ?? 0, rounds } };
          }
          push(b, `${def.name}: ${Math.round((u.resist ?? 0) * 100)}% сопротивления на ${rounds} раунд(а): ${fx.map((k) => IMMUNITY_NAMES[k]).join(", ")}.`, "p");
          break;
        }
        case "vamp": {
          const kind = u.vampKind === "magic" ? "magic_vamp" : "vamp";
          const rounds = statusRounds(b, itemRounds(b, u.rounds, 3));
          b.p.statuses.buffs = { ...(b.p.statuses.buffs ?? {}), [kind]: { value: (u.power ?? 0) / 100, rounds } };
          push(b, `${def.name}: ${u.power}% ${kind === "magic_vamp" ? "магического урона" : "урона оружием"} возвращается здоровьем на ${rounds} раунда.`, "p");
          break;
        }
        case "sure_hit": {
          const rounds = statusRounds(b, itemRounds(b, u.rounds, 1));
          b.p.statuses.buffs = { ...(b.p.statuses.buffs ?? {}), sure_hit: { value: 1, rounds } };
          push(b, `${def.name}: атака героя не промахивается на ход.`, "p");
          break;
        }
        case "oil": {
          if (!u.oil) break;
          /* +1: остаток текущего раунда, затем срок из предмета. */
          b.p.statuses.oilType = u.oil;
          b.p.statuses.oilRounds = (u.coat ?? 3) + 1;
          b.p.statuses.oilPower = u.power ?? 0;
          b.p.statuses.oilCut = u.cut ?? 0;
          push(b, `${def.name}: клинок смазан на ${u.coat ?? 3} раунда, вид: ${OIL_NAMES[u.oil]}.`, "p");
          break;
        }
        case "immunity": {
          if (!u.effect) break;
          b.p.statuses.immune[u.effect] = Math.max(b.p.statuses.immune[u.effect] ?? 0, IMMUNITY_ROUNDS);
          push(b, `${def.name}: ${IMMUNITY_NAMES[u.effect]} не накладывается ${IMMUNITY_ROUNDS} хода.`, "p");
          break;
        }
        case "scroll_creation": {
          const count = 2 + effectPower(b, "scroll_create");
          const created = createScrolls(b, count);
          push(b, `${def.name}: созданы свитки (${created.join(", ")}).`, "p");
          if (created.length > 0) castCreatedScroll(b, created[0]);
          break;
        }
        case "acid": {
          const dmg = Math.round(itemPower);
          const dealt = elementalHit(b, dmg, ` [${def.name}]`, u.element ?? "acid");
          applyVamp(b, dealt, 0, "consumable", "phys");
          if (!bossResists(b)) {
            b.enemy.armor = Math.max(0, b.enemy.armor - 3);
            push(b, `Кислота разъедает броню: −3 (осталось ${b.enemy.armor}).`, "p");
          }
          break;
        }
        case "bleed": {
          const dmg = Math.round(itemPower);
          const dealt = hitEnemy(b, dmg, "phys", ` [${def.name}]`);
          applyVamp(b, dealt, 0, "consumable", "phys");
          applyEnemyStatus(b, "bleed", itemRounds(b, u.rounds, 3), dotBaseTick("bleed", b.p.level));
          push(b, `${b.enemy.def.name} истекает кровью (${b.enemy.statuses.bleed} раундов).`, "p");
          break;
        }
        case "blight": {
          const dmg = Math.round(itemPower);
          const dealt = hitEnemy(b, dmg, "magic", ` [${def.name}]`);
          applyVamp(b, dealt, 0, "consumable", "phys");
          applyEnemyStatus(b, "blight", itemRounds(b, u.rounds, 3), dotBaseTick("blight", b.p.level));
          push(b, `Порча сковывает ${b.enemy.def.name}: урон −20% и потеря ОЗ за его ход.`, "p");
          break;
        }
        case "buff_break": {
          if (u.power || u.scale) {
            const dmg = Math.round(itemPower * scrollMult);
            const dealt = elementalHit(b, dmg, ` [${def.name}]`, u.element);
            applyVamp(b, dealt, 0, def.kind === "scroll" ? "scroll" : "consumable", "magic");
          }
          if (bossResists(b)) break;
          const rounds = itemRounds(b, u.rounds, 2);
          applyDepletion(b);
          push(b, `${def.name}: истощение ${b.enemy.def.name} на ${rounds} хода — эффекты гаснут.`, "p");
          break;
        }
        case "wither": {
          const dmg = Math.round(itemPower);
          const dealt = hitEnemy(b, dmg, "magic", ` [${def.name}]`);
          applyVamp(b, dealt, 0, "consumable", "phys");
          applyEnemyStatus(b, "wither", itemRounds(b, u.rounds, 3));
          push(b, `Увядание: любое лечение ${b.enemy.def.name} переходит в магический урон.`, "p");
          break;
        }
      }

      /* Эхо заклинаний: свиток может сработать повторно без расхода. */
      const echoChance = passivePower(b, "spell_echo", "echo") / 100;
      if (def.kind === "scroll" && echoChance > 0 && Math.random() < echoChance) {
        const echoPower = consumablePowerWithGear(b, def);
        const echoMult = consumableDamageMult(b, def);
        if (u.type === "heal") {
          const amt = healPlayer(b, Math.round(echoPower * echoMult));
          flash(b, "p", "heal", amt);
          push(b, `Эхо заклинаний повторяет ${def.name}: +${amt} здоровья.`, "p");
        } else if (u.type === "damage" || u.type === "chill" || u.type === "sunder_damage") {
          const dmg = Math.round(echoPower * echoMult);
          const dealt = hitEnemy(b, dmg, "magic", ` [Эхо: ${def.name}]`);
          applyVamp(b, dealt, 0, "scroll", "magic");
        }
      }

      /* Повтор приёма: свиток не списывается из сумки и не считается использованным предметом. */
      if (repeat) break;
      const scrollSaveChance = (hasPassive(b, "echo") ? 0.35 : 0) + effectPower(b, "scroll_save") / 100 +
        (hasPassive(b, "arch_archmage_5") ? 0.25 : 0);
      /* До траты: созданное в бою тратится первым, поэтому признак «из сумки» берём сейчас. */
      const fromPouch = isFreePouchUse(b, a.id);
      const saveScroll = def.kind === "scroll" && scrollSaveChance > 0 && Math.random() < scrollSaveChance;
      if (!saveScroll) {
        spendBagItem(b, a.id);
      } else {
        push(b, "Эхо мысли сохраняет свиток — он не истлел!", "p");
      }
      /* Сумка: зелье, свиток или расходник из слота бесплатно. */
      const isScroll = def.kind === "scroll";
      const pouchFree = fromPouch;
      if (pouchFree) b.p.turnPouch += 1;
      else b.p.turnConsumables += 1;
      if (isScroll) b.p.turnScrolls += 1;
      if (pouchFree) {
        spent = 0;
        push(b, "Предмет из сумки не тратит выносливость.", "p");
      }
      break;
    }

    case "archetype_skill": {
      const problem = archetypeSpecialBlock(b);
      if (problem) return err(problem);
      const arch = b.p.archetype!;
      b.p.concentration -= specialConcentrationCost(b.p.archetype, b.p.skillRanks);
      runArchetypeSpecial(b, arch);
      /* Короткий пакт (P7): следующая обычная атака накладывает 2 стака кровотечения. */
      if (arch === "warlock" && skOn(b, "blood_p7")) b.p.statuses.shortPactNext = 1;
      break;
    }

    case "struggle": {
      /* Выбраться: ход тратится, паутина снята. */
      b.p.statuses.webbed = 0;
      flash(b, "p", "guard", 0);
      push(b, "Ты рвёшь паутину и выбираешься.", "p");
      break;
    }

    case "end_turn":
      break;

    case "flee": {
      b.over = "flee";
      b.fleeRate = a.rate ?? FLEE_BATTLE_LOSS_RATE;
      push(b, "Ты бросаешь бой и отступаешь в коридор.", "p");
      break;
    }
  }

  if (takeTurn) b.p.statuses.turnActs = (b.p.statuses.turnActs ?? 0) + 1;
  if (takeTurn && a.type === "item" && ITEMS[a.id]?.kind === "scroll") b.lastRepeat = { kind: "item", id: a.id };
  if (takeTurn) b.p.stamina = Math.max(0, b.p.stamina - spent);
  /* Единение стихий (рубеж 5): приём или свиток может наложить горение или обморожение. */
  if (takeTurn && !b.over && b.enemy.hp > 0 && (a.type === "weapon_skill" || a.type === "epic_skill" || a.type === "armor_skill" || a.type === "archetype_skill" || (a.type === "item" && ITEMS[a.id]?.kind === "scroll"))) archmageProc(b);
  if (takeTurn && !b.over && a.type !== "end_turn") adjustConcentration(b, a.type, a.type === "attack" ? a.kind ?? "normal" : undefined);
  if (!b.over && b.enemy.hp <= 0 && !tryRevive(b)) {
    defeatEnemy(b);
    return b;
  }
  /* Герой мог пасть от собственного действия (шипы врага): смерть не ждёт конца хода и выносливости. */
  if (!b.over) heroDeathCheck(b);
  if (b.over) return b;
  /* Ход заканчивается кнопкой «Пропуск хода» либо когда выносливость иссякла. Защита ход не заканчивает. */
  /* Мёртвый Маршал угадал тип действия: контрудар (его обычная атака) и конец хода героя. */
  if (takeTurn && !b.over && b.enemy.def.id !== "boss_sphinx" && b.enemy.guessAction && guessCategory(a) === b.enemy.guessAction) {
    b.enemy.guessAction = null;
    b.enemy.announced = "attack";
    b.queue.splice(b.idx + 1, 0, "e");
    b.enemy.endHeroTurn = true;
    push(b, `${b.enemy.def.name} угадал твой ход: контрудар, и твой ход окончен.`, "e");
  }
  /* Хранитель Загадок: угаданное действие героя снижает его магическое сопротивление и укрепление на 25%. */
  if (takeTurn && !b.over && b.enemy.def.id === "boss_sphinx" && b.enemy.guessAction && guessCategory(a) === b.enemy.guessAction) {
    b.enemy.guessAction = null;
    b.enemy.sphinxDown = Math.min(3, (b.enemy.sphinxDown ?? 0) + 1);
    push(b, `${b.enemy.def.name} разгадан: магическое сопротивление и укрепление −25%.`, "p");
  }
  const endsTurn = a.type === "end_turn" || a.type === "struggle" || (a.type === "weapon_skill" && ENDING_TECH_EFFECTS.has(techniqueById(b, a.id)?.effect ?? "")) || b.enemy.endHeroTurn === true;
  b.enemy.endHeroTurn = false;
  if (takeTurn && (endsTurn || !canKeepActing(b))) advance(b);
  return b;
}

/* ═══════════  ИНТЕЛЛЕКТ МОНСТРОВ  ═══════════ */

/** Приёмы с негативными эффектами: порча, яд, кровотечение, печати, страх. */
const DEBUFF_MOVES: EnemyMove[] = ["wound", "poison", "curse", "sunder", "bell_stun", "terror", "seal_items", "seal_skills", "seal_attack", "intimidate", "darkness", "riddle", "web", "spit"];

/**
 * Перезарядка приёмов, которые вешают на героя негативный эффект: страх,
 * печати, порчу, яд, кровотечение, раскол, немоту лечения и горение.
 * Перезарядка общая: применив любой такой приём, тварь три раунда не может
 * пользоваться остальными — остаются обычные удары, двойной выпад, похищение
 * жизни и стойка.
 */
export const ENEMY_MOVE_COOLDOWN = 3;
/** Категория действия героя для загадывания Маршала: атака, защита, приём. */
function guessCategory(a: PlayerAction): "attack" | "guard" | "skill" | "item" | null {
  if (a.type === "attack") return "attack";
  if (a.type === "guard") return "guard";
  if (a.type === "item") return "item";
  if (a.type === "weapon_skill" || a.type === "epic_skill" || a.type === "armor_skill" || a.type === "archetype_skill") return "skill";
  return null;
}

export const ENEMY_COOLDOWN_MOVES: EnemyMove[] = [...DEBUFF_MOVES, "cold_touch", "hell_force", "fire_arrow"];

/** Сколько раундов ещё ждать до приёмов с негативными эффектами: 0 — можно применять. */
export function enemySpecialCooldownLeft(b: BattleState): number {
  return Math.max(0, (b.enemy.specialCooldown ?? 0) - b.round);
}

/** Сколько раундов ещё ждать до конкретного приёма: 0 — можно применять сейчас. */
export function enemyMoveCooldownLeft(b: BattleState, move: EnemyMove): number {
  /* Личная перезарядка приёма (огр, воин): раунды до его следующего применения. */
  const own = Math.max(0, (b.enemy.moveUntil?.[move] ?? 0) - b.round);
  if (!ENEMY_COOLDOWN_MOVES.includes(move)) return own;
  return Math.max(own, enemySpecialCooldownLeft(b));
}

/** Доступен ли приём в текущем раунде. */
export function enemyMoveReady(b: BattleState, move: EnemyMove): boolean {
  return enemyMoveCooldownLeft(b, move) === 0;
}

/** Отмечает применение приёма: следующие три раунда приёмы с дебаффами недоступны. */
function armEnemyCooldown(b: BattleState, move: EnemyMove): void {
  if (!ENEMY_COOLDOWN_MOVES.includes(move)) return;
  b.enemy.specialCooldown = b.round + ENEMY_MOVE_COOLDOWN;
}
/** Подписи загаданного действия героя для загадки Хранителя. */
const GUESS_KINDS = ["attack", "guard", "skill", "item"] as const;
const GUESS_LABEL: Record<(typeof GUESS_KINDS)[number], string> = { attack: "атака", guard: "защита", skill: "умение", item: "предмет" };
/** Прямые удары оружием и когтями. */
const STRIKE_MOVES: EnemyMove[] = ["attack", "heavy", "multi", "heat"];
/** Физические приёмы врага: на них действует лёд и броня героя. */
const PHYS_ENEMY_MOVES: EnemyMove[] = ["attack", "heavy", "wound", "sunder", "poison", "multi"];

/**
 * Родовые свойства удара: вампир лечится от попадания, а зверь, призрак,
 * вампир и демон оставляют на герое свой след — яд, кровь, страх или огонь.
 */
function applyRaceStrike(b: BattleState, isStrike: boolean, rawBase: number, resistChance: number) {
  const e = b.enemy;
  const race = e.def.race;
  /* Вампиризм рода: любое попадание возвращает четверть силы удара. */
  if (race === "vampire" && e.hp > 0) {
    const heal = healEnemy(b, Math.max(1, Math.round(rawBase * 0.25)));
    if (heal > 0) push(b, `${e.def.name} пьёт жизнь: +${heal} ОЗ.`, "e");
  }
  if (!isStrike || b.p.hp <= 0) return;
  /* Слабость вампира: каждое попадание его атаки копит наложение до конца боя. */
  if (raceWeakens(race)) {
    b.p.statuses.weakness = (b.p.statuses.weakness ?? 0) + 1;
    push(b, `${e.def.name} изматывает тебя: слабость ×${b.p.statuses.weakness}, твой урон от атак −${Math.round(b.p.statuses.weakness * WEAKNESS_STEP * 100)}%.`, "e");
  }
  const lands = () => Math.random() > resistChance;
  if (race === "vampire" && lands()) {
    const stacks = applyPlayerDot(b, "wound", 3, dotBaseTick("bleed", e.level));
    if (stacks > 0) push(b, `Клыки рвут плоть: кровотечение на 3 раунда, наложений ${stacks}.`, "e");
  } else if (race === "ghost" && lands()) {
    if (!immuneNote(b, "fear")) applyHeroFear(b, "Прикосновение призрака сеет страх на раунд.");
  } else if (race === "beast" && lands()) {
    if (Math.random() < 0.5) {
      const stacks = applyPlayerDot(b, "wound", 3, dotBaseTick("bleed", e.level));
      if (stacks > 0) push(b, `Зверь рвёт когтями: кровотечение на 3 раунда, наложений ${stacks}.`, "e");
    } else {
      const stacks = applyPlayerDot(b, "poison", 3, dotBaseTick("poison", e.level));
      if (stacks > 0) push(b, `Яд зверя в крови: 3 раунда отравления, наложений ${stacks}.`, "e");
    }
  } else if (race === "demon" && lands()) {
    if (Math.random() < 0.5) {
      if (!immuneNote(b, "burn")) {
        setPlayerTick(b, "burn", statusRounds(b, 3), dotBaseTick("burn", e.level));
        push(b, "Адское пламя липнет к коже: горение на 3 раунда.", "e");
      }
    } else {
      if (!immuneNote(b, "fear")) applyHeroFear(b, "Взгляд демона парализует волю: страх на раунд.");
    }
  }
}

/** Множитель урона героя от обычных атак при слабости вампира. */
export function weaknessMult(stacks: number): number {
  return Math.max(0, 1 - WEAKNESS_STEP * stacks);
}

/** Шипы героя: физический удар по нему ранит самого нападающего. */
function playerThorns(b: BattleState): number {
  return (
    rarePower(b, "thorns", "damage") +
    effectPower(b, "thorns") +
    passivePower(b, "bulwark_wall", "thorns") +
    (skOn(b, "wall_p2") ? Math.round((playerArmorNow(b) * skv(b, "wall_p2", "pct")) / 100) : 0) +
    (hasPassive(b, "arch_bulwark_10") ? 6 + Math.floor(playerArmorNow(b) / 5) : 0)
  );
}

/** Коэффициенты приёмов врага по урону: множитель к базовому удару, тип удара и число ударов. Приёмы без урона здесь не перечислены. */
/** Число ударов приёма: у крысиного роя двойной выпад — тройной укус. */
function shapeHits(e: BattleState["enemy"], shape: { hits?: number }): number {
  return (shape.hits ?? 1) + (e.def.id === "rat_swarm" && shape.hits === 2 ? 1 : 0);
}

const ENEMY_MOVE_SHAPE: Partial<Record<EnemyMove, { mult: number; kind: HitKind; hits?: number; ignoreDefense?: boolean }>> = {
  attack: { mult: 1, kind: "phys" },
  heavy: { mult: 1.7, kind: "phys" },
  wound: { mult: 0.9, kind: "phys" },
  poison: { mult: 0.85, kind: "phys" },
  sunder: { mult: 1.15, kind: "phys" },
  multi: { mult: 0.65, kind: "phys", hits: 2 },
  web: { mult: 0.6, kind: "phys" },
  spit: { mult: 0.6, kind: "phys" },
  curse: { mult: 0.7, kind: "magic" },
  drain: { mult: 0.95, kind: "magic" },
  bell_stun: { mult: 1.1, kind: "magic" },
  terror: { mult: 0.6, kind: "magic" },
  hell_force: { mult: 2, kind: "magic" },
  fire_arrow: { mult: 1, kind: "phys" },
  cold_touch: { mult: 1.1, kind: "magic", ignoreDefense: true },
  heat: { mult: 1, kind: "phys" },
  riddle: { mult: 0.7, kind: "magic" },
};

/** Ослабление/усиление удара от состояния врага (ледяное проклятие, порча). */
function enemyChill(b: BattleState): number {
  return (b.enemy.statuses.blight > 0 ? 0.8 : 1) * (b.enemy.statuses.curse > 0 ? 1 - (b.enemy.statuses.cursePower ?? 30) / 100 : 1);
}

/** Усиления базового удара от эффектов врага, по шагам. Истощение эффектов их отключает. */
function enemyEffectSteps(b: BattleState, base0: number): { value: number; lines: DamageLine[] } {
  if (effectsDepleted(b)) return { value: base0, lines: [] };
  const e = b.enemy;
  const lines: DamageLine[] = [];
  let base = base0;
  const scale = (factor: number, label: string) => {
    base = Math.round(base * factor);
    if (factor !== 1) lines.push({ label, value: base, note: `×${factor.toFixed(2)}` });
  };
  scale(1 + (eEffect(b, "rage") / 100) * Math.min(10, Math.floor(enemyMissingRatio(b) * 10)), "Ярость врага");
  scale(1 + (e.level * eEffect(b, "might")) / 100, "Мощь врага");
  scale(1 + eEffect(b, "missing_hp_damage") / 100 * Math.min(10, Math.floor(enemyMissingRatio(b) * 10)), "Урон растёт от потерь ОЗ врага");
  scale(1 + eEffect(b, "enemy_missing_damage") / 100 * Math.min(10, Math.floor(missingHpRatio(b) * 10)), "Урон растёт от твоих потерь ОЗ");
  if (b.round <= 2) scale(1 + eEffect(b, "first_strike") / 100, "Первые раунды");
  const armorAdd = Math.round(e.armor * eEffect(b, "armor_damage") / 100);
  base += armorAdd;
  if (armorAdd !== 0) lines.push({ label: "Броня врага", value: base, note: `+${armorAdd}` });
  return { value: base, lines };
}

/** Усиления базового удара от эффектов врага, без критического броска. */
function enemyEffectDamage(b: BattleState, base0: number): number {
  return enemyEffectSteps(b, base0).value;
}

/** Множители хода: тип монстра, агрессия зверя, масло, ярость дракона, воскрешение. По шагам. */
function enemyMoveSteps(b: BattleState, move: EnemyMove, isStrikeMove: boolean, base0: number): { value: number; lines: DamageLine[] } {
  const e = b.enemy;
  let base = base0;
  const lines: DamageLine[] = [];
  /* Тип задаёт, на чём держится урон: у умных приёмы бьют в 1.45× сильнее. */
  const typeMeta = MONSTER_TYPE_META[e.mtype] ?? MONSTER_TYPE_META.strong;
  if (!isStrikeMove && move !== "guard") {
    base = Math.round(base * typeMeta.movePower);
    if (typeMeta.movePower !== 1) lines.push({ label: `Тип монстра: ${typeMeta.name}`, value: base, note: `×${typeMeta.movePower}` });
  }
  /* Агрессия зверя: ниже половины здоровья бьёт вдвое. */
  if (e.def.race === "beast" && e.hp > 0 && e.hp <= e.maxHp * 0.5 && isStrikeMove) {
    base = Math.round(base * 2);
    lines.push({ label: "Зверь ниже половины ОЗ", value: base, note: "×2" });
  }
  /* Лёд под маслом режет силу атаки и физических приёмов врага. */
  if (PHYS_ENEMY_MOVES.includes(move)) {
    const oil = enemyOilAttackMult(b);
    base = Math.round(base * oil);
    if (oil !== 1) lines.push({ label: "Лёд под маслом", value: base, note: `×${oil.toFixed(2)}` });
  }
  /* Ярость дракона: двойной урон, пока держится. */
  if (e.def.race === "dragon" && e.fury > 0 && !effectsDepleted(b)) {
    base = Math.round(base * 2);
    lines.push({ label: "Ярость дракона", value: base, note: "×2" });
  }
  /* Воскресшая нежить бьёт вполсилы. */
  if (e.revived) {
    base = Math.round(base * (1 - REVIVE_DEBUFF));
    lines.push({ label: "Воскресшая нежить", value: base, note: `×${1 - REVIVE_DEBUFF}` });
  }
  return { value: base, lines };
}

/** Подсчёт ожидаемого урона приёма по шагам. Тот же расчёт, что выбирает приём и показывает список. */
export interface EnemyMoveBreakdown {
  /** Ударов в приёме: второй приходит, только если первый попал. */
  hits: number;
  /** Шанс, что один удар попадёт по герою. */
  hitChance: number;
  /** Урон за один удар после защит: минимальный бросок без крита и максимальный с критом (если крит возможен). */
  dmgMin: number;
  dmgMax: number;
  /** Тики от наложений, уже висящих на герое, за один ход врага. Точные значения. */
  dotNow: number;
  /** Верхняя граница тиков от наложений этого приёма, если они лягут. */
  dotNewMax: number;
  /** Наложения приёма, которые тикают: шанс и сумма тиков за весь срок. */
  ticks: EnemyMoveTickEffect[];
  /** Верхняя граница пассивных тиков врага (яд на попадании, горение беса), если они сработают. */
  passiveMax: number;
  /** Урон за ход: удар плюс тики в конце раунда. Нижняя граница — при попадании. */
  roundMin: number;
  roundMax: number;
  hitMisses: { label: string; chance: number }[];
  /** Почему удар не попадёт совсем (защита героя). null — блокировки нет. */
  blocked: string | null;
  /** Строки урона: от базового удара до итога после защит героя. */
  lines: DamageLine[];
  /** Ожидаемый урон приёма по герою сейчас. */
  expected: number;
}

/** Критический удар: множитель и подпись строки расчёта. */
interface EnemyCrit {
  factor: number;
  label: string;
  note: string;
}

/**
 * Удар врага до множителя приёма: усиления врага, «Ум врага», крит, множители хода, выброс, бросок, ярость огра.
 * Бой передаёт случайный бросок и крит; подсказка — границы и средний крит. Путь один, расхождений нет.
 */
function enemyMoveRaw(
  b: BattleState,
  move: EnemyMove,
  roll: number,
  crit: EnemyCrit | null,
): { value: number; lines: DamageLine[] } {
  const e = b.enemy;
  const isStrikeMove = STRIKE_MOVES.includes(move);
  const lines: DamageLine[] = [];
  const effects = enemyEffectSteps(b, roll);
  lines.push(...effects.lines);
  let base = effects.value;
  const tech = enemyTechniqueBonus(b, move);
  if (tech > 0) {
    base += tech;
    lines.push({ label: "Ум врага", value: base, note: `+${tech}` });
  }
  if (move === "fire_arrow") {
    const fire = 10 * e.level;
    base += fire;
    lines.push({ label: "Огненная стрела", value: base, note: `+${fire} огня` });
  }
  if (crit && crit.factor !== 1) {
    base = Math.round(base * crit.factor);
    lines.push({ label: crit.label, value: base, note: crit.note });
  }
  /* Гигантская крыса: пока у героя кровотечение, её удары и приёмы бьют на 25% сильнее. */
  if (e.def.id === "rat_giant" && (b.p.statuses.wound ?? 0) > 0 && base > 0) {
    base = Math.round(base * 1.25);
    lines.push({ label: "Рваная пасть", value: base, note: "+25% против кровотечения" });
  }
  /* Волколак в перевоплощении: +30% урона в этом ходу. */
  if (e.def.id === "werewolf" && e.rageTurn && base > 0) {
    base = Math.round(base * 1.3);
    lines.push({ label: "Перевоплощение", value: base, note: "+30%" });
  }
  const steps = enemyMoveSteps(b, move, isStrikeMove, base);
  lines.push(...steps.lines);
  base = steps.value;
  /* Выброс: обморожение и проклятие −10% каждое. */
  if ((e.statuses.eruptDown ?? 0) > 0) {
    base = Math.round(base * (1 - (e.statuses.eruptDown ?? 0)));
    lines.push({ label: "Выброс: обморожение и проклятие", value: base, note: `−${Math.round((e.statuses.eruptDown ?? 0) * 100)}%` });
  }
  /* Бросок: физические удары врага вдвое слабее до конца его хода. */
  if ((e.statuses.throwDown ?? 0) > 0 && isStrikeMove) {
    base = Math.round(base / 2);
    lines.push({ label: "Бросок: удар слабее", value: base, note: "×0.5" });
  }
  /* Железный голем: боевой режим бьёт на 25% сильнее, защитный — на 25% слабее. */
  if (e.def.id === "iron_guardian" && e.ironMode && ENEMY_MOVE_SHAPE[move]) {
    const mult = e.ironMode === "combat" ? 1.25 : 0.75;
    base = Math.round(base * mult);
    lines.push({ label: e.ironMode === "combat" ? "Боевой режим" : "Защитный режим", value: base, note: `×${mult}` });
  }
  /* Огр-мясник звереет, когда герой ранен. */
  if (e.def.id === "brute") {
    const rage = ogreRageMult(b.p.hp, b.p.maxHp);
    if (rage !== 1) {
      base = Math.round(base * rage);
      lines.push({ label: "Ярость огра: герой ранен", value: base, note: `×${rage}` });
    }
  }
  return { value: base, lines };
}

/** Удар одного попадания до защит героя: множитель приёма, ослабление врага, побои героя. */
function enemyMoveHit(
  b: BattleState,
  move: EnemyMove,
  shape: { mult: number },
  roll: number,
  crit: EnemyCrit | null,
): { raw: number; lines: DamageLine[] } {
  const chill = enemyChill(b);
  const pre = enemyMoveRaw(b, move, roll, crit);
  const lines = [...pre.lines];
  if (shape.mult !== 1) lines.push({ label: "Сила приёма", value: Math.round(pre.value * shape.mult), note: `×${shape.mult}` });
  let raw = Math.round(pre.value * shape.mult * chill);
  if (chill !== 1) lines.push({ label: "Ослаблен врагом, удар до защит", value: raw, note: `×${chill.toFixed(2)}` });
  /* Побои героя: урон по нему +20%, как в incoming. */
  const beat = b.p.statuses.beat;
  if (beat > 0) {
    raw = beatenDamage(raw, beat);
    lines.push({ label: "Побои: урон по тебе", value: raw, note: `×${BEAT_MULT}` });
  }
  return { raw, lines };
}

/**
 * Тики героя от уже висящих наложений за раунд. Тик идёт в начале каждого хода героя, срок
 * уменьшается в конце его хода: за раунд тикает min(срок, число ходов героя). Барьер не вычитается.
 */
function heroRoundDotNow(b: BattleState): number {
  if (b.p.statuses.invulnerable > 0) return 0;
  const turns = Math.max(1, b.queue.filter((x) => x === "p").length);
  const n = (rounds: number) => Math.min(rounds, turns);
  let d = 0;
  if (b.p.statuses.wound > 0 && !hasLeg(b, "titan_heart")) d += b.p.statuses.woundTick * playerDotStacks(b, "wound") * n(b.p.statuses.wound);
  if (b.p.statuses.poison > 0) d += b.p.statuses.poisonTick * playerDotStacks(b, "poison") * n(b.p.statuses.poison);
  if (b.p.statuses.burn > 0) d += b.p.statuses.burnTick * n(b.p.statuses.burn);
  const magic = heroChance(b, b.p.chanceLayers.magicResist);
  if (b.p.statuses.chill > 0) d += magicTickFrom(b.p.statuses.chillTick, magic) * n(b.p.statuses.chill);
  if (b.p.statuses.curse > 0) d += magicTickFrom(b.p.statuses.curseTick, magic) * n(b.p.statuses.curse);
  return d;
}

/**
 * Ожидаемый урон приёма врага по герою прямо сейчас: среднее от броска, ожидание крита,
 * шанс попасть и все защиты героя. Без бросков и побочных эффектов.
 */
export function enemyMoveBreakdown(b: BattleState, move: EnemyMove): EnemyMoveBreakdown {
  const shape = ENEMY_MOVE_SHAPE[move];
  if (!shape) {
    return {
      hits: 0, hitChance: 0, dmgMin: 0, dmgMax: 0, dotNow: 0, dotNewMax: 0, ticks: [], passiveMax: 0, roundMin: 0, roundMax: 0,
      hitMisses: [], blocked: null, lines: [], expected: 0,
    };
  }
  const e = b.enemy;
  const strike = shape.kind === "phys";
  const ignore = !!shape.ignoreDefense;
  /* Плачущая тень пробивает броню: то же, что включает бой перед своим ударом. */
  const piercing = e.def.id === "wraith";
  const hits = shapeHits(e, shape);
  const [atkMin, atkMax] = e.atk;
  const avg = Math.round((atkMin + atkMax) / 2);
  const critChance = enemyCritChance(b);
  const critMult = enemyCritMult(b);
  /* Строки расчёта: средний бросок, крит учтён долей — так ожидаемый урон и строки сходятся. */
  const avgCrit: EnemyCrit | null =
    critChance > 0
      ? { factor: 1 - critChance + critChance * critMult, label: "Критический удар (среднее)", note: `${pctText(critChance)} ×${critMult.toFixed(2)}` }
      : null;
  const avgHit = enemyMoveHit(b, move, shape, avg, avgCrit);
  const lines: DamageLine[] = [{ label: "Базовый удар врага", value: avg, note: `${atkMin}–${atkMax}` }, ...avgHit.lines];
  lines.push({ label: "Удар до защит", value: avgHit.raw });
  const defense = playerDefenseLines(b, avgHit.raw, shape.kind, strike, ignore, piercing);
  lines.push(...defense);
  const d = defense[defense.length - 1].value;
  /* Границы одного удара: самый слабый бросок без крита и самый сильный с критом. */
  const critMax: EnemyCrit | null = critChance > 0 ? { factor: critMult, label: "Критический удар", note: `×${critMult.toFixed(2)}` } : null;
  const minHit = enemyMoveHit(b, move, shape, atkMin, null);
  const maxHit = enemyMoveHit(b, move, shape, atkMax, critMax);
  const lastOf = (ls: DamageLine[]) => ls[ls.length - 1].value;
  const dmgMin = lastOf(playerDefenseLines(b, minHit.raw, shape.kind, strike, ignore, piercing));
  const dmgMax = lastOf(playerDefenseLines(b, maxHit.raw, shape.kind, strike, ignore, piercing));
  const hit = playerHitParts(b, shape.kind, strike, ignore);
  let expected = 0;
  if (hit.chance > 0) {
    /* Второй удар приходит, только если первый попал. */
    let reach = 1;
    for (let i = 0; i < hits; i++) {
      reach *= hit.chance;
      expected += reach * d;
    }
  }
  /* Тики: висящие на герое — всегда; новые от приёма — верхняя граница. Обычный и второй удар тикают один раз. */
  const dotNow = heroRoundDotNow(b);
  const newTicks = enemyMoveEffectDetails(b, move).filter((x) => x.tick && x.chance > 0);
  /* Тики на ходах героя в этом же раунде: как в бою, первый тик наложения уже прошёл сразу, дальше — по одному на каждый ход героя, пока срок не вышел. */
  const heroTurnsNow = b.queue.filter((x) => x === "p").length;
  const laterTicks = (rounds: number) => Math.max(0, Math.min(rounds - 1, heroTurnsNow));
  const later = (x: EnemyMoveEffectDetail) => (x.rounds ? laterTicks(x.rounds) : 0);
  /* Первый тик нового наложения проходит сразу, в ход врага: входит в ожидаемый урон приёма по шансу наложения. */
  for (const x of newTicks) {
    if (!x.tick) continue;
    const avgTick = (x.tick[0] + x.tick[1]) / 2;
    expected += x.chance * avgTick * (1 + later(x));
  }
  /* Пассивы врага в incoming: яд на каждом физическом попадании (стек за удар), горение беса на каждом попадании. */
  const venomPassive = e.passive?.id === "venom" && shape.kind === "phys";
  const imp = e.def.id === "imp";
  const passiveMax =
    (venomPassive ? dotTickSpan("poison", e.level, false)[1] * hits : 0) + (imp ? dotTickSpan("burn", e.level, false)[1] : 0);
  /* Тики на ходах героя от пассивов: яд врага на 2 раунда, горение беса на 1 раунд. */
  const passiveLaterMax =
    (venomPassive ? dotTickSpan("poison", e.level, false)[1] * hits * laterTicks(2) : 0) +
    (imp ? dotTickSpan("burn", e.level, false)[1] * laterTicks(statusRounds(b, 1)) : 0);
  const dotNewMax =
    newTicks.filter((x) => !x.half).reduce((sum, x) => sum + (x.tick?.[1] ?? 0) * (1 + later(x)), 0) +
    Math.max(0, ...newTicks.filter((x) => x.half).map((x) => (x.tick?.[1] ?? 0) * (1 + later(x)))) +
    passiveMax +
    passiveLaterMax;
  /* Строка подсказки «+ сумма эффект шанс»: средний тик × срок, шанс — тот же, что у наложения. */
  const ticks: EnemyMoveTickEffect[] = newTicks.flatMap((x) =>
    x.tick && x.rounds
      ? [{ id: x.id, half: x.half, chance: x.chance, tick: (x.tick[0] + x.tick[1]) / 2, rounds: x.rounds, total: Math.round(((x.tick[0] + x.tick[1]) / 2) * x.rounds) }]
      : [],
  );
  return {
    hits,
    hitChance: hit.chance,
    dmgMin,
    dmgMax,
    dotNow,
    dotNewMax,
    ticks,
    passiveMax,
    roundMin: dmgMin + dotNow,
    roundMax: dmgMax + dotNow + dotNewMax,
    hitMisses: hit.misses,
    blocked: hit.blocked,
    lines,
    expected,
  };
}

export function enemyExpectedMoveDamage(b: BattleState, move: EnemyMove): number {
  return enemyMoveBreakdown(b, move).expected;
}

/**
 * Выбор приёма: монстр берёт тот приём, который даст наибольший ожидаемый урон по герою сейчас.
 * Приёмы без урона (стойка, печати, мрак, запугивание) выбираются только если урона не даёт ни один приём.
 */
/** Доля ОЗ, ниже которой монстр начинает защищаться, а не нападать. */
const ENEMY_LOW_HP_SHARE = 0.35;
/** Приём, который в среднем добивает героя (урон ≥ его ОЗ), весит сильнее. */
const ENEMY_FINISH_BONUS = 1.5;
/** Ломающий броню приём против героя в броне. */
const ENEMY_SUNDER_BONUS = 1.25;
/** Чистый дебафф, который герой ещё не несёт: вес относительно обычной атаки. */
const ENEMY_DEBUFF_SHARE = 0.8;
/** Приём, который накладывает статус, уже висящий на герое: его вес снижается. */
const ENEMY_REPEAT_SHARE = 0.4;
/** Какой статус героя накладывает чистый дебафф врага. */
const ENEMY_DEBUFF_STATUS: Partial<Record<EnemyMove, string>> = {
  curse: "curse",
  terror: "fear",
  poison: "poison",
  wound: "wound",
  cold_touch: "chill",
  hell_force: "burn",
  fire_arrow: "burn",
  riddle: "curse",
};

/**
 * Оценка приёма с учётом ситуации: ожидаемый урон, а для приёмов без урона — польза.
 * Добивание, ломка брони, защита у низкого ОЗ и дебаффы, которых на герое ещё нет.
 */
function enemyMoveScore(b: BattleState, move: EnemyMove, ref: number): number {
  const e = b.enemy;
  const v = enemyExpectedMoveDamage(b, move);
  if (move === "guard") return e.hp <= e.maxHp * ENEMY_LOW_HP_SHARE ? ref : ref * 0.2;
  /* Статус, который приём накладывает, уже висит на герое: повтор стоит меньше. */
  const key = ENEMY_DEBUFF_STATUS[move];
  const already = key ? Number((b.p.statuses as unknown as Record<string, unknown>)[key] ?? 0) > 0 : false;
  if (v > 0) {
    let score = v;
    if (STRIKE_MOVES.includes(move) && v >= b.p.hp) score *= ENEMY_FINISH_BONUS;
    if (move === "sunder" && playerArmorNow(b) > 0) score *= ENEMY_SUNDER_BONUS;
    if (already) score *= ENEMY_REPEAT_SHARE;
    return score;
  }
  /* Полная защита героя не пускает наложение: дебафф без попадания ничего не даёт. */
  if (b.p.statuses.fullGuard > 0) return 0;
  return ref * (already ? ENEMY_REPEAT_SHARE : ENEMY_DEBUFF_SHARE);
}

/** Объявленный ход ещё доступен: есть в наборе монстра, не в перезарядке и не запечатан. */
function enemyAnnouncedUsable(b: BattleState, move: EnemyMove): boolean {
  const e = b.enemy;
  const list = e.moves.length ? e.moves : e.def.moves;
  if (!list.includes(move) || !enemyMoveReady(b, move)) return false;
  if (move === "trick" && (e.actsTaken ?? 0) < 1) return false;
  if (e.statuses.sealMoves > 0 && move !== "attack" && move !== "guard") return false;
  if (enemyRepeatBanned(b, move)) return false;
  return true;
}

/**
 * Выбор приёма: монстр смотрит на ситуацию — добивает, ломает броню, защищается,
 * когда ранен, и накладывает дебаффы, которых на герое ещё нет. Ничья — случайно.
 */
/** Приём нельзя взять снова: он был ходом врага в прошлый раз. Обычная атака повторяется всегда. */
export function enemyRepeatBanned(b: BattleState, move: EnemyMove): boolean {
  return move !== "attack" && move === b.enemy.lastMove;
}

/**
 * Расписанные приёмы: орк подготавливается в свой первый ход; огр замахивается тупой хитростью
 * со второго своего хода и дальше — когда кончилась перезарядка.
 */
function scriptedEnemyMove(b: BattleState): EnemyMove | null {
  const e = b.enemy;
  if (e.statuses.sealMoves > 0) return null;
  const turn = e.actsTaken ?? 0;
  if (e.def.id === "orc_raider" && turn === 0) return "prepare";
  if (e.def.id === "ogre_oaf" && turn >= 1 && enemyMoveReady(b, "trick")) return "trick";
  return null;
}

/**
 * Ход, который монстр выполнит в своём действии при текущем состоянии боя: сценарный,
 * объявленный или лучший по оценке. Тот же выбор, что и в бою, поэтому показ в интерфейсе
 * совпадает с действием, пока состояние не меняется. После действия героя пересчитывается.
 */
export function planEnemyMove(b: BattleState): EnemyMove {
  const e = b.enemy;
  const move0 = (e.statuses.trickWindup ?? 0) > 0
    ? "trick_strike"
    : scriptedEnemyMove(b) ?? (e.announced && enemyAnnouncedUsable(b, e.announced) ? e.announced : null) ?? chooseEnemyMove(b);
  /* Крушение и Бросок: защиты нет — вместо неё обычный удар. */
  return move0 === "guard" && ((e.statuses.noGuard ?? 0) > 0 || (e.statuses.throwDown ?? 0) > 0) ? "attack" : move0;
}

/**
 * Что монстр сделает в своё следующее действие, если герой завершит ход сейчас.
 * Копия боя: герой заканчивает ход, начинается раунд (объявления, перезарядки), затем
 * выполняется enemyStep — все ветки (сон, оглушение, страх, отступление, объявленный ход)
 * учитываются так же, как в бою. Жребий на время прогноза фиксирован: случайные исходы
 * (промах, крит, обманка) на сам выбор хода не влияют. Если герой ещё что-то сделает до
 * конца хода, прогноз пересчитывается после каждого его действия.
 */
export function predictEnemyTurn(b: BattleState): { move: EnemyMove | null; skipNote: string | null } {
  if (b.over || b.enemy.hp <= 0) return { move: null, skipNote: null };
  const realRandom = Math.random;
  Math.random = () => 0.99;
  let after: BattleState;
  try {
    let base = playerAct(b, { type: "end_turn" });
    if (base.queue[base.idx] !== "e" && !base.over) {
      /* Конец хода недоступен (например, герой опутан): прогнозируем ход врага прямо сейчас. */
      base = { ...b, queue: b.queue.map((q, i) => (i === b.idx ? "e" : q)) };
    }
    const before = base.enemy.actsTaken ?? 0;
    const logLen = base.log.length;
    after = enemyStep(base);
    if ((after.enemy.actsTaken ?? 0) > before && after.enemy.lastMove) {
      return { move: after.enemy.lastMove, skipNote: null };
    }
    const note = after.log.slice(logLen).find((l) => l.kind === "e" || l.kind === "p")?.text ?? null;
    return { move: null, skipNote: note };
  } finally {
    Math.random = realRandom;
  }
}

export function chooseEnemyMove(b: BattleState): EnemyMove {
  const e = b.enemy;
  let moves = (e.moves.length ? e.moves : e.def.moves).filter((m) => enemyMoveReady(b, m) && !(m === "trick" && (e.actsTaken ?? 0) < 1));
  /* Печать тишины: только базовые атака и стойка, без приёмов. */
  if (e.statuses.sealMoves > 0) moves = moves.filter((m) => m === "attack" || m === "guard");
  /* Запрет повтора: если есть другой вариант, прошлый приём не берём. Если выбора нет — остаётся он. */
  const fresh = moves.filter((m) => !enemyRepeatBanned(b, m));
  if (fresh.length) moves = fresh;
  if (!moves.length) return "attack";
  /* Опорная величина: обычная атака сейчас. От неё масштабируются приёмы без урона. */
  const ref = Math.max(1, enemyExpectedMoveDamage(b, "attack"));
  let best = -1;
  let top: EnemyMove[] = [];
  for (const m of moves) {
    const score = enemyMoveScore(b, m, ref);
    if (score > best + 1e-9) {
      best = score;
      top = [m];
    } else if (score >= best - 1e-9) {
      top.push(m);
    }
  }
  /* Ни один приём не даёт ни пользы, ни урона: обычный удар, как и раньше. */
  if (best <= 1e-9) return moves.includes("attack") ? "attack" : moves[0];
  return pick(top);
}

/** Эффект, который приём накладывает на героя. half — с шансом около половины (разные наложения рода). */
export type EnemyMoveEffectId =
  | "bleed" | "poison" | "burn" | "curse" | "fear" | "stun" | "sunder" | "darkness"
  | "noHeal" | "sealItems" | "sealSkills" | "sealAttack";
export interface EnemyMoveEffect {
  id: EnemyMoveEffectId;
  half: boolean;
}

/** Подробности наложения: шанс за приём и что именно делает, с числами. */
export interface EnemyMoveEffectDetail extends EnemyMoveEffect {
  /** Шанс за приём: попадание, стойкость героя и доля наложения. 0 — не накладывается. */
  chance: number;
  lines: string[];
  /** Урон за один тик наложения (мин–макс), если наложение тикает: кровотечение, яд, горение, проклятие. */
  tick?: [number, number];
  /** Срок наложения в ходах героя. Тиков столько же: первый идёт сразу. Только у тикающих наложений. */
  rounds?: number;
}

/** Наложение приёма, которое тикает: шанс и сумма тиков за весь срок (среднее от тика × срок). */
export interface EnemyMoveTickEffect {
  id: EnemyMoveEffectId;
  half: boolean;
  chance: number;
  /** Среднее значение одного тика. */
  tick: number;
  /** Срок в ходах героя. */
  rounds: number;
  /** Сумма за срок: среднее от тика × срок, целым числом. */
  total: number;
}

/** Склонение слова «ход» для числа: срок наложений считается в ходах героя. */
function turnsText(n: number): string {
  const m10 = n % 10;
  const m100 = n % 100;
  let word = "ходов";
  if (m10 === 1 && m100 !== 11) word = "ход";
  else if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) word = "хода";
  return `${n} ${word}`;
}

/** Склонение слова «раунд» для числа. */
function roundsText(n: number): string {
  const m10 = n % 10;
  const m100 = n % 100;
  let word = "раундов";
  if (m10 === 1 && m100 !== 11) word = "раунд";
  else if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) word = "раунда";
  return `${n} ${word}`;
}

/** Какие эффекты приём накладывает на героя, с шансом и числами. Повторяет ветки хода врага, чтобы подсказка совпадала с боем. */
export function enemyMoveEffectDetails(b: BattleState, move: EnemyMove): EnemyMoveEffectDetail[] {
  const e = b.enemy;
  const out: EnemyMoveEffectDetail[] = [];
  const isStrike = STRIKE_MOVES.includes(move);
  const landP = enemyMoveLandChance(b, move);
  const resisted = landP * (1 - playerResistChance(b));
  const span = (kind: DotKind, skill: boolean) => dotTickSpan(kind, e.level, skill);
  const add = (
    id: EnemyMoveEffectId,
    half: boolean,
    chance: number,
    lines: string[],
    immune?: ImmunityEffect,
    tick?: [number, number],
    rounds?: number,
  ) => {
    if (immune && playerImmune(b, immune)) {
      out.push({ id, half, chance: 0, lines: [`Иммунитет: ${IMMUNITY_NAMES[immune]} не накладывается.`] });
      return;
    }
    out.push({ id, half, chance, lines, tick, rounds });
  };
  const dotLine = (name: string, rounds: number, [lo, hi]: [number, number]) =>
    `${name}: ${turnsText(rounds)}; −${lo}–${hi} ОЗ в начале каждого твоего хода за каждое наложение, без предела наложений.`;
  const burnLine = (rounds: number, [lo, hi]: [number, number]) =>
    `Горение: ${turnsText(rounds)}; −${lo}–${hi} ОЗ в начале каждого твоего хода, наложения не складываются.`;
  const fearLine =
    `Страх: ${roundsText(1)} (${roundsText(2)}, если твой ход в этом раунде уже прошёл). В свой ход ты в защите: атаки и приёмы закрыты. После приступа ${roundsText(FEAR_IMMUNE_ROUNDS)} без страха.`;

  /* Родовые наложения удара (как в applyRaceStrike): только при попадании обычным ударом. */
  if (isStrike) {
    const race = e.def.race;
    if (race === "vampire") {
      add("bleed", false, resisted, [dotLine("Кровотечение", 3, span("bleed", false))], "bleed", span("bleed", false), 3);
    } else if (race === "ghost") {
      add("fear", false, resisted, [fearLine], "fear");
    } else if (race === "beast") {
      add("bleed", true, resisted * 0.5, [dotLine("Кровотечение", 3, span("bleed", false))], "bleed", span("bleed", false), 3);
      add("poison", true, resisted * 0.5, [dotLine("Яд", 3, span("poison", false))], "poison", span("poison", false), 3);
    } else if (race === "demon") {
      add("burn", true, resisted * 0.5, [burnLine(statusRounds(b, 3), span("burn", false))], "burn", span("burn", false), statusRounds(b, 3));
      add("fear", true, resisted * 0.5, [fearLine], "fear");
    }
  }

  switch (move) {
    case "heavy":
      if (e.def.id === "husk") {
        const cur = b.p.statuses.rot ?? 0;
        add("sunder", false, landP, [
          `Гниение: броня −${nextRotStacks(cur)} на ${roundsText(ROT_ROUNDS)}; сейчас −${cur}; каждый удар добавляет слой, не больше ${ROT_MAX_STACKS}.`,
        ]);
      }
      break;
    case "wound":
      if (hasLeg(b, "titan_heart")) {
        out.push({ id: "bleed", half: false, chance: 0, lines: ["Не действует: «Сердце титана» не даёт кровотечению закрепиться."] });
      } else {
        add("bleed", false, resisted, [dotLine("Кровотечение", 3, span("bleed", true))], "bleed", span("bleed", true), 3);
      }
      break;
    case "poison":
      if (hasLeg(b, "titan_heart")) {
        out.push({ id: "poison", half: false, chance: 0, lines: ["Не действует: «Сердце титана» выжигает яд на лету."] });
      } else {
        add("poison", false, resisted, [dotLine("Яд", 3, span("poison", true))], "poison", span("poison", true), 3);
      }
      break;
    case "sunder":
      add("sunder", false, landP, [`Раскол брони: броня −${enemySunderBreak(e.level)} до конца боя; всего не больше −8.`], "sunder");
      break;
    case "curse":
    case "riddle": {
      const magic = heroChance(b, b.p.chanceLayers.magicResist);
      const [lo, hi] = span("curse", true);
      const power = Math.max(b.p.statuses.cursePower ?? 0, 30);
      add("curse", false, resisted, [
        `Проклятие: ${turnsText(3)}; твой урон снижен на ${power}%; −${magicTickFrom(lo, magic)}–${magicTickFrom(hi, magic)} ОЗ в начале каждого твоего хода с учётом сопротивления магии.`,
      ], "curse", [magicTickFrom(lo, magic), magicTickFrom(hi, magic)], 3);
      break;
    }
    case "bell_stun":
      add("stun", false, resisted, ["Оглушение: −1 ход в следующем раунде."], "stun");
      break;
    case "terror":
      add("fear", false, resisted, [fearLine], "fear");
      break;
    case "hell_force":
      add("burn", false, resisted, [burnLine(statusRounds(b, 4), span("burn", true))], "burn", span("burn", true), statusRounds(b, 4));
      break;
    case "fire_arrow":
      add("burn", false, resisted, [`Горение: ${roundsText(3)}, ${5 + 2 * e.level} урона за тик.`], "burn", span("burn", true), statusRounds(b, 3));
      break;
    case "cold_touch":
      add("noHeal", false, landP, [`Запрет лечения: ${roundsText(2)}; зелья и приёмы лечения не работают. Пробивает броню и сопротивление.`], "noHeal");
      break;
    case "intimidate":
      add("sealAttack", false, 1, ["Печать оков: обычная атака запрещена в твой следующий ход."], "sealAttack");
      add("sealSkills", false, 1, ["Печать забвения: приёмы запрещены в твой следующий ход."], "sealSkills");
      break;
    case "darkness":
      add("darkness", false, 1, [`Мрак: ${roundsText(1)}; половина твоих атак уходит в пустоту.`], "darkness");
      break;
    case "seal_items":
      add("sealItems", false, 1, [`Немота: ${roundsText(MUTE_ROUNDS)}; свитки, магические приёмы и спец-приём запрещены.`], "sealItems");
      break;
    case "seal_skills":
      add("sealSkills", false, 1, ["Печать забвения: приёмы запрещены в твой следующий ход."], "sealSkills");
      break;
    case "seal_attack":
      add("sealAttack", false, 1, ["Печать оков: обычная атака запрещена в твой следующий ход."], "sealAttack");
      break;
    default:
      break;
  }
  return out;
}

/** Шанс, что приём вообще доходит до наложения: все удары приёма попали. Приёмы без удара — 1. */
function enemyMoveLandChance(b: BattleState, move: EnemyMove): number {
  const shape = ENEMY_MOVE_SHAPE[move];
  if (!shape) return 1;
  return playerHitParts(b, shape.kind, shape.kind === "phys", !!shape.ignoreDefense).chance ** shapeHits(b.enemy, shape);
}

/** Наложения приёма врага без подробностей: id и половина шанса для значка. */
export function enemyMoveEffects(b: BattleState, move: EnemyMove): EnemyMoveEffect[] {
  return enemyMoveEffectDetails(b, move).map(({ id, half }) => ({ id, half }));
}

/** Особенности приёма, которые не являются значками: слабость, вампиризм, оглушение от свойств врага. */
export function enemyMoveNotes(b: BattleState, move: EnemyMove): string[] {
  const e = b.enemy;
  const notes: string[] = [];
  const landP = enemyMoveLandChance(b, move);
  const race = e.def.race;
  if (STRIKE_MOVES.includes(move) && raceWeakens(race)) {
    notes.push(`Слабость (${pctText(landP)}): +1 слой за попадание, твой урон от атак −${Math.round(WEAKNESS_STEP * 100)}% за слой до конца боя.`);
  }
  if (race === "vampire" && ENEMY_MOVE_SHAPE[move]) {
    notes.push(`Вампиризм (${pctText(landP)}): при попадании враг восстанавливает четверть своего удара.`);
  }
  const eStun = eChance(b, "stun_chance");
  if (eStun > 0) notes.push(`Оглушение от свойства врага (${pctText(eStun)}): −1 ход в следующем раунде.`);
  return notes;
}

export interface EnemyMoveView {
  move: EnemyMove;
  /** Ожидаемый урон приёма по герою сейчас; 0 — приём без урона. */
  damage: number;
  effects: EnemyMoveEffect[];
  /** Раунды до снятия перезарядки; 0 — приём доступен. */
  cooldown: number;
  /** Длина перезарядки у приёма с негативным эффектом; 0 — перезарядки нет. */
  cooldownRounds: number;
  /** Подсчёт урона по шагам. */
  breakdown: EnemyMoveBreakdown;
  /** Наложения с шансом и числами. */
  details: EnemyMoveEffectDetail[];
  /** Особенности приёма. */
  notes: string[];
}

/** Параметры врага для сводки и списка приёмов: всё считается теми же функциями, что и бой. */
export interface EnemyReadout {
  /** Характеристики СИЛ/ЛОВ/ИНТ врага. */
  stats: MonsterStats;
  /** Броня без защиты и с защитой врага. */
  armorBase: number;
  armor: number;
  guard: boolean;
  /** Ход, который монстр уже объявил на этот раунд; null — ход выберет в своём действии. */
  announced: EnemyMove | null;
  /** Ход, который монстр выполнит в своём следующем действии при текущем состоянии; null — монстр мёртв, бой окончен или ход пропущен. */
  next: EnemyMove | null;
  /** Почему монстр пропустит ход (сон, оглушение и т.п.): текст из лога прогноза. */
  nextSkipNote: string | null;
  evade: number;
  /** Стойкость к негативным эффектам: род, босс, эффекты снаряжения. */
  resist: number;
  fortify: number;
  magicResist: number;
  /** Магический барьер врага: текущий и максимальный; 0 — барьера нет. */
  barrier: number;
  barrierMax: number;
  ap: number;
  moves: EnemyMoveView[];
}

export function enemyReadout(b: BattleState): EnemyReadout {
  const e = b.enemy;
  const depleted = effectsDepleted(b);
  const effectResist = combineChances([monsterTenacity(enemyStats(b).str), depleted ? 0 : eChance(b, "resist")]);
  const resist = 1 - (1 - raceEffectResist(e.def.race)) * (1 - (b.isBoss ? BOSS_EFFECT_RESIST : 0)) * (1 - effectResist);
  const effectFortify = depleted ? 0 : eChance(b, "fortify");
  const fortify = 1 - (1 - enemyFortifyBase(b)) * (1 - effectFortify);
  const magicResist = enemyMagicResist(b, true);
  const list = [...new Set(e.moves.length ? e.moves : e.def.moves)];
  return {
    armorBase: enemyArmorNow({ ...e, guard: false }),
    armor: enemyArmorNow(e),
    guard: e.guard,
    evade: enemyEvade(b),
    stats: enemyStats(b),
    resist,
    fortify,
    magicResist,
    barrier: e.barrier ?? 0,
    barrierMax: e.barrierMax ?? 0,
    ap: e.ap,
    announced: e.announced ?? null,
    ...(() => {
      const p = predictEnemyTurn(b);
      return { next: p.move, nextSkipNote: p.skipNote };
    })(),
    moves: list.map((move) => {
      const breakdown = enemyMoveBreakdown(b, move);
      const details = enemyMoveEffectDetails(b, move);
      return {
        move,
        damage: Math.round(breakdown.expected),
        effects: details.map(({ id, half }) => ({ id, half })),
        cooldown: enemyMoveCooldownLeft(b, move),
        cooldownRounds: ENEMY_COOLDOWN_MOVES.includes(move) ? ENEMY_MOVE_COOLDOWN : 0,
        breakdown,
        details,
        notes: enemyMoveNotes(b, move),
      };
    }),
  };
}

export function enemyStep(b0: BattleState): BattleState {
  if (b0.over || b0.queue[b0.idx] !== "e") return b0;
  const b = clone(b0);
  b.enemy.guard = false;
  const e = b.enemy;
  /* Мимик-малыш спит, пока его не ранили: ход проходит без действий. */
  if (e.dormant && e.def.id === "mimic_larva") {
    push(b, `${e.def.name} спит и не двигается.`, "e");
    advance(b);
    return b;
  }
  if (e.statuses.stunAp > 0) {
    e.statuses.stunAp--;
    push(b, `${e.def.name} оглушён и пропускает ход.`, "p");
    advance(b);
    return b;
  }
  /* Целебный дождь: один ход врага пропущен. */
  if ((e.statuses.skipTurn ?? 0) > 0) {
    e.statuses.skipTurn = 0;
    push(b, `${e.def.name} не может действовать: Целебный дождь держит его.`, "p");
    advance(b);
    return b;
  }
  /* Обманка: на один ход — с шансом 20% удар героя вдвое слабее атаки и ход врага окончен. */
  if ((e.statuses.feint ?? 0) > 0) {
    e.statuses.feint = 0;
    if (Math.random() < 0.2) {
      const { d: fd, crit: fc } = calcWeaponRoll(b, 0.5);
      push(b, `Обманка: ${e.def.name} ловится на ложный замах.`, "p");
      hitEnemy(b, fd, "phys", ` [Обманка]${critTag(fc)}`);
      if (!finishIfEnemyDead(b)) advance(b);
      return b;
    }
  }
  /* Размах: удар врага в начале его хода по герою, 3×М(СИЛ). */
  if ((e.statuses.swingDmg ?? 0) > 0) {
    const swing = e.statuses.swingDmg ?? 0;
    e.statuses.swingDmg = 0;
    push(b, `${e.def.name} отвечает ударом Размаха.`, "e");
    incoming(b, swing, "phys", `${e.def.name} бьёт Размахом`);
    if (b.over) return b;
  }
  if (e.statuses.fear > 0) {
    e.statuses.fear--;
    e.guard = true;
    flash(b, "e", "guard", 0);
    push(b, `${e.def.name} в страхе автоматически уходит в защиту.`, "p");
    advance(b);
    return b;
  }
  /* Свиток ужаса / световая бомба: враг не выходит из обороны. */
  if (e.forceGuard > 0) {
    e.forceGuard -= 1;
    e.guard = true;
    flash(b, "e", "guard", 0);
    push(b, `${e.def.name} держит защиту от ужаса${e.forceGuard > 0 ? ` (осталось ${e.forceGuard} ход)` : ""}.`, "p");
    advance(b);
    return b;
  }

  /* Крыса зовёт стаю: при половине ОЗ лечится и делает лишний ход (раз за бой). */
  if (e.def.id === "vermin" && ratCallDue(e.hp, e.maxHp, !!e.ruleUsed)) {
    e.ruleUsed = true;
    const heal = healEnemy(b, Math.round(e.maxHp * RAT_CALL_HEAL_SHARE));
    push(b, `${e.def.name} зовёт стаю: +${heal} ОЗ и лишний ход.`, "e");
    b.queue.splice(b.idx + 1, 0, "e");
  }
  /* Горгулья при 30% ОЗ застывает: лечит 20% макс. ОЗ, а до её следующего хода физический урон не проходит. Раз за бой. */
  if (e.def.id === "gargoyle" && !e.petrifyUsed && e.hp > 0 && e.hp <= e.maxHp * 0.3) {
    e.petrifyUsed = true;
    e.statuses.petrified = 1;
    const heal = healEnemy(b, Math.round(e.maxHp * 0.2));
    push(b, `${e.def.name} окаменевает: +${heal} ОЗ, физический урон не проходит до её следующего хода.`, "e");
    advance(b);
    return b;
  }
  /* Гоблин-разведчик ниже 30% ОЗ отступает: ход пропущен, уклонение +25% на 2 хода. Раз за бой. */
  if (e.def.id === "goblin_scout" && !e.retreatUsed && e.hp > 0 && e.hp < e.maxHp * 0.3) {
    e.retreatUsed = true;
    e.statuses.retreatEvade = 2;
    push(b, `${e.def.name} отступает в тень: ход пропущен, уклонение +25% на 2 хода.`, "e");
    advance(b);
    return b;
  }
  const chill = enemyChill(b);
  /* Пророк уже объявил ход в начале раунда; остальные выбирают ход сейчас. */
  /* Объявленный ход выполняется, только если он всё ещё доступен; иначе ход выбирается заново. */
  /* Тупая хитрость: в ход после замаха огр бьёт или кидает камень, без выбора. */
  const move = planEnemyMove(b);
  /* Ловушка Охотника срабатывает на действие врага выбранного типа, до его удара. */
  if (b.enemy.statuses.trap && trapMatches(b.enemy.statuses.trap, move)) springTrap(b, `${e.def.name} начинает ход`);
  if (b.over) return b;
  e.announced = null;
  /* Стойка защиты — предыдущий ход врага. */
  const fromGuard = e.lastMove === "guard";
  e.lastMove = move;
  if (e.def.id === "devourer" && fromGuard && move === "attack" && e.hp > 0) {
    devourerStanceStrike(b);
    if (b.over) return b;
  }
  e.actsTaken = (e.actsTaken ?? 0) + 1;
  armEnemyCooldown(b, move);
  const isStrikeMove = STRIKE_MOVES.includes(move);
  /* Промах запоминается только на один ход: после решения флаг снимаем. */
  e.lastMiss = false;
  /* Базовый удар — обычный параметр; усиления от эффектов при истощении не работают. */
  /* Бросок и крит — случайные; дальше тот же путь, что у подсказки (enemyMoveRaw). */
  const roll = randInt(e.atk[0], e.atk[1]) + (e.def.id === "kobold" ? (e.noise ?? 0) * e.level : 0);
  const eCritChance = enemyCritChance(b);
  const eCrit = (eCritChance > 0 && Math.random() < eCritChance) || !!e.critNext;
  e.critNext = false;
  if (eCrit) push(b, `${e.def.name} наносит критический удар!`, "e");
  const critNow: EnemyCrit | null = eCrit ? { factor: enemyCritMult(b), label: "Критический удар", note: "" } : null;
  let base = enemyMoveRaw(b, move, roll, critNow).value;
  const resistChance = playerResistChance(b);
  const hpBeforeMove = b.p.hp;
  /* Засада: первая атака мимика не уклоняется; у сундука она же накладывает кровотечение. */
  const ambushStrike = (e.def.id === "mimic_chest" || e.def.id === "mimic_elder") && !!e.ambushFirst && STRIKE_MOVES.includes(move);
  e.ambushLive = ambushStrike;
  /* Плачущая тень: броня не держит больше половины её удара. */
  b.piercing = e.def.id === "wraith";

  b.strikeEvaded = false;
  switch (move) {
    case "guard": {
      /* Истощение гасит эффекты, но стойка — обычное действие. */
      e.guard = true;
      flash(b, "e", "guard", 0);
      push(b, `${e.def.name} уходит в глухую защиту.`, "e");
      break;
    }
    case "heavy": {
      push(b, `${e.def.name} обрушивает сокрушительный удар!`, "e");
      const landed = incoming(b, Math.round(base * 1.7 * chill), "phys", `${e.def.name} пробивает с плеча`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0) {
        b.p.statuses.beat = Math.max(b.p.statuses.beat, BEAT_ROUNDS);
        push(b, `Побои: урон по тебе +20% на ${BEAT_ROUNDS} раунда.`, "e");
      }
      /* Гнилой ходок: тяжёлый удар снимает слой брони на два раунда. */
      if (e.def.id === "husk" && b.p.hp > 0) {
        const stacks = nextRotStacks(b.p.statuses.rot ?? 0);
        b.p.statuses.rot = stacks;
        b.p.statuses.rotRounds = ROT_ROUNDS;
        push(b, `Гниение: броня −${stacks} на ${ROT_ROUNDS} раунда.`, "e");
      }
      break;
    }
    case "prepare": {
      e.statuses.prepRounds = 2;
      push(b, `${e.def.name} готовится: если ты не ушёл в защиту, его следующий удар не промахнётся.`, "e");
      break;
    }
    case "trick": {
      e.statuses.trickWindup = 1;
      e.moveUntil = { ...(e.moveUntil ?? {}), trick: b.round + 3 };
      push(b, `${e.def.name} замахивается тупой хитростью: в следующий ход ударит или кинет камень.`, "e");
      break;
    }
    case "trick_strike": {
      e.statuses.trickWindup = 0;
      const heroGuard = !!b.p.guard;
      if (Math.random() < 0.5) {
        const mult = heroGuard ? 2 : 3;
        push(b, `${e.def.name} бьёт тупой хитростью: урон ×${mult}!`, "e");
        incoming(b, Math.round(base * mult * chill), "phys", `${e.def.name} бьёт тупой хитростью`);
      } else {
        const dmg = heroGuard ? base : Math.round(base / 2);
        const stunRounds = heroGuard ? 2 : 1;
        push(b, `${e.def.name} кидает камень${heroGuard ? "" : " (урон пополам)"}.`, "e");
        const landed = incoming(b, Math.round(dmg * chill), "phys", `${e.def.name} кидает камень`, false);
        if (landed && b.p.hp > 0) {
          b.p.statuses.stunAp = Math.min(4, b.p.statuses.stunAp + stunRounds);
          push(b, `Камень оглушает тебя на ${stunRounds} хода.`, "e");
        }
      }
      break;
    }
    case "wound": {
      const landed = incoming(b, Math.round(base * 0.9 * chill), "phys", `${e.def.name} рвёт плоть`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0 && !hasLeg(b, "titan_heart") && Math.random() > resistChance) {
        const stacks = applyPlayerDot(b, "wound", 3, dotSkillTick("bleed", e.level));
        if (stacks > 0) push(b, `Открылось кровотечение на 3 раунда, наложений ${stacks}.`, "e");
      } else if (landed && b.p.hp > 0) {
        push(b, "Твоя сила сдерживает рану — кровотечения нет.", "p");
      }
      break;
    }
    case "riddle":
    case "curse": {
      /* Загадка: сначала барьер 10 × уровень, затем то же проклятие, что у порчи. */
      if (move === "riddle") {
        e.barrierMax = 10 * e.level;
        e.barrier = e.barrierMax;
        push(b, `${e.def.name} задаёт загадку: маг. барьер ${e.barrier}.`, "e");
      }
      const landed = incoming(b, Math.round(base * 0.7 * chill), "magic", move === "riddle" ? `${e.def.name} шепчет загадку` : `${e.def.name} шепчет анафему`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0 && Math.random() > resistChance) {
        if (!immuneNote(b, "curse")) {
          setPlayerTick(b, "curse", 3, dotSkillTick("curse", e.level));
          b.p.statuses.cursePower = Math.max(b.p.statuses.cursePower ?? 0, 30);
          if (move === "riddle") b.p.statuses.riddleCurse = 1;
          push(b, move === "riddle"
            ? "Проклятие загадки висит 3 раунда: твой урон снижен на 30%. Снятый барьер снимает его."
            : "Проклятие висит 3 раунда: твой урон снижен на 30%.", "e");
        }
      } else if (landed && b.p.hp > 0) {
        push(b, "Стойкость отбрасывает проклятие.", "p");
      }
      break;
    }
    case "drain": {
      const d = Math.round(base * 0.95 * chill);
      if (incoming(b, d, "magic", `${e.def.name} вытягивает жизненную силу`)) {
        const heal = healEnemy(b, Math.max(2, Math.round(d * 0.5)));
        push(b, `${e.def.name} восстанавливает себе ${heal} ОЗ.`, "e");
        b.p.statuses.drain = Math.max(b.p.statuses.drain, DRAIN_ROUNDS);
        push(b, `Иссушение: ${DRAIN_ROUNDS} раунда, герой теряет долю ОЗ, враг лечится.`, "e");
      }
      break;
    }
    case "sunder": {
      const landed = incoming(b, Math.round(base * 1.15 * chill), "phys", `${e.def.name} бьёт по швам доспеха`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0) {
        b.p.statuses.shatter = Math.max(b.p.statuses.shatter, SHATTER_ROUNDS);
        push(b, `Разрушение: укрепление, магическое сопротивление и стойкость −25% на ${SHATTER_ROUNDS} раунда.`, "e");
        if (!immuneNote(b, "sunder")) {
          const breakAmount = enemySunderBreak(b.enemy.level);
          b.p.statuses.sundered = Math.min(8, b.p.statuses.sundered + breakAmount);
          push(b, `Твоя броня промята (−${breakAmount} к защите, всего −${b.p.statuses.sundered} до конца боя).`, "e");
        }
      }
      break;
    }
    case "roar": {
      if (!immuneNote(b, "sealItems")) {
        b.p.statuses.sealItems = Math.max(b.p.statuses.sealItems, MUTE_ROUNDS);
        b.p.statuses.roarRounds = MUTE_ROUNDS;
        push(b, `${e.def.name} ревёт: немота на ${MUTE_ROUNDS} раунда, твой физический урон −50%.`, "e");
      }
      break;
    }
    case "fire_breath": {
      e.statuses.breathWindup = 1;
      push(b, `${e.def.name} набирает воздух: в начале своего следующего хода выдохнет пламя.`, "e");
      break;
    }
    case "bell_stun": {
      const landed = incoming(b, Math.round(base * 1.1 * chill), "magic", `${e.def.name} бьёт в погребальный колокол`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0 && Math.random() > resistChance) {
        if (!immuneNote(b, "stun")) {
          b.p.statuses.stunAp = 1;
          push(b, "Звон парализует волю: −1 ход в следующем раунде!", "e");
        }
      } else if (landed && b.p.hp > 0) {
        push(b, "Ты выдерживаешь удар колокола без потери хода.", "p");
      }
      break;
    }
    case "intimidate": {
      const blockAttack = immuneNote(b, "sealAttack");
      const blockSkills = immuneNote(b, "sealSkills");
      if (!blockAttack) b.p.statuses.sealAttack = 1;
      if (!blockSkills) b.p.statuses.sealSkills = 1;
      b.p.statuses.weaken = Math.max(b.p.statuses.weaken, WEAKEN_ROUNDS);
      push(b, `Ослабление: урон от характеристик −25% на ${WEAKEN_ROUNDS} раунда.`, "e");
      if (!blockAttack || !blockSkills) push(b, `${e.def.name} давит волей: в следующий ход нельзя ни атаковать, ни применять приёмы.`, "e");
      break;
    }
    case "darkness": {
      if (!immuneNote(b, "darkness")) {
        b.p.statuses.darkness = 1;
        push(b, `${e.def.name} сгущает мрак: до конца раунда половина твоих атак уходит в пустоту.`, "e");
      }
      break;
    }
    case "cold_touch": {
      const landed = incoming(b, Math.round(base * 1.1 * chill), "magic", `${e.def.name} касается холодом`, false, true);
      if (landed) {
        push(b, "Холодное касание проходит сквозь броню и любое сопротивление.", "e");
        b.p.statuses.slow = Math.max(b.p.statuses.slow, SLOW_ROUNDS);
        push(b, `Замедление: −1 ход в раунде на ${SLOW_ROUNDS} раунда.`, "e");
        if (!immuneNote(b, "noHeal")) {
          b.p.statuses.noHeal = Math.max(b.p.statuses.noHeal, 2);
          if (b.p.hp > 0) push(b, "Стужа в костях: два хода лечение не действует.", "e");
        }
      }
      break;
    }
    case "heat": {
      e.statuses.heat = 3;
      push(b, `${e.def.name} накаляет шлак: три хода атаки жгут огнём, броня вдвое ниже.`, "e");
      const landed = incoming(b, Math.round(base * chill), "phys", `${e.def.name} бьёт раскалённым шлаком`);
      if (!landed) e.lastMiss = true;
      break;
    }
    case "mark": {
      e.statuses.markRounds = 3;
      push(b, `${e.def.name} ставит метку: два следующих хода не промахнётся.`, "e");
      break;
    }
    case "fire_arrow": {
      const landed = incoming(b, Math.round((base + 10 * e.level) * chill), "phys", `${e.def.name} пускает огненную стрелу`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0 && Math.random() > resistChance) {
        if (!immuneNote(b, "burn")) {
          setPlayerTick(b, "burn", statusRounds(b, 3), 5 + 2 * e.level);
          push(b, `Огненная стрела поджигает: 3 хода горения, ${5 + 2 * e.level} за тик.`, "e");
        }
      }
      break;
    }
    case "hell_force": {
      const landed = incoming(b, Math.round(base * 2 * chill), "magic", `${e.def.name} обрушивает силу ада`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0 && Math.random() > resistChance) {
        if (!immuneNote(b, "burn")) {
          setPlayerTick(b, "burn", statusRounds(b, 4), dotSkillTick("burn", e.level));
          push(b, "Сила ада поджигает: 4 раунда горения.", "e");
        }
      }
      break;
    }
    case "poison": {
      const landed = incoming(b, Math.round(base * 0.85 * chill), "phys", `${e.def.name} впивается зубами`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0 && !hasLeg(b, "titan_heart") && Math.random() > resistChance) {
        const stacks = applyPlayerDot(b, "poison", 3, dotSkillTick("poison", e.level));
        if (stacks > 0) push(b, `Яд разъедает кровь: отравление на 3 раунда, наложений ${stacks}.`, "e");
      } else if (landed && b.p.hp > 0) {
        push(b, "Кровь выжигает яд на лету.", "p");
      }
      break;
    }
    case "multi": {
      /* Крысиный рой кусает на одну укусу больше — третьей. */
      const bites = e.def.id === "rat_swarm" ? 3 : 2;
      const labels = ["бьёт первым выпадом", "добивает вторым", "кусает третьим"];
      let landedAll = true;
      for (let i = 0; i < bites; i++) {
        if (i > 0 && b.p.hp <= 0) {
          landedAll = false;
          break;
        }
        if (!incoming(b, Math.round(base * 0.65 * chill), "phys", `${e.def.name} ${labels[i]}`)) {
          landedAll = false;
          break;
        }
      }
      e.lastMiss = !landedAll;
      break;
    }
    case "web": {
      /* Опутывание: удар и паутина; пока герой опутан, он может только выбраться. */
      const landed = incoming(b, Math.round(base * 0.6 * chill), "phys", `${e.def.name} опутывает тебя`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0 && Math.random() > resistChance) {
        b.p.statuses.webbed = 1;
        push(b, `Ты опутан паутиной: можно только выбраться (${STAMINA_STRUGGLE} выносливости).`, "e");
      } else if (landed && b.p.hp > 0) {
        push(b, "Стойкость рвёт паутину на лету.", "p");
      }
      break;
    }
    case "spit": {
      /* Харчок: удар и яд на 3 раунда; пока яд держится, действия героя стоят +5 выносливости. */
      const landed = incoming(b, Math.round(base * 0.6 * chill), "phys", `${e.def.name} харкает в тебя`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0 && !hasLeg(b, "titan_heart") && Math.random() > resistChance) {
        const stacks = applyPlayerDot(b, "poison", 3, dotSkillTick("poison", e.level));
        if (stacks > 0) {
          b.p.statuses.spit = 3;
          push(b, `Харчок: яд на 3 раунда, наложений ${stacks}. Твои действия стоят +5 выносливости.`, "e");
        }
      } else if (landed && b.p.hp > 0) {
        push(b, "Стойкость отбрасывает яд.", "p");
      }
      break;
    }
    case "seal_items": {
      if (!immuneNote(b, "sealItems")) {
        b.p.statuses.sealItems = MUTE_ROUNDS;
        push(b, `${e.def.name} накладывает Немоту: свитки, магические приёмы и спец-приём запрещены на ${MUTE_ROUNDS} раунда.`, "e");
      }
      break;
    }
    case "seal_skills": {
      if (!immuneNote(b, "sealSkills")) {
        b.p.statuses.sealSkills = 1;
        push(b, `${e.def.name} накладывает Печать забвения: приёмы запрещены в твой следующий ход.`, "e");
      }
      break;
    }
    case "seal_attack": {
      if (!immuneNote(b, "sealAttack")) {
        b.p.statuses.sealAttack = 1;
        push(b, `${e.def.name} накладывает Печать оков: обычная атака запрещена в твой следующий ход.`, "e");
      }
      break;
    }
    case "terror": {
      const landed = incoming(b, Math.round(base * 0.6 * chill), "magic", `${e.def.name} рычит тебе в лицо`);
      if (!landed) e.lastMiss = true;
      if (landed && b.p.hp > 0 && Math.random() > resistChance) {
        if (!immuneNote(b, "fear")) applyHeroFear(b, "Страх на раунд: в свой ход ты сам встаёшь в защиту. Атаки и приёмы закрыты, сумка и побег доступны.");
        e.guard = true;
        flash(b, "e", "guard", 0);
      }
      break;
    }
    default: {
      /* Летучая мышь-вампир: два укуса по половине урона. Если первый ушёл, второй проходит без уклонения. */
      if (e.def.id === "bat_vampire" && move === "attack") {
        const bite = Math.round(base * 0.5 * chill);
        const first = incoming(b, bite, "phys", `${e.def.name} кусает`);
        if (!first) e.lastMiss = true;
        if (b.p.hp > 0 && b.enemy.hp > 0) {
          e.ambushLive = !first;
          incoming(b, bite, "phys", `${e.def.name} кусает второй раз`);
          e.ambushLive = false;
        }
        break;
      }
      const landed = incoming(b, Math.round(base * chill), "phys", `${e.def.name} атакует`);
      if (!landed) e.lastMiss = true;
      /* Гоблин-воин: попал — ещё два удара в этот ход, а обычная атака недоступна два хода. */
      if (landed && e.def.id === "goblin_warrior" && move === "attack" && b.p.hp > 0) {
        push(b, `${e.def.name} разгоняется: ещё два удара в этот ход!`, "e");
        for (let i = 0; i < 2 && b.p.hp > 0 && b.enemy.hp > 0; i++) {
          incoming(b, Math.round(base * chill), "phys", `${e.def.name} бьёт снова`);
        }
        e.moveUntil = { ...(e.moveUntil ?? {}), attack: b.round + 3 };
      }
    }
  }

  /* Паук-охотник: если герой уклонился от её удара, она сразу бьёт ещё раз. */
  if (e.def.id === "spider_hunter" && isStrikeMove && b.strikeEvaded && b.p.hp > 0 && b.enemy.hp > 0) {
    push(b, `${e.def.name} преследует уклонившегося героя и бьёт снова!`, "e");
    incoming(b, Math.round(base * chill), "phys", `${e.def.name} преследует`);
  }
  /* Гарпия: при атаке с шансом 25% ещё один удар. */
  if (e.def.id === "harpy" && move === "attack" && b.p.hp > 0 && b.enemy.hp > 0 && Math.random() < 0.25) {
    push(b, `${e.def.name} срывается в повторную атаку!`, "e");
    incoming(b, Math.round(base * chill), "phys", `${e.def.name} бьёт второй раз`);
  }
  /* Накал шлака: пока он держится, каждая атака добавляет огонь 5 × уровень. */
  if ((e.statuses.heat ?? 0) > 0 && STRIKE_MOVES.includes(move) && !e.lastMiss && b.p.hp > 0 && b.enemy.hp > 0) {
    incoming(b, 5 * e.level, "magic", `${e.def.name} жжёт огнём раскалённого шлака`);
  }
  /* Засада кончилась первой атакой; у сундука она же накладывает кровотечение 5 × уровень. */
  if (ambushStrike) {
    e.ambushFirst = false;
    e.ambushLive = false;
    if (e.def.id === "mimic_chest" && !e.lastMiss && b.p.hp > 0 && Math.random() > resistChance) {
      const stacks = applyPlayerDot(b, "wound", 3, 5 * e.level);
      if (stacks > 0) push(b, `Засада: кровотечение 3 раунда, ${5 * e.level} за тик.`, "e");
    }
  }
  /* Родовые последствия удара: вампиризм, кровь, страх, яд, огонь. */
  if (!e.lastMiss && b.p.hp < hpBeforeMove) {
    applyRaceStrike(b, isStrikeMove, Math.round(base * chill), resistChance);
  }

  const magicMove = ["curse", "drain", "bell_stun", "terror"].includes(move);
  const eVamp = (magicMove ? eEffect(b, "magic_vamp") : eEffect(b, "vamp") + eEffect(b, "vamp_str")) / 100;
  if (eVamp > 0 && e.hp > 0 && b.p.hp > 0) {
    const heal = healEnemy(b, Math.max(1, Math.round(base * chill * eVamp)));
    if (heal > 0) push(b, `${e.def.name} восстанавливает ${heal} ОЗ от удара.`, "e");
  }
  const eStun = eChance(b, "stun_chance");
  if (eStun > 0 && b.p.hp > 0 && Math.random() < eStun) {
    if (!immuneNote(b, "stun")) {
      b.p.statuses.stunAp = Math.max(b.p.statuses.stunAp, 1);
      push(b, `${e.def.name} оглушает тебя: −1 ход в следующем раунде.`, "e");
    }
  }
  /* «Без рода», сильный: регенерация в конце своего хода. */
  if (e.def.race === "none" && e.mtype === "strong" && e.hp > 0 && e.hp < e.maxHp && b.p.hp > 0) {
    const heal = healEnemy(b, noneStrongRegen(e.level));
    if (heal > 0) push(b, `${e.def.name} регенерирует ${heal} ОЗ в конце своего хода.`, "e");
  }
  if (b.over) return b;
  advance(b);
  return b;
}

/* ═══════════  ЖИВАЯ СВОДКА ХАРАКТЕРИСТИК  ═══════════ */

export interface Modifier {
  id: string;
  label: string;
  /** Множитель (1 = не меняет) либо плоская прибавка. */
  mult?: number;
  flat?: number;
  good: boolean;
  rounds?: number;
  detail: string;
}

export interface CombatReadout {
  biome: BiomeId;
  /** Дополнительный шанс промаха физическим ударом из-за среды. */
  missChance: number;
  /** Урон оружия без модификаторов. */
  baseMin: number;
  baseMax: number;
  /** Урон с учётом всех активных эффектов, до брони врага. */
  dmgMin: number;
  dmgMax: number;
  dmgAvg: number;
  /** Урон после брони и защит врага — то, что реально увидит противник. */
  effMin: number;
  effMax: number;
  /** Урон текущего приёма по этому врагу сейчас (null, если приёма нет). */
  techMin: number | null;
  techMax: number | null;
  /** Что прилетит мне: диапазон после моей брони. */
  inMin: number;
  inMax: number;
  /** То же в глухой защите. */
  armor: number;
  armorBase: number;
  evade: number;
  crit: number;
  critDamage: number;
  tenacity: number;
  magicResist: number;
  fortify: number;
  ap: number;
  apBase: number;
  /** Выносливость сейчас и на раунд. */
  stamina: number;
  staminaMax: number;
  resist: number;
  dmgMods: Modifier[];
  defMods: Modifier[];
  enemyMods: Modifier[];
}

function multOf(list: Modifier[]) {
  return list.reduce((m, x) => m * (x.mult ?? 1), 1);
}
function flatOf(list: Modifier[]) {
  return list.reduce((m, x) => m + (x.flat ?? 0), 0);
}

/**
 * Сводка боя пересчитывается на каждое изменение состояния:
 * проклятие, ярость, скорость, каменная кожа и прочие эффекты
 * сразу видны в числах урона и защиты.
 */
export function combatReadout(b: BattleState, tech: WeaponSkillDef | null = b.p.weaponSkill): CombatReadout {
  const st = b.p.stats;
  const strFlat = Math.round(statDamage(st.str, b.p.passives) * weakMult(b)) + (b.p.weaponAgi ? st.agi * weakMult(b) : 0);
  const baseMin = b.p.hit[0] + strFlat;
  const baseMax = b.p.hit[1] + strFlat;

  const dmgMods: Modifier[] = [];
  if (b.biome === "ice")
    dmgMods.push({ id: "biome_ice", label: "Ледяные просторы", mult: 0.75, good: false, detail: "Физические удары оружием слабее на 25%." });
  if (b.p.passives.includes("heavy_hand"))
    dmgMods.push({ id: "heavy_hand", label: "Тяжёлая рука", flat: 3, good: true, detail: "+3 к урону каждым ударом." });
  const might = b.p.rareAffixes.filter((x) => x === "might").length;
  const mightDamage = rarePower(b, "might", "damage");
  const effectDamage = effectPower(b, "armor_damage") / 100 + (hasPassive(b, "arch_bulwark_10") ? 0.5 : 0);
  if (effectDamage > 0 && b.p.armor > 0)
    dmgMods.push({ id: "armor_damage", label: "Наступление", flat: Math.round(b.p.armor * effectDamage), good: true, detail: `+${Math.round(effectDamage * 100)}% брони к урону.` });
  const rageSteps = Math.min(10, Math.floor(missingHpRatio(b) * 10));
  const gearRageBonus = (effectPower(b, "rage") / 100) * rageSteps;
  const missingBonus = gearRageBonus + ((b.p.stats.str * effectPower(b, "might")) / 100) * weakMult(b) +
    (effectPower(b, "missing_hp_damage") / 100) * Math.min(10, Math.floor(missingHpRatio(b) * 10)) +
    (hasPassive(b, "arch_barbarian_5") ? Math.floor(missingHpRatio(b) * 10) * 0.04 : 0);
  if (b.p.statuses.bulwarkStrike > 0) dmgMods.push({ id: "bulwark_strike", label: "Стойка бастиона", flat: b.p.statuses.bulwarkStrike, good: true, detail: "Следующая обычная атака получит этот урон от брони стойки." });
  if (missingBonus > 0) dmgMods.push({ id: "missing_hp", label: "Ярость/Мощь", mult: 1 + missingBonus, good: true, detail: "Недостающее здоровье и Сила усиливают удар." });
  const enemyMissingBonus = (effectPower(b, "enemy_missing_damage") / 100) * Math.min(10, Math.floor(enemyMissingRatio(b) * 10)) +
    (hasPassive(b, "arch_barbarian_10") && enemyMissingRatio(b) >= 0.5 ? 0.35 : 0);
  if (enemyMissingBonus > 0) dmgMods.push({ id: "enemy_missing", label: "Добивание", mult: 1 + enemyMissingBonus, good: true, detail: "Раненый враг получает больше урона." });
  if (b.p.gearHands === 2) {
    const two = effectPower(b, "two_hand_damage") / 100 + (hasPassive(b, "arch_barbarian_5") ? 0.25 : 0);
    if (two > 0) dmgMods.push({ id: "two_hand", label: "Двуручный хват", mult: 1 + two, good: true, detail: "Двуручное оружие бьёт сильнее." });
  }
  if (b.round <= 2 && effectPower(b, "first_strike") > 0)
    dmgMods.push({ id: "first_strike", label: "Первый удар", mult: 1 + effectPower(b, "first_strike") / 100, good: true, detail: `+${effectPower(b, "first_strike")}% урона в первые 2 раунда.` });
  const debuffBonus = (effectPower(b, "debuff_damage") / 100) * Math.min(4, enemyDebuffCount(b)) +
    0;
  if (debuffBonus > 0) dmgMods.push({ id: "debuff_damage", label: "Удар по слабому", mult: 1 + debuffBonus, good: true, detail: "Негативные эффекты врага усиливают твой урон." });
  if (might)
    dmgMods.push({ id: "might", label: "Тяжесть стали", flat: mightDamage, good: true, detail: `+${mightDamage} к урону (свойств: ${might}).` });

  if (b.p.statuses.rage > 0)
    dmgMods.push({
      id: "rage",
      label: "Ярость",
      mult: 1 + 0.10 * Math.min(10, Math.floor(missingHpRatio(b) * 10)),
      good: true,
      rounds: b.p.statuses.rage,
      detail: "+10% урона за каждые 10% недостающего ОЗ.",
    });
  if (b.p.statuses.curse > 0)
    dmgMods.push({
      id: "curse",
      label: "Проклятие",
      mult: 1 - (b.p.statuses.cursePower ?? 30) / 100,
      good: false,
      rounds: isBattleCurse(b.p.statuses.curse) ? undefined : b.p.statuses.curse,
      detail: `Снижает ваш урон на ${b.p.statuses.cursePower ?? 30}%${isBattleCurse(b.p.statuses.curse) ? " до конца боя" : ""}.`,
    });
  if ((b.p.statuses.weakness ?? 0) > 0) {
    const wk = b.p.statuses.weakness ?? 0;
    dmgMods.push({
      id: "weakness",
      label: "Слабость",
      mult: weaknessMult(wk),
      good: false,
      detail: `Вампир изматывает: урон от обычных атак −${Math.round(WEAKNESS_STEP * wk * 100)}% (наложений ${wk}). Приёмы не затронуты.`,
    });
  }
  if (b.p.passives.includes("relentless") && b.p.hp < b.p.maxHp * 0.35)
    dmgMods.push({
      id: "relentless",
      label: "Неумолимый",
      mult: 1.5,
      good: true,
      detail: "Ниже 35% здоровья удары в полтора раза сильнее.",
    });
  if (b.p.legendaryPassives.includes("executioner") && b.enemy.hp <= b.enemy.maxHp * 0.5)
    dmgMods.push({
      id: "executioner",
      label: "Приговор слабым",
      mult: 1.35,
      good: true,
      detail: "Противник ниже половины здоровья: урон +35%.",
    });

  const totalFlat = flatOf(dmgMods);
  const totalMult = multOf(dmgMods);
  const rawMin = Math.max(1, Math.round((baseMin + totalFlat) * totalMult));
  const rawMax = Math.max(1, Math.round((baseMax + totalFlat) * totalMult));

  /* Что останется после брони и защит противника: тот же конвейер, что и при ударе. */
  const pierceNext = (b.p.statuses.nextPierce ?? 0) > 0;
  const effMin = damageAfterEnemyDefense(b, rawMin, "phys", { preview: true, pierce: pierceNext });
  const effMax = damageAfterEnemyDefense(b, rawMax, "phys", { preview: true, pierce: pierceNext });

  /* Приём сейчас: тот же бросок с бонусом приёма и множителем навыков. Магия и пробивание — без брони. */
  const techSkill = tech;
  let techMin: number | null = null;
  let techMax: number | null = null;
  if (techSkill) {
    if (techSkill.effect === "double_attack" || techSkill.effect === "berserk_vortex") {
      /* Каждый из ударов — обычная атака: без бонуса приёма и без пассивного раскрытия техники. */
      const hits = techSkill.effect === "berserk_vortex" ? 2 : scaleIntegerByLevel(2, techSkill.level ?? 1);
      /* Озлобление: Кровавый вихрь (T4) заполняет его до максимума, Яростный размах (T1) тратит текущие стаки — как в бою. */
      const furyNow = techSkill.effect === "berserk_vortex" && skOn(b, "berserk_t4") ? BERSERK_FURY_MAX
        : techSkill.id === "rage_sweep" && skOn(b, "berserk_t1") ? skc(b, "fury") : 0;
      const furyM = 1 + (furyNow * BERSERK_FURY_PER_STACK) / 100;
      const rawHitMin = Math.round(Math.max(1, Math.round((baseMin + totalFlat) * totalMult)) * furyM);
      const rawHitMax = Math.round(Math.max(1, Math.round((baseMax + totalFlat) * totalMult)) * furyM);
      /* Пробитие берёт только первый удар; остальные идут через броню. */
      const firstMin = damageAfterEnemyDefense(b, rawHitMin, "phys", { preview: true, pierce: pierceNext });
      const firstMax = damageAfterEnemyDefense(b, rawHitMax, "phys", { preview: true, pierce: pierceNext });
      const restMin = damageAfterEnemyDefense(b, rawHitMin, "phys", { preview: true, pierce: false });
      const restMax = damageAfterEnemyDefense(b, rawHitMax, "phys", { preview: true, pierce: false });
      techMin = firstMin + restMin * (hits - 1);
      techMax = firstMax + restMax * (hits - 1);
    } else if (NO_ATTACK_EFFECTS.has(techSkill.effect ?? "") && !DIRECT_DAMAGE_EFFECTS.has(techSkill.effect ?? "")) {
      /* Приём без удара (Подготовка, Пузырь, Целебный дождь и т. п.): урона в превью нет. */
      techMin = null;
      techMax = null;
    } else if (DIRECT_DAMAGE_EFFECTS.has(techSkill.effect ?? "")) {
      /* Прямой магический урон приёма, без броска оружия: как в бою — усиление магии, потом защита врага. */
      const tech = techniqueBonusNow(b, techSkill);
      const raw = techSkill.effect === "eruption" ? 40 : techSkill.effect === "life_draw" ? 10 + tech : 25 + tech;
      /* Стихия: множитель рода цели считается до усиления магии, как в elementalHit. */
      const elemMult = techSkill.element ? enemyElementMult(b, techSkill.element) : 1;
      const boosted = elemMult <= 0 ? 0 : Math.round(Math.round(raw * elemMult) * magicMultNow(b));
      techMin = boosted > 0 ? damageAfterEnemyDefense(b, boosted, "magic", { preview: true }) : 0;
      techMax = techMin;
    } else {
      const kind = techniqueHitKind({ magic: techSkill.magic, effect: techSkill.effect });
      const tech = techniqueBonusNow(b, techSkill);
      const skillM = skillDamageMult(b);
      /* Тень за спиной бьёт сквозь броню: превью считает так же, как удар в бою. */
      const savedIgnore = b.p.statuses.ignoreArmorNow;
      if (techSkill.effect === "shadow_behind") b.p.statuses.ignoreArmorNow = 1;
      const techPierce = kind === "phys" && pierceNext;
      /* Природа и Великан: множители, которые бой применяет к каждому удару (стихия врага — не учтена). */
      const spentCharge = techSkill.id === "nature_strike" ? skc(b, "charge") : 0;
      const prevMult = techniqueExtraMultNow(b, techSkill, spentCharge)
        * (ELEMENTAL_EFFECTS.has(techSkill.effect ?? "") ? elementalBonusNow(b) : 1)
        * (techSkill.id === "nature_strike" ? 1 + (spentCharge * NATURE_CHARGE_PER_STACK) / 100 : 1)
        * (techSkill.effect === "elemental_pair" ? 2 : 1);
      techMin = damageAfterEnemyDefense(b, Math.max(1, Math.round((baseMin + totalFlat + tech) * totalMult * skillM * prevMult)), kind, { preview: true, pierce: techPierce });
      techMax = damageAfterEnemyDefense(b, Math.max(1, Math.round((baseMax + totalFlat + tech) * totalMult * skillM * prevMult)), kind, { preview: true, pierce: techPierce });
      b.p.statuses.ignoreArmorNow = savedIgnore;
    }
  }

  /* Защита */
  const defMods: Modifier[] = [];
  if (b.biome === "swamp")
    defMods.push({ id: "biome_swamp", label: "Болото: лечение −50%", good: false, detail: "Действует на обоих участников. Зелья лечения и поддержки не ослабляются." });
  if (b.biome === "dark")
    defMods.push({ id: "biome_dark", label: "Мрак: промах 25%", good: false, detail: "Дополнительная проверка для физических ударов игрока и врага." });
  if (b.p.statuses.burning > 0)
    defMods.push({ id: "biome_burning", label: `Горение ×${b.p.statuses.burning}`, good: false, detail: `−${fireBurnDamage(b.p.statuses.burning)} ОЗ в начале своего хода; следующий слой −${fireBurnDamage(b.p.statuses.burning + 1)}.` });
  if (b.p.statuses.sundered > 0)
    defMods.push({
      id: "sundered",
      label: "Раскол брони",
      flat: -b.p.statuses.sundered,
      good: false,
      detail: `Броня снижена на ${b.p.statuses.sundered} до конца боя; каждое новое наложение складывается.`,
    });
  if ((b.p.statuses.rot ?? 0) > 0)
    defMods.push({
      id: "rot",
      label: "Гниение",
      flat: -(b.p.statuses.rot ?? 0),
      good: false,
      rounds: b.p.statuses.rotRounds,
      detail: `Броня снижена на ${b.p.statuses.rot} от гниения ходока; новый удар добавляет слой, не больше двух.`,
    });
  if (b.p.statuses.stone > 0)
    defMods.push({
      id: "stone",
      label: "Каменная кожа",
      mult: 0.7,
      good: true,
      rounds: b.p.statuses.stone,
      detail: "Входящий урон −30%.",
    });
  if (b.p.guard)
    defMods.push({ id: "guard", label: "Защита", good: true, detail: "Броня +10 до твоего следующего хода." });
  if (b.p.statuses.smoke > 0)
    defMods.push({
      id: "smoke",
      label: "Дымовая завеса",
      good: true,
      rounds: b.p.statuses.smoke,
      detail: `Следующие ${b.p.statuses.smoke} атаки врага пройдут мимо.`,
    });
  if (b.p.statuses.wound > 0)
    defMods.push({
      id: "wound",
      label: "Кровотечение",
      good: false,
      rounds: b.p.statuses.wound,
      detail: `−${b.p.statuses.woundTick * Math.max(1, b.p.statuses.woundStacks ?? 1)} здоровья в начале каждого твоего хода${(b.p.statuses.woundStacks ?? 1) > 1 ? ` (${b.p.statuses.woundStacks} наложения)` : ""}.`,
    });
  if (b.p.statuses.poison > 0)
    defMods.push({
      id: "poison",
      label: "Отравление",
      good: false,
      rounds: b.p.statuses.poison,
      detail: `−${b.p.statuses.poisonTick * Math.max(1, b.p.statuses.poisonStacks ?? 1)} здоровья в начале каждого твоего хода${(b.p.statuses.poisonStacks ?? 1) > 1 ? ` (${b.p.statuses.poisonStacks} наложения)` : ""}.`,
    });
  if (b.p.statuses.burn > 0)
    defMods.push({ id: "burn", label: "Горение", good: false, rounds: b.p.statuses.burn, detail: `−${b.p.statuses.burnTick} ОЗ в начале твоего хода.` });
  if (b.p.statuses.chill > 0)
    defMods.push({ id: "chill", label: "Обморожение", good: false, rounds: b.p.statuses.chill, detail: `Лечение −50% и −${b.p.statuses.chillTick} ОЗ в начале твоего хода (до сопротивления магии).` });
  if (b.p.statuses.wither > 0)
    defMods.push({ id: "wither", label: "Увядание", good: false, rounds: b.p.statuses.wither, detail: "Любое лечение переходит в магический урон." });
  if (b.p.statuses.fear > 0)
    defMods.push({ id: "fear", label: "Страх", good: false, rounds: b.p.statuses.fear, detail: "В твой ход ты в защите сам. Атаки и приёмы закрыты, сумка доступна." });
  if (b.p.statuses.sealAttack > 0)
    defMods.push({ id: "sealAttack", label: "Печать оков", good: false, rounds: b.p.statuses.sealAttack, detail: "Обычная атака запрещена в этот ход." });
  if (b.p.statuses.sealSkills > 0)
    defMods.push({ id: "sealSkills", label: "Печать забвения", good: false, rounds: b.p.statuses.sealSkills, detail: "Приёмы запрещены в этот ход." });
  if ((b.p.statuses.webbed ?? 0) > 0)
    defMods.push({ id: "webbed", label: "Опутан", good: false, detail: `Паутина: кроме «выбраться» (${STAMINA_STRUGGLE} выносливости) ничего нельзя.` });
  if (b.p.statuses.sealItems > 0)
    defMods.push({ id: "sealItems", label: "Немота", good: false, rounds: b.p.statuses.sealItems, detail: "Расходники запрещены в этот ход." });
  if (b.p.statuses.stunAp > 0)
    defMods.push({
      id: "stun",
      label: "Оглушение",
      good: false,
      rounds: b.p.statuses.stunAp,
      detail: `Пропуск ${b.p.statuses.stunAp} следующего хода.`,
    });
  if (b.p.legendaryPassives.includes("immortal_pact") && !b.p.immortalUsed)
    defMods.push({
      id: "immortal",
      label: "Печать бессмертия",
      good: true,
      detail: "Один раз за бой смертельный удар оставит 18 ОЗ и даст Защиту.",
    });

  if (b.p.statuses.tempArmor > 0) defMods.push({ id: "tempArmor", label: "Стена щитов", flat: b.p.statuses.tempArmor, good: true, detail: "Временная броня до конца боя." });
  if (b.p.statuses.ironTonic > 0) defMods.push({ id: "ironTonic", label: "Железная кожа", flat: 4, good: true, rounds: b.p.statuses.ironTonic, detail: "+4 брони и +4 регенерации." });
  if (b.p.statuses.fullGuard > 0) defMods.push({ id: "fullGuard", label: "Полная защита", good: true, rounds: b.p.statuses.fullGuard, detail: "Полностью поглощает входящий урон." });
  if (b.p.statuses.invulnerable > 0) defMods.push({ id: "invulnerable", label: "Неуязвимость", good: true, rounds: b.p.statuses.invulnerable, detail: "Не проходят удары, приёмы и периодический урон." });
  if (b.p.statuses.dodgeNext > 0) defMods.push({ id: "dodgeNext", label: "Пустой шаг", good: true, rounds: b.p.statuses.dodgeNext, detail: "Следующая атака врага полностью ускользнёт." });
  if (b.p.statuses.evadeTurn > 0) defMods.push({ id: "evadeTurn", label: "Неуловимость", good: true, rounds: b.p.statuses.evadeTurn, detail: "Физические атаки врага проходят мимо." });
  if (b.p.statuses.counterTurn > 0) defMods.push({ id: "counterTurn", label: "Ответный замах", good: true, rounds: b.p.statuses.counterTurn, detail: "Каждый физический удар врага, который прошёл, получает ответ." });
  const resistFlat = effectPower(b, "damage_resist");
  if (resistFlat > 0) defMods.push({ id: "damage_resist", label: "Сопротивление урону", flat: -resistFlat, good: true, detail: `−${resistFlat} урона за каждый входящий удар.` });
  const armorBase = b.p.armor + b.p.statuses.tempArmor + (b.p.statuses.ironTonic > 0 ? 4 : 0) + b.p.statuses.sundered;
  const armor = playerArmorNow(b);

  /* Урон врага по мне */
  const enemyMods: Modifier[] = [];
  if (b.biome === "ice")
    enemyMods.push({ id: "biome_ice_enemy", label: "Лёд: удары врага −25%", mult: 0.75, good: true, detail: "Физические атаки противника ослаблены холодом." });
  if (b.enemy.statuses.burning > 0)
    enemyMods.push({ id: "biome_burning_enemy", label: `Горение врага ×${b.enemy.statuses.burning}`, good: true, detail: `−${fireBurnDamage(b.enemy.statuses.burning)} ОЗ врагу в начале его хода; следующий слой −${fireBurnDamage(b.enemy.statuses.burning + 1)}.` });
  if (b.enemy.statuses.burn > 0)
    enemyMods.push({ id: "eburn", label: "Горение врага", good: true, rounds: b.enemy.statuses.burn, detail: `−${b.enemy.statuses.burnTick} ОЗ врагу в начале его хода.` });
  if (b.enemy.statuses.curse > 0)
    enemyMods.push({ id: "ecurse", label: "Проклятие врага", mult: 0.7, good: true, rounds: b.enemy.statuses.curse, detail: "Урон врага −30% и периодический магический урон." });
  if (b.enemy.statuses.sealMoves > 0)
    enemyMods.push({ id: "seal", label: "Печать тишины", mult: 1, good: true, rounds: b.enemy.statuses.sealMoves, detail: "Враг применяет только атаку и стойку." });
  if (b.enemy.statuses.blight > 0)
    enemyMods.push({ id: "blight", label: "Порча", mult: 0.8, good: true, rounds: b.enemy.statuses.blight, detail: "Урон врага −20% и потеря ОЗ за его ход." });
  if (b.enemy.statuses.wither > 0)
    enemyMods.push({ id: "wither", label: "Увядание", good: true, rounds: b.enemy.statuses.wither, detail: "Любое лечение врага переходит в магический урон." });
  const chill = b.enemy.statuses.chill > 0;
  if (chill)
    enemyMods.push({
      id: "chill",
      label: "Обморожение врага",
      good: true,
      rounds: b.enemy.statuses.chill,
      detail: `Лечение врага −50% и −${b.enemy.statuses.chillTick} ОЗ в начале его хода (до сопротивления магии).`,
    });
  if (b.enemy.statuses.fear > 0)
    enemyMods.push({
      id: "fear",
      label: "Страх врага",
      good: true,
      rounds: b.enemy.statuses.fear,
      detail: "Автоматически уходит в защиту в свой ход.",
    });
  if (b.enemy.forceGuard > 0)
    enemyMods.push({
      id: "forceGuard",
      label: "Враг в обороне",
      good: true,
      rounds: b.enemy.forceGuard,
      detail: "Вынужден держать защиту и не атакует.",
    });
  if (b.enemy.statuses.bleed > 0)
    enemyMods.push({
      id: "bleed",
      label: "Кровотечение врага",
      good: true,
      rounds: b.enemy.statuses.bleed,
      detail: `−${b.enemy.statuses.bleedTick * Math.max(1, b.enemy.statuses.bleedStacks ?? 1)} ОЗ врагу в начале его хода${(b.enemy.statuses.bleedStacks ?? 1) > 1 ? ` (${b.enemy.statuses.bleedStacks} наложения)` : ""}.`,
    });
  if (b.enemy.statuses.poison > 0)
    enemyMods.push({
      id: "epoison",
      label: "Яд на враге",
      good: true,
      rounds: b.enemy.statuses.poison,
      detail: `−${b.enemy.statuses.poisonTick * Math.max(1, b.enemy.statuses.poisonStacks ?? 1)} ОЗ врагу в начале его хода${(b.enemy.statuses.poisonStacks ?? 1) > 1 ? ` (${b.enemy.statuses.poisonStacks} наложения)` : ""}.`,
    });
  if (b.enemy.passive?.id === "stone_hide")
    enemyMods.push({ id: "estone", label: "Каменная шкура врага", mult: 1, good: false, detail: "Твой физический урон по нему −25%." });
  if (b.enemy.passive?.id === "regen")
    enemyMods.push({ id: "eregen", label: "Регенерация врага", mult: 1, good: false, detail: "Враг восстанавливает 4 ОЗ каждый раунд." });
  if (b.enemy.passive?.id === "venom")
    enemyMods.push({ id: "evenom", label: "Ядовитый враг", mult: 1, good: false, detail: "Его удары отравляют тебя на 2 раунда." });

  const enemyMult = (b.enemy.statuses.blight > 0 ? 0.8 : 1) * (b.enemy.statuses.curse > 0 ? 0.7 : 1) * biomeStrikeMult(b.biome);
  const defMult = multOf(defMods.filter((m) => m.mult !== undefined));
  const eMin = Math.round(b.enemy.atk[0] * enemyMult);
  const eMax = Math.round(b.enemy.atk[1] * enemyMult);
  const afterArmor = (v: number) => Math.max(1, Math.round((v - armor - resistFlat) * defMult));

  const haste = b.p.statuses.haste;
  const apBase = b.p.ap;
  const stamina = b.p.stamina;
  const staminaMax = b.p.staminaMax;
  const ap = Math.max(1, apBase + (haste > 0 ? 1 : 0) + b.p.statuses.shadowStep + berserkExtraAp(b));

  return {
    biome: b.biome,
    missChance: (b.torchTurns ?? 0) > 0 ? 0 : biomeMissChance(b.biome),
    baseMin,
    baseMax,
    dmgMin: rawMin,
    dmgMax: rawMax,
    dmgAvg: Math.round((rawMin + rawMax) / 2),
    effMin,
    effMax,
    techMin,
    techMax,
    inMin: afterArmor(eMin),
    inMax: afterArmor(eMax),
    armor,
    armorBase,
    evade: combatChance(b.p.chanceLayers.evade),
    crit: combatChance(b.p.chanceLayers.crit, b.p.statuses.quickblade > 0 ? [0.25] : []),
    critDamage: b.p.critDamage + (b.p.statuses.quickblade > 0 ? 0.5 : 0),
    tenacity: playerResistChance(b),
    magicResist: heroChance(b, b.p.chanceLayers.magicResist),
    fortify: heroChance(b, b.p.chanceLayers.fortify),
    ap,
    apBase,
    stamina,
    staminaMax,
    resist: playerResistChance(b),
    dmgMods,
    defMods,
    enemyMods,
  };
}

export function queuePreview(b: BattleState, n = 8): ("p" | "e")[] {
  return b.queue.slice(b.idx, b.idx + n);
}

export const REAGENT_SET = new Set(REAGENTS);
