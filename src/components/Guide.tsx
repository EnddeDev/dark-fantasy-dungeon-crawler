import type { ReactNode } from "react";
import {
  Brain,
  ChevronRight,
  FlaskConical,
  Hammer,
  MousePointerClick,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Store,
  Sword,
  Swords,
} from "lucide-react";
import {
  ARCHETYPES,
  BOSS_RARITY_WEIGHTS,
  CHEST_RARITY_WEIGHTS,
  MONSTER_RARITY_WEIGHTS,
  ARCHETYPE_ORDER,
  BREW_FAILURE_CHANCE,
  ENEMIES,
  EPIC_SKILLS,
  GEAR_BASES,
  MAX_LEVEL,
  RARITY_META,
  REAGENTS,
  STAT_META,
  WEAPON_TECHNIQUES,
  techniquePoolFor,
  WEAR_META,
  epicSkillDesc,
  statPointCost,
  xpForNextLevel,
} from "../game/content";
import { MAP_EVENTS, NEGATIVE_EVENTS, NEUTRAL_EVENTS, POSITIVE_EVENTS } from "../game/world";
import { MONSTER_RACES, MONSTER_RACE_META, MONSTER_TYPES, MONSTER_TYPE_META } from "../game/monsters";
import { BIOMES, BIOME_ORDER, biomeChanceLabel } from "../game/biomes";
import { BiomeIcon } from "./BiomeLabel";
import { MAX_SIZE, MIN_SIZE, TORCH, chestCountForFloor, mazeSizeForFloor, monsterCountFor, trapCountFor } from "../game/maze";
import { SLOT_META, SLOT_ORDER } from "../game/types";
import { ACTIVE_GEAR_EFFECTS, GEAR_EFFECTS } from "../game/gearEffects";
import { GEAR_EFFECT_BASE, effectGrowthLabel, effectRollSpread } from "../game/gearScaling";
import { effectDetail } from "../game/gearEffects";
import { NEGATIVE_EFFECTS } from "../game/statusEffects";
import { DAMAGE_TYPES } from "../game/damageTypes";
import { DamageTypeTag } from "./DamageTypeIcon";
import { CHANCE_CAP } from "../game/chances";
import type { RarityTier, StatKey, WearTier } from "../game/types";
import { Btn, RarityBadge, Rune, Tag } from "./ui";

const stages = [1, 2, 3, 4, 5, 8, 10];

const GUIDE_NAV = [
  { href: "#guide-stats", label: "Характеристики" },
  { href: "#guide-gear", label: "Снаряжение" },
  { href: "#guide-combat", label: "Правила боя" },
  { href: "#guide-techniques", label: "Приёмы" },
  { href: "#guide-biomes", label: "Лабиринты" },
  { href: "#guide-reference", label: "Подробности" },
] as const;

const STAT_CARDS: {
  id: StatKey;
  icon: typeof Sword;
  tagline: string;
  points: string[];
}[] = [
  {
    id: "str",
    icon: Sword,
    tagline: "Живучесть и тяжёлый удар",
    points: [
      "Здоровье: 10 базовых + 10 × СИЛ.",
      "Урон оружием: 2 + 1 × СИЛ.",
      "Стойкость: 5% за каждое очко.",
      "Открывает силовое снаряжение и приёмы тяжёлого оружия.",
    ],
  },
  {
    id: "agi",
    icon: Sparkles,
    tagline: "Темп, расходники и фехтование",
    points: [
      "Ход: 1 за каждое очко ЛОВ.",
      "Выносливость: +10 за каждое очко ЛОВ.",
      "Уклонение: 5% за каждое очко.",
      "Урон расходников: 15 + 2 × ЛОВ.",
      "Крит-шанс: 2% + 1% × ЛОВ; крит-урон: +0.10 × ЛОВ.",
      "Открывает лёгкие клинки и ловчее снаряжение.",
    ],
  },
  {
    id: "int",
    icon: Brain,
    tagline: "Приёмы, свитки и знания",
    points: [
      "Магическое сопротивление: 5% за каждое очко.",
      "Урон приёмов и свитков: 10 + 2 × ИНТ.",
      "Открывает приёмы оружия и эпические способности снаряжения.",
      "Позволяет читать свитки, исследовать вещи и открывать рецепты.",
      "Обычные лечащие и вспомогательные зелья не зависят от характеристик.",
    ],
  },
];

const COST_ROWS: { label: string; target: number }[] = [
  { label: "2–3", target: 2 },
  { label: "4", target: 4 },
  { label: "5", target: 5 },
  { label: "6", target: 6 },
  { label: "7–8", target: 7 },
  { label: "9", target: 9 },
  { label: "10", target: 10 },
];

const QUALITY_ROWS: { tier: RarityTier; text: string }[] = [
  { tier: "common", text: "Базовые характеристики. У оружия может быть приём." },
  { tier: "rare", text: "Базовые характеристики плюс один дополнительный эффект." },
  { tier: "epic", text: "Свойство редкого плюс ещё два эффекта или активная способность предмета." },
  { tier: "legendary", text: "Всё предыдущее плюс уникальная пассивная способность." },
];

/** Проценты шансов: целые без хвоста, дробные — с одним знаком. */
const fmtPct = (v: number) => `${Math.round(v * 10) / 10}%`;

const WEAR_ROWS: { tier: WearTier; text: string }[] = [
  { tier: "new", text: "Лучшее состояние: предмет заметно сильнее обычного." },
  { tier: "worn", text: "Нормальное состояние: базовые множители без штрафа." },
  { tier: "battered", text: "Плохое состояние: характеристики снижены, зато вещь дешевле." },
];

const COMBAT_ACTIONS = [
  { name: "Удар", text: "Обычная атака оружием. Тратит один ход." },
  { name: "Приёмы", text: "Особый приём оружия, эпическая способность или приём брони. Нужна своя характеристика приёма; после использования — перезарядка." },
  { name: "Сумка", text: "В бою доступны только предметы из сумки (зелья, свитки, расходники, бурдюк) и созданное в бою. Из сумки предмет не тратит выносливость. Тратит один ход." },
  { name: "Защита", text: "Броня +10 до твоего следующего хода. Ход не заканчивается." },
  { name: "Побег", text: "Завершает бой и уносит 10% добычи текущего похода." },
];

const STATUS_ROWS = NEGATIVE_EFFECTS.map((effect) => ({ name: effect.name, text: effect.text }));

const POSITIVE_EFFECT_ROWS = ACTIVE_GEAR_EFFECTS.map((id) => {
  const effect = GEAR_EFFECTS[id];
  const base = GEAR_EFFECT_BASE[id];
  const spread = effectRollSpread(id);
  const range =
    id === "ap"
      ? "0 до 5 ур.; +1 (5–6) → +2 (7–8) → +3 (9–10), только эпик и легендарка"
      : `${base.value}${spread ? ` ±${spread}` : ""}`;
  return {
    name: effect.name,
    text: effect.desc,
    range,
    growth: id === "ap" ? "пороги" : effectGrowthLabel(id),
  };
});

function GuideSection({
  id,
  step,
  title,
  children,
}: {
  id: string;
  step: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 border-b border-line py-6">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-[0.9rem] text-flamedim">{step}</span>
        <h4 id={`${id}-title`} className="font-display text-2xl uppercase tracking-[0.1em] text-flamehi">
          {title}
        </h4>
      </div>
      <div className="mt-3 space-y-4 text-[1.02rem] leading-relaxed text-parch/85">{children}</div>
    </section>
  );
}

/**
 * Приёмы оружия, сгруппированные по моделям: у большинства клинков в линейке
 * три приёма, и предмет может попасться с любым из них.
 */
const TECHNIQUE_GROUPS = Object.values(GEAR_BASES)
  .filter((b) => b.weaponSkill)
  .map((b) => {
    const stat = b.stat ?? (b.gearClass === "heavy" ? "str" : b.gearClass === "light" ? "int" : "agi");
    const ids = techniquePoolFor(b.id, stat);
    return {
      id: b.id,
      weapon: b.name,
      stat: STAT_META[stat].short,
      magic: b.weaponType === "staff" || b.weaponType === "wand",
      signature: b.weaponSkill!.id,
      skills: ids.map((id) => WEAPON_TECHNIQUES[id]).filter((sk) => Boolean(sk)),
    };
  });

const TECHNIQUE_TOTAL = Object.keys(WEAPON_TECHNIQUES).length;

function Reference({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <details id={id} className="group scroll-mt-6 border border-line bg-black/25">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-display text-[1.08rem] uppercase tracking-[0.1em] text-flamehi transition-colors hover:bg-slab2">
        {title}
        <ChevronRight size={15} className="shrink-0 text-mute transition-transform group-open:rotate-90" aria-hidden />
      </summary>
      <div className="space-y-3 border-t border-line/70 px-4 py-4 text-[0.98rem] leading-relaxed text-parch/85">
        {children}
      </div>
    </details>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="border-l-2 border-flamedim bg-black/25 px-3 py-2.5 text-[0.98rem] leading-relaxed text-parch/90">
      {children}
    </p>
  );
}

export function Guide({
  onOpenShop,
  onOpenArmory,
  onOpenBestiary,
}: {
  onOpenShop: () => void;
  onOpenArmory: () => void;
  onOpenBestiary: () => void;
}) {
  const gearCount = Object.keys(GEAR_BASES).length;
  const foeCount = ENEMIES.length;

  return (
    <article className="mx-auto max-w-4xl pb-8">
      {/* Коротко о игре — до всех таблиц и подробностей. */}
      <header id="guide-about" className="scroll-mt-6 border-b border-line pb-5">
        <span className="sc text-flamedim">Полевой справочник · издание для живых</span>
        <h3 className="mt-1 font-title text-3xl text-flamehi sm:text-4xl">Как играть</h3>
        <p className="mt-3 max-w-3xl text-[1.08rem] leading-relaxed text-parch/90">
          <b className="text-flamehi">СУМРАК</b> — тёмное фэнтези о вылазках в подземный лабиринт.
          Исследуй этажи, сражайся с чудовищами, собирай снаряжение и возвращайся в лобби живым.
          Только вынесенная добыча становится твоей: смерть забирает часть находок текущего спуска,
          но уровень, характеристики и развитие героя остаются.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            ["Исследуй", "Открывай карту, ищи ключи, сундуки и события."],
            ["Сражайся", "Побеждай монстров и Стража перед лестницей."],
            ["Возвращайся", "Забирай добычу, развивай героя и лавку, спускайся снова."],
          ].map(([title, text], i) => (
            <div key={title} className="border border-line bg-black/30 p-3">
              <div className="font-display text-[1.05rem] uppercase tracking-[0.08em] text-flamehi">
                {i + 1}. {title}
              </div>
              <p className="mt-1 text-[0.95rem] leading-snug text-mute">{text}</p>
            </div>
          ))}
        </div>
        <nav aria-label="Разделы справочника" className="mt-4 flex flex-wrap gap-2">
          {GUIDE_NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="border border-line bg-slab2 px-3 py-2 font-mono text-[0.88rem] text-parch/85 transition-colors hover:border-flamedim hover:text-flamehi"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      {/* 01 — характеристики */}
      <GuideSection id="guide-stats" step="01" title="Характеристики">
        <p>
          Герой начинает с <b className="text-flamehi">1 Силы, 1 Ловкости и 1 Интеллекта</b> и{" "}
          <b className="text-flamehi">3 свободных очка</b>. За каждый новый уровень до 10-го — ещё{" "}
          <b className="text-flamehi">3 очка</b>; дальше очки характеристик не даются. Максимум характеристики — 10,
          максимальный уровень героя — {MAX_LEVEL}. Очки тратятся во вкладке «Развитие».
        </p>
        <div className="grid gap-3 lg:grid-cols-3">
          {STAT_CARDS.map(({ id, icon: Icon, tagline, points }) => (
            <div key={id} className="border border-line bg-black/30 p-4">
              <div className="flex items-center gap-2">
                <Icon size={17} className="text-flame" aria-hidden />
                <span className="font-display text-[1.15rem] uppercase tracking-[0.08em] text-flamehi">
                  {STAT_META[id].name}
                </span>
                <span className="ml-auto font-mono text-[0.84rem] text-flamedim">{STAT_META[id].short}</span>
              </div>
              <p className="mt-1 text-[0.95rem] italic text-mute">{tagline}</p>
              <ul className="mt-2 space-y-1.5 text-[0.96rem] leading-snug">
                {points.map((point) => (
                  <li key={point} className="flex gap-2">
                    <span className="mt-[0.45em] h-1 w-1 shrink-0 bg-flamedim" aria-hidden />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <Note>
          <b className="text-flamehi">Правило вероятностей.</b> Уклонение, крит-шанс, укрепление, магическое сопротивление,
          стойкость и оглушение не бывают 100% и не складываются напрямую. Источники применяются по очереди:
          характеристики → предметы → эффекты → боевые эффекты: <b className="text-parch">x + y × (100 − x) / 100</b>.
          Например, 20% + 10% = 28%, а 70% + 70% = 91%. Общий предел — {Math.round(CHANCE_CAP * 100)}%.
        </Note>

        <div>
          <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">Основные боевые параметры</h5>
          <ul className="mt-2 grid gap-1.5 text-[0.96rem] sm:grid-cols-2">
            <li><b className="text-parch">Здоровье.</b> Запас ОЗ; при нуле герой погибает.</li>
            <li><b className="text-parch">Ход.</b> Число действий в раунде.</li>
            <li><b className="text-parch">Защита.</b> Вычитает число из физического урона.</li>
            <li><b className="text-parch">Стойкость.</b> Шанс не получить негативный эффект.</li>
            <li><b className="text-parch">Урон.</b> Базовая сила удара оружием.</li>
            <li><b className="text-parch">Уклонение.</b> Шанс полностью избежать физического урона.</li>
            <li><b className="text-parch">Концентрация 0–7.</b> Мощная атака требует 1 концентрации и тратит её (−1); без неё недоступна. Обычная 0, безопасная +1, расходник +1, защита +2. Любой приём требует 1 концентрации и тратит её; без неё приём недоступен. При 5 открывается спец-приём архетипа, и тратит 5 концентрации, остаток сохраняется. Каждый бой начинается с нуля.</li>
          </ul>
        </div>

        <div>
          <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">
            Сколько стоит подъём
          </h5>
          <p className="mt-1 text-[0.96rem] text-mute">
            Цена считается по значению, <b className="text-parch">к которому</b> ты поднимаешь характеристику.
          </p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[28rem] border-collapse text-left text-[0.96rem]">
              <thead>
                <tr className="border-b border-line text-mute">
                  <th className="py-2 pr-3 font-normal">Целевое значение</th>
                  <th className="py-2 pr-3 font-normal">СИЛ</th>
                  <th className="py-2 pr-3 font-normal">ЛОВ</th>
                  <th className="py-2 font-normal">ИНТ</th>
                </tr>
              </thead>
              <tbody>
                {COST_ROWS.map((row) => (
                  <tr key={row.label} className="border-b border-line/50">
                    <td className="py-2 pr-3 font-mono text-parch">{row.label}</td>
                    {(["str", "agi", "int"] as StatKey[]).map((stat) => (
                      <td key={stat} className="py-2 pr-3 font-mono text-flamehi">
                        {statPointCost(stat, row.target - 1)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Note>
          На <b className="text-flamehi">5 уровне героя</b> выбирается основной архетип.
          На значениях <b className="text-flamehi">5 и 10</b> каждой характеристики открывается рубеж:
          один выбор из двух усилений. Можно усилить свой путь или взять черту соседнего архетипа.
          Подробные описания — в разделе «Архетипы и рубежи» ниже.
        </Note>
        <Note>
          В разделе «Развитие» есть <b className="text-flamehi">сброс характеристик</b>: Сила, Ловкость и Интеллект
          возвращаются к <b className="text-flamehi">1/1/1</b>, все очки за уровни снова становятся свободными,
          а выбранные рубежи сбрасываются. Стоимость — <b className="text-flamehi">100 × текущий уровень героя</b>.
          Снаряжение, которое герой больше не может носить, снимается.
        </Note>
      </GuideSection>

      {/* 02 — качество и изношенность */}
      <GuideSection id="guide-gear" step="02" title="Снаряжение: качество и износ">
        <p>
          У каждой вещи три независимых свойства: <b className="text-flamehi">качество</b> добавляет эффекты,
          <b className="text-flamehi"> изношенность</b> меняет базовые характеристики,
          <b className="text-flamehi"> уровень</b> усиливает и то, и другое.
          Сравнивай вещи в арсенале: надетые вещи слева, свободные — справа; кнопка «Подробнее» открывает полный разбор.
        </p>

        <div>
          <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">Качество</h5>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {QUALITY_ROWS.map(({ tier, text }) => (
              <div key={tier} className="border border-line bg-black/30 p-3">
                <RarityBadge tier={tier} />
                <p className="mt-2 text-[0.96rem] leading-snug">{text}</p>
                <p className="mt-1 font-mono text-[0.82rem] text-mute">{RARITY_META[tier].name}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[0.95rem] text-mute">
            Рамки карточек повторяют качество: обычная, сине-голубая, фиолетовая, золотая.
            До исследования качество скрыто.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[28rem] border-collapse text-left text-[0.93rem]">
              <thead>
                <tr className="border-b border-line text-mute">
                  <th className="py-2 pr-3 font-normal">Откуда вещь</th>
                  <th className="py-2 pr-3 font-normal">Обычное</th>
                  <th className="py-2 pr-3 font-normal">Редкое</th>
                  <th className="py-2 pr-3 font-normal">Эпическое</th>
                  <th className="py-2 font-normal">Легендарное</th>
                </tr>
              </thead>
              <tbody className="font-mono text-[0.9rem]">
                {([
                  ["Обычный монстр", MONSTER_RARITY_WEIGHTS.normal],
                  ["Ужас", MONSTER_RARITY_WEIGHTS.horror],
                  ["Катастрофа", MONSTER_RARITY_WEIGHTS.catastrophe],
                  ["Сундук и событие", CHEST_RARITY_WEIGHTS],
                  ["Босс", BOSS_RARITY_WEIGHTS],
                ] as const).map(([label, w]) => (
                  <tr key={label} className="border-b border-line/50">
                    <td className="py-1.5 pr-3 font-sans text-parch/85">{label}</td>
                    <td className="py-1.5 pr-3">{fmtPct(w.common)}</td>
                    <td className="py-1.5 pr-3 text-verd">{fmtPct(w.rare)}</td>
                    <td className="py-1.5 pr-3 text-flame">{fmtPct(w.epic)}</td>
                    <td className="py-1.5 text-flamehi">{fmtPct(w.legendary)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[0.93rem] text-mute">
            Шансы — при условии, что снаряжение вообще выпало. С обычной твари, ужаса и катастрофы легендарное
            не выпадает никогда; единственный источник в подземелье — босс. Уровень найденной с монстра вещи
            равен уровню монстра, из сундука — уровню модели.
          </p>
        </div>

        <div>
          <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">Изношенность</h5>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[30rem] border-collapse text-left text-[0.96rem]">
              <thead>
                <tr className="border-b border-line text-mute">
                  <th className="py-2 pr-3 font-normal">Состояние</th>
                  <th className="py-2 pr-3 font-normal">Множитель</th>
                  <th className="py-2 font-normal">Что это значит</th>
                </tr>
              </thead>
              <tbody>
                {WEAR_ROWS.map(({ tier, text }) => (
                  <tr key={tier} className="border-b border-line/50 align-top">
                    <td className="py-2 pr-3">
                      <Tag tone={tier === "new" ? "verd" : tier === "battered" ? "rubric" : "mute"}>
                        {WEAR_META[tier].name}
                      </Tag>
                    </td>
                    <td className="py-2 pr-3 font-mono text-flamehi">×{WEAR_META[tier].mult}</td>
                    <td className="py-2 text-parch/85">{text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[0.95rem] text-mute">
            Это базовые множители: у конкретного экземпляра есть небольшой разброс, точные числа видны в «Подробнее».
            Изношенность не тратится от ударов — это состояние вещи при находке или покупке.
            В подземелье новое не выпадает: 75% находок изношенные и 25% ношеные. Новое можно получить только в лавке или в кузнице.
          </p>
        </div>

        <Note>
          <b className="text-flamehi">Уровень предмета</b> — от 1 до 10, и растёт он по-разному.
          <b className="text-parch"> Основные параметры</b> (урон, броня, ОЗ, уклонение) — линейно,
          ×(1 + 0.5 × уровень): на 1 уровне ×1.5, на 10 — ×6.
          <b className="text-parch"> Эффекты, свойства и пассивки</b> — линейно: база на 1 уровне плюс свой прирост за каждый следующий.
          <b className="text-parch"> Цены</b> — по очкам полезности: параметры, эффекты, приёмы и пассивки, ×3 золота за очко.
          Надеть вещь можно, если уровень героя не ниже уровня предмета
          и набрана нужная характеристика. В кузнице качество, состояние и уровень можно улучшить:
          с реагентами неудачная попытка вещь не ломает, без реагентов — уничтожает.
        </Note>

        <div className="flex flex-wrap gap-2">
          <Btn tone="flame" onClick={onOpenArmory}>
            <Shield size={14} className="mr-1.5 inline" aria-hidden />
            Открыть арсенал
          </Btn>
          <Btn onClick={onOpenShop}>
            <Store size={14} className="mr-1.5 inline" aria-hidden />
            Открыть лавку
          </Btn>
        </div>
      </GuideSection>

      {/* 03 — правила боя */}
      <GuideSection id="guide-combat" step="03" title="Правила боя">
        <p>
          Бой пошаговый. В раунде у каждой стороны есть <b className="text-flamehi">ходы</b>, и они
          делят раунд на равные доли: ход героя приходится на 1/P, 2/P, …, ход врага — на 1/Е, 2/Е, ….
          Кто ближе по отрезку, тот и действует. Пять ходов против двух дают порядок
          <b className="text-parch">герой · герой · враг · герой · герой · враг · герой</b> — быстрый враг
          вклинивается между ударами, а не копится в конце раунда.
          Ход героя — блок действий, пока хватает <b className="text-flamehi">выносливости</b>: 90 + 10 × ЛОВ + 5 × СИЛ,
          между раундами не восстанавливается, в начале каждого своего хода восстанавливает 20. Удар стоит 10, 15 или 25 по весу оружия (кулаки — 10); каждое оружие в руках —
          отдельный удар. Вид атаки: рискованная — максимум урона оружия, меткость −15%; обычная — обычный разброс урона;
          безопасная — минимум урона, меткость +15%. Меткость по весу: лёгкое 80%, среднее 75%, тяжёлое 65%, кулаки — как лёгкое.
          Бросок сравнивается с уклонением цели: меткость выше — два броска, лучший; ниже — два броска, худший.
          Мрак биома снижает меткость на 25%, статус «Мрак» — на 50%. Приём — вес оружия или брони + 10. Защита — 10 и не заканчивает ход (броня +10 до твоего следующего хода; повторять можно). Рюкзак — 5, зелье из сумки
          бесплатно. Побег, «Пропуск хода» и спец-приём архетипа бесплатны. Если на следующее действие не хватает
          выносливости и бесплатного предмета нет, ход заканчивается сам.
          Маны нет: приёмы уходят на перезарядку, свитки и расходники тратятся.
        </p>

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="border border-line bg-black/30 p-4">
            <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">Что можно сделать</h5>
            <ul className="mt-2 space-y-2 text-[0.96rem] leading-snug">
              {COMBAT_ACTIONS.map((action) => (
                <li key={action.name}>
                  <b className="text-parch">{action.name}.</b> {action.text}
                </li>
              ))}
            </ul>
          </div>
          <div className="border border-line bg-black/30 p-4">
            <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">Как считается урон</h5>
            <ul className="mt-2 space-y-2 text-[0.96rem] leading-snug">
              <li><b className="text-parch">Оружие.</b> Бросок урона + бонус Силы + эффекты; из физического урона вычитается броня врага.</li>
              <li><b className="text-parch">Магический урон.</b> Игнорирует броню и уклонение.</li>
              <li><b className="text-parch">Крит.</b> Базовый множитель ×2; Ловкость и предметы повышают шанс и множитель.</li>
              <li><b className="text-parch">Уклонение.</b> Полностью отменяет физический удар.</li>
              <li><b className="text-parch">Стойкость.</b> Шанс не получить негативный эффект.</li>
              <li><b className="text-parch">Защита.</b> Вычитает число из физического урона; магический урон её игнорирует.</li>
            </ul>
          </div>
        </div>

        <div className="border border-line bg-black/30 p-4">
          <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">Виды урона</h5>
          <ul className="mt-2 space-y-2 text-[0.96rem] leading-snug">
            {DAMAGE_TYPES.map((t) => (
              <li key={t.id} className="flex gap-2">
                <DamageTypeTag id={t.id} size={16} className="mt-0.5 shrink-0" />
                <span>
                  <b className="text-parch">{t.name}.</b> {t.text}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="border border-flamedim/50 bg-black/30 p-4">
            <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">Особые правила</h5>
            <ul className="mt-2 space-y-2 text-[0.96rem] leading-snug">
              <li>
                <b className="text-parch">Мульти-удар.</b> Несколько обычных атак без бонуса приёма;
                каждая отдельно бросает крит, оглушение и эффекты от удара.
              </li>
              <li>
                <b className="text-parch">Ускорение от снаряжения.</b> Даёт дополнительные ходы каждый раунд
                только на эпических и легендарных вещах: свойства нет до 5 уровня, дальше +1 на уровнях 5–6,
                +2 на 7–8 и +3 на 9–10.
              </li>
              <li>
                <b className="text-parch">Расходники.</b> Урон расходников — 15 + 2 × ЛОВ, с каждым уровнем +10% (на 10-м ×1,9);
                урон приёмов и свитков — 10 + 2 × ИНТ. Обычные зелья лечения и поддержки работают без множителя характеристики.
              </li>
            </ul>
          </div>
          <div className="border border-rubric/50 bg-black/30 p-4">
            <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-rubric">Боссы и катастрофы</h5>
            <ul className="mt-2 space-y-2 text-[0.96rem] leading-snug">
              <li>Босс всегда равен уровню этажа и имеет столько эффектов, сколько этаж.</li>
              <li>У босса 25% сопротивления эффектам; плашка угрозы не показывается — только «Босс».</li>
              <li>
                Печати босса запрещают один тип действия в следующий ход игрока: удар, приёмы или расходники.
                Защита и побег остаются доступны.
              </li>
              <li>Катастрофы тоже получают эффекты от своего уровня.</li>
            </ul>
          </div>
        </div>

        <div>
          <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">Негативные эффекты</h5>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {STATUS_ROWS.map((row) => (
              <div key={row.name} className="flex flex-wrap items-baseline gap-x-2 border-b border-line/40 py-1.5 text-[0.95rem]">
                <span className="font-display uppercase tracking-[0.06em] text-parch">{row.name}</span>
                <span className="text-mute">{row.text}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[0.96rem] leading-snug text-mute">
            <b className="text-parch">Наложения складываются.</b> Яд и кровотечение при повторном наложении
            обновляют срок, а урон за тик суммируется: каждый источник задаёт свой тик, и два яда за раунд дают сумму своих тиков.
            <b className="text-parch">Тик.</b> Монстр: яд, кровь, лёд и проклятие — 1, огонь — 3, кислота — 2, умноженные на уровень монстра,
            плюс случайно до 3; приём монстра — ×2. Расходники героя считаются так же от его уровня. Приёмы героя: базовая формула
            плюс 1% макс. ОЗ цели для яда, кровотечения и проклятия; для огня, льда и кислоты — плюс уровень героя × 2.
            Масла огня и льда дают фиксированный тик из описания предмета (с учётом сопротивления магии).
            У боссов периодика — процент от максимального ОЗ.
            Раскол складывает снятую броню, а чем выше уровень свойства или уровень монстра, тем больше
            брони снимает каждое наложение. Яд и кровотечение складываются без предела наложений.
          </p>
        </div>

        <div>
          <h5 className="font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">Положительные эффекты предметов</h5>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-[0.92rem]">
              <thead>
                <tr className="border-b border-line text-left font-display uppercase tracking-[0.06em] text-flame">
                  <th className="py-2 pr-3">Эффект</th>
                  <th className="py-2 pr-3">База 1 ур.</th>
                  <th className="py-2 pr-3">Рост</th>
                  <th className="py-2">Описание</th>
                </tr>
              </thead>
              <tbody>
                {POSITIVE_EFFECT_ROWS.map((row) => (
                  <tr key={row.name} className="border-b border-line/40 align-top">
                    <td className="py-2 pr-3 font-display uppercase tracking-[0.05em] text-parch">{row.name}</td>
                    <td className="py-2 pr-3 font-mono text-flamehi">{row.range}</td>
                    <td className="py-2 pr-3 font-mono text-mute">{row.growth}</td>
                    <td className="py-2 text-mute">{row.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[0.93rem] text-mute">
            Пример усиления: {effectDetail("vamp", 3, 5)}. База указана для 1 уровня, дальше значение
            умножается на ставку эффекта и округляется вверх на каждом уровне.
          </p>
        </div>

        <Note>
          <b className="text-flamehi">Сводка боя живая:</b> урон, защита, ходы, уклонение, крит и стойкость
          пересчитываются сразу: зачёркнутое старое значение и новое рядом показывают, что изменил эффект.
          Кнопка <b className="text-flamehi">«Способности»</b> у портрета врага открывает кодекс: приёмы, пассивный эффект,
          иммунитеты и возможная добыча.
        </Note>
      </GuideSection>

      {/* 04 — типы этажей */}
      <GuideSection id="guide-techniques" step="04" title="Приёмы оружия">
        <p>
          У оружия есть боевой приём, но он не закреплён за моделью намертво: у большинства клинков в
          линейке по два-три приёма, и предмет попадается с любым из них. Две «Рапиры дуэлянта» могут
          прийти с разными приёмами — смотри строку приёма в описании вещи. Всего приёмов оружия
          <b className="text-parch"> {TECHNIQUE_TOTAL}</b>; у некоторых моделей приём только один, зато
          он и самый тяжёлый.
        </p>
        <p>
          Множитель в описании — сила приёма для предмета 1 уровня: с уровнем растут и урон, и требование
          ИНТ (2 на уровнях 1–5, 3 на 6–8, 4 на 9–10, а силовым приёмам на 1 меньше). Без нужного
          Интеллекта приём не применить: кнопка в бою подскажет «нужен ИНТ N».
          Приёмы посоха
          и волшебной палочки бьют магией: броню они обходят, но встречают сопротивление магии. Откат
          считается в раундах. Приём всегда считает от той характеристики, которую требует предмет:
          клинок на СИЛ получает только силовые приёмы, посох на ИНТ — только на ИНТ, и так у всех.
          Три приёма — <b className="text-parch">Истощающий удар</b>, <b className="text-parch">Истощающий
          срез</b> и <b className="text-parch">Истощающее слово</b> — на 2 хода накладывают на врага{" "}
          <b className="text-parch">истощение</b>: гаснут только его положительные эффекты — лечение,
          шипы, укрепление, сопротивление, ярость, лишнее уклонение и усиления урона. Обычные параметры
          истощение не трогает: броня, базовый урон, ходы, стойка в защиту и врождённые свойства породы
          (каменная шкура, укрепление конструкта) остаются при нём. То же делают свиток истощения и прах
          истощения.
        </p>
        <div className="grid gap-3 lg:grid-cols-2">
          {TECHNIQUE_GROUPS.map((g) => (
            <div key={g.id} className="border border-line bg-black/30 p-4">
              <h5 className="flex flex-wrap items-baseline justify-between gap-2 font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">
                {g.weapon}
                <span className="text-[0.85rem] tracking-normal text-flamedim">
                  {g.stat}
                  {g.magic && " · магия"}
                </span>
              </h5>
              <ul className="mt-2 space-y-2 text-[0.96rem] leading-snug">
                {g.skills.map((sk) => (
                  <li key={sk.id}>
                    <b className="text-parch">{sk.name}</b>
                    {sk.id === g.signature && <span className="text-mute"> · родной</span>}
                    <span className="text-mute"> · откат {sk.cooldown} р.</span>
                    <div className="text-mute">{sk.desc}</div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p>
          <b className="text-flamehi">Эпические приёмы</b> достаются вдобавок к обычному: легендарное оружие
          получает их всегда, эпическое — с шансом 50%, и предпочтение отдаётся родному приёму модели.
          Они подчиняются тому же правилу: клинок на СИЛ получает только силовые эпические приёмы.
          Отдельная кнопка приёма появляется в бою рядом с обычным.
        </p>
        <p>
          <b className="text-flamehi">Приёмы брони</b> выпадают эпической и легендарной броне: легендарной — всегда,
          эпической — в половине случаев. Тяжёлая броня: атаки от брони и защита на силу. Средняя: ловкость
          (уклонение, подножка) или сила (как у тяжёлой, либо ответный замах). Лёгкая: интеллект (чары, оберег),
          ловкость (яд, неуловимость) или сила (закалка). У каждого типа по 2 атакующих и 5 защитных приёмов. Броня без требования получает любой приём своего класса.
        </p>
        <div className="grid gap-3 lg:grid-cols-2">
          {Object.values(EPIC_SKILLS).map((sk) => (
            <div key={sk.id} className="border border-flamedim/50 bg-black/30 p-4 text-[0.96rem] leading-snug">
              <b className="text-flamehi">{sk.name}</b>
              <span className="text-mute"> · {STAT_META[sk.scaleStat].short} · откат {sk.cooldown} р.</span>
              <div className="text-mute">{epicSkillDesc(sk.id, 1)}</div>
            </div>
          ))}
        </div>
      </GuideSection>

      <GuideSection id="guide-biomes" step="05" title="Типы лабиринтов">
        <p>
          На <b className="text-flamehi">1–2 этажах</b> всегда классический лабиринт.
          Начиная с <b className="text-flamehi">3-го</b> тип выбирается при создании этажа:
          классика — <b className="text-flamehi">30%</b>, каждый особый лабиринт — <b className="text-flamehi">17,5%</b>.
          Правило действует на все бои этажа, включая босса, и меняется только после спуска.
        </p>
        <div className="grid gap-3 lg:grid-cols-2">
          {BIOME_ORDER.map((id) => {
            const biome = BIOMES[id];
            return (
              <div key={id} className="border border-line bg-black/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h5 className="flex items-center gap-2 font-display text-[1.08rem] uppercase tracking-[0.08em] text-flamehi">
                    <BiomeIcon biome={id} size={17} />
                    {biome.name}
                  </h5>
                  <span className="font-mono text-[0.84rem] text-flame">{biomeChanceLabel(id)}</span>
                </div>
                <p className="mt-2 font-mono text-[0.9rem] leading-snug text-flame">{biome.effect}</p>
                <p className="mt-1.5 text-[0.97rem] leading-snug text-parch/85">{biome.description}</p>
              </div>
            );
          })}
        </div>
        <Note>
          <b className="text-flamehi">Огненные недра:</b> жар работает только в бою и только пока ходит герой.
          На карте горения нет. Первый свой ход начинается с потери 2 ОЗ, второй — 4 ОЗ, третий — 6 ОЗ;
          в свой ход монстр от жара не страдает, но и он горит от жара, пока ход у героя.
          Противоядие не снимает горение среды.
        </Note>
      </GuideSection>

      {/* Дополнительно — свёрнуто, чтобы не мешать первым разделам. */}
      <section id="guide-reference" aria-labelledby="guide-reference-title" className="scroll-mt-6 py-6">
        <h4 id="guide-reference-title" className="font-display text-xl uppercase tracking-[0.12em] text-flamehi">
          Подробности и справочные таблицы
        </h4>
        <p className="mt-1 text-[0.98rem] text-mute">
          Открой нужный раздел, когда освоишься. В игре {foeCount} существ, {gearCount} предметов снаряжения
          и {MAP_EVENTS.length} событий подземелья.
        </p>
        <div className="mt-4 space-y-3">
          <Reference id="guide-map" title="Карта, комнаты и управление">
            <p>
              Первый лабиринт {MIN_SIZE}×{MIN_SIZE}, с каждым этажом сторона растёт на клетку и доходит до{" "}
              {MAX_SIZE}×{MAX_SIZE} к девятому ярусу. Обычный факел освещает текущую клетку и до {TORCH} полей по
              прямым коридорам; в тёмном подземелье — до 2. Сквозь стены и запертые двери не видно. Пройденные
              клетки остаются на карте тусклым следом.
            </p>
            <p>
              <b className="text-flamehi">Монстры</b> занимают карту заранее: один на восемь клеток, то есть восемь
              на 8×8. Пока клетка в круге света, тварь видна на чертеже; в темноте её не разглядеть. Шаг в её клетку
              начинает бой, а противник выбирается случайно по правилам этажа. После победы клетка пустеет, после
              побега ты отступаешь назад, и тварь остаётся на месте.
            </p>
            <p>
              <b className="text-rubric">Ловушки</b> стоят по одной на шестнадцать клеток — четыре на 8×8, но никогда у самого входа на этаж.
              Они скрыты. Раскрывает их факел (две клетки), потрёпанная карта (все на этаже) или разведка ИНТ:
              каждая ловушка в соседней клетке открывается с шансом 10% за очко Интеллекта. Сработавшая или
              обезвреженная ловушка исчезает.
            </p>
            <p className="flex items-start gap-2">
              <MousePointerClick size={15} className="mt-1 shrink-0 text-flame" aria-hidden />
              <span>
                Кликни любую клетку — герой пойдёт по маршруту. Перед дверью, ловушкой, событием или боем
                путь остановится: можно продолжить или отменить. Стрелки и WASD тоже работают.
              </span>
            </p>
            <p>
              <b className="text-flamehi">Комнаты</b> занимают около 40 % площади этажа, остальные 60 % — лабиринт
              коридоров. Видов залов два с половиной десятка: кладовая и колодец, кузня и мастерская, клетки и
              костехранилище, архив и казарма, арена и большой зал, ротонда и обсерватория. Между комнатами всегда
              остаётся стена в одну клетку, поэтому они читаются как отдельные помещения. Чем больше этаж, тем
              больше залов: на 8×8 их три-пять, на 16×16 — до четырнадцати.
            </p>
            <p>
              Сундуков: 1–3 этажи — один, 4–7 — два, 8–10 — три. Событий с выбором — одно-два.
              Пустая клетка — тишина: случайных находок на ней нет. Реагенты, золото и припасы попадают к тебе из сундуков,
              с монстров, по заданиям и событиям. Случайных боёв и ловушек больше нет — всё стоит на карте.
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-y border-line/70 py-2 font-mono text-[0.88rem] text-mute">
              {stages.map((floor) => (
                <span key={floor}>
                  {floor}-й: <b className="text-parch">{mazeSizeForFloor(floor)}²</b> ·{" "}
                  <b className="text-flame">{chestCountForFloor(floor)}</b> сундук ·{" "}
                  <b className="text-rubric">{monsterCountFor(mazeSizeForFloor(floor))}</b> монстр. ·{" "}
                  <b className="text-mute">{trapCountFor(mazeSizeForFloor(floor))}</b> лов.
                </span>
              ))}
            </div>
          </Reference>

          <Reference id="guide-traps" title="Ловушки и спец. предметы">
            <p>
              Ловушки бывают обычные, ядовитые, с лезвиями и проклятые. Проклятие снижает наносимый урон
              и держится до конца следующего боя; «Горечь полыни» снимает его заранее.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li><b className="text-parch">Подготовиться и принять</b> — урон и длительность эффекта снижаются на 10% за каждое очко Силы, максимум на 90%.</li>
              <li><b className="text-parch">Обойти</b> — шанс зависит от Ловкости; при провале срабатывает обычная сила механизма, без удвоения.</li>
              <li><b className="text-parch">Обезвредить</b> — требует снаряжения сапёра, шанс растёт от Интеллекта. Набор тратится только при успехе; при провале срабатывает обычная сила механизма.</li>
              <li><b className="text-parch">После провала</b> — можно принять последствия или избежать их за 25 выносливости.</li>
            </ul>
            <p>
              <b className="text-flamehi">Снаряжение сапёра</b> нужно для обезвреживания: разведанную ловушку — наверняка,
              скрытую — в половине случаев. <b className="text-flamehi">Отмычки</b>
              дают шанс открыть запертую дверь без ключа (от Ловкости) и тратятся при попытке.
              <b className="text-flamehi"> Потрёпанная карта</b> отмечает сундуки, босса, события, монстров и
              ловушки до конца этажа.
              <b className="text-flamehi"> Бурдюк с водой</b> снимает горение перед боем в Огненных недрах.
              <b className="text-flamehi"> Факел</b> горит 20 ходов только на карте: ловушки в двух шагах видны,
              обход и обезвреживание с преимуществом, видимость +1 (в Тёмном подземелье — с 2 до 4 клеток).
              <b className="text-flamehi"> Еда</b> восстанавливает 2 выносливости за единицу, только на карте:
              съедается сколько выбрано, но не больше, чем нужно до полной выносливости.
            </p>
          </Reference>

          <Reference id="guide-gear-details" title="Снаряжение: типы, слоты и исследование">
            <p>
              Ячеек девять: две руки, шлем, тело, ботинки, наручи, два кольца и оберег. Броня занимает шлем,
              тело, ботинки, наручи и щит в левой руке; аксессуары — кольца, оберег и фокусы, которые тоже
              надеваются в левую руку и потому конкурируют со щитом и вторым оружием.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SLOT_ORDER.map((slot) => (
                <Tag key={slot} tone="mute">{SLOT_META[slot].name}</Tag>
              ))}
            </div>
            <p>
              <b className="text-flamehi">Оружие</b> даёт только урон и свойства — ни здоровья, ни защиты,
              ни уклонения у него нет. Двуручное оружие занимает обе руки и обычно относится к тяжёлым;
              копьё — исключение, оно среднее и всё равно двуручное. Одноручное бывает средним или лёгким.
              Кинжал, рапира, топор и волшебная палочка идут в любую руку; меч, молот и посох — только в
              правую. Копьё и посох всегда несут по два свойства, остальное — по одному, а редкость добавляет ещё.
            </p>
            <p>
              <b className="text-flamehi">Броня</b> не даёт урона. Тяжёлая требует СИЛ и даёт много защиты и
              немного здоровья; средняя требует СИЛ (больше защиты) или ЛОВ (уклонение); лёгкая может требовать
              ИНТ — тогда здоровья больше — либо не требовать ничего, но всегда даёт здоровье и уклонение.
            </p>
            <p>
              <b className="text-flamehi">Стартовый нож и рубаха</b> требований не имеют: их можно носить
              с любыми характеристиками.
            </p>
            <p>
              <b className="text-flamehi">Аксессуары</b> веса не имеют и требуют любую характеристику:
              СИЛ даёт защиту и немного здоровья, ЛОВ — уклонение, ИНТ — здоровье. Свойство у аксессуара есть
              всегда, даже на обычной редкости, и берётся из пула требуемой характеристики.
            </p>
            <p>
              <b className="text-flamehi">Регенерация</b> — параметр брони и аксессуаров СИЛ и ИНТ, не свойство: иногда
              у них есть «Регенерация +N за ход». В начале каждого хода героя она лечит N здоровья. Ходов в раунде
              столько же, сколько очков ЛОВ (минимум один), поэтому при 4 ходах лечение срабатывает 4 раза.
              Старое свойство «Регенерация» на прежних предметах по-прежнему лечит в конце раунда.
            </p>
            <p>
              <b className="text-flamehi">Правила уровня 1:</b> уклонение средней брони с ЛОВ — не выше 5%, лёгкой — не выше 7%
              (дальше потолок растёт с уровнем). Предмет на СИЛ даёт +10 ОЗ, предмет на ИНТ — одно дополнительное свойство из пула ИНТ.
            </p>
            <p>
              Основные параметры растут линейно — ×(1 + 0.5 × уровень); эффекты, свойства и пассивки — линейно,
              база плюс свой прирост за уровень. Цена считается по очкам полезности: параметры, эффекты, приёмы и пассивки, ×3 золота за очко.
              Приёмы посоха и
              волшебной палочки считаются магическими: их лечит магический вампиризм, а не физический.
            </p>
            <p>
              До исследования качество и свойства скрыты. Изучить свою вещь в арсенале можно за Интеллект
              <b className="text-parch"> 1 + уровень предмета</b> (не выше 8) или за золото —
              <b className="text-parch"> 20 × уровень предмета</b>. В арсенале кнопка «Исследовать все» открывает
              сразу все неисследованные вещи: те, что доступны по Интеллекту, бесплатно, остальные — за золото.
              Приёмы оружия открываются Интеллектом:
              обычно 2 на уровнях 1–5, 3 на 6–8 и 4 на 9–10; силовым приёмам нужно на 1 меньше.
            </p>
          </Reference>

          <Reference id="guide-levels" title="Опыт и развитие героя">
            <p>
              Потолка по этажам нет: опыт растёт где угодно. Цена следующего уровня:
              <b className="text-parch"> {Array.from({ length: MAX_LEVEL - 1 }, (_, i) => xpForNextLevel(i + 1)).join(" → ")}</b>.
              До 10 уровня за каждый уровень даётся 3 очка характеристик. На 5 уровне выбирается архетип,
              на значениях 5 и 10 каждой характеристики — рубеж. С 6 уровня за каждый уровень даётся очко навыков:
              оно идёт в ветки архетипа на вкладке «Развитие» (ранг 3 и ранг 5 открывают эффекты веток).
            </p>
            <p>
              Сила: здоровье 10 + 20 × СИЛ — стартовые 10 ОЗ есть всегда, а каждое очко Силы
              добавляет ещё 20; урон 2 + СИЛ, стойкость 5% × СИЛ.
              Ловкость: 1 ход за очко, +10 выносливости за очко, уклонение 5% × ЛОВ, расходники 15 + 2 × ЛОВ,
              крит-шанс 2% + 1% × ЛОВ и крит-урон +0.10 × ЛОВ.
              Интеллект: магическое сопротивление 5% × ИНТ, приёмы и свитки 10 + 2 × ИНТ.
              Обычные зелья лечения и поддержки не имеют множителя.
            </p>
          </Reference>

          <Reference id="guide-archetypes" title="Архетипы и рубежи">
            <p>
              На 5 уровне героя выбери один из шести архетипов: по два на Силу, Ловкость и Интеллект.
              Рубежи характеристик 5 и 10 дают выбор одного усиления из двух — своего или соседнего архетипа.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {ARCHETYPE_ORDER.map((id) => {
                const a = ARCHETYPES[id];
                return (
                  <div key={id} className="border border-line bg-black/30 p-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-[1.05rem] uppercase tracking-[0.08em] text-flamehi">{a.name}</span>
                      <span className="font-mono text-[0.82rem] text-flamedim">{a.stat.toUpperCase()}</span>
                    </div>
                    <p className="mt-1 text-[0.93rem] text-mute">{a.short}</p>
                    <p className="mt-2 text-[0.95rem] leading-snug">{a.desc}</p>
                    <p className="mt-2 border-t border-line/60 pt-2 text-[0.9rem] leading-snug text-parch/80">
                      <b className="text-flame">Рубеж 5:</b> {a.milestone5.name}.{" "}
                      <b className="text-flame">Рубеж 10:</b> {a.milestone10.name}.
                    </p>
                  </div>
                );
              })}
            </div>
          </Reference>

          <Reference id="guide-craft" title="Лавка, алхимия и мастерская">
            <p className="flex items-start gap-2">
              <Store size={15} className="mt-1 shrink-0 text-flame" aria-hidden />
              <span>
                Улучшение лавки стоит <b className="text-parch">200 золота</b>, каждый следующий уровень дороже на <b className="text-parch">75</b>.
                Уровень лавки определяет, какие вещи появляются и с каким качеством/износом.
                На первом уровне только обычное (90%) и редкое (10%). Эпическое появляется с 3 уровня (3%),
                легендарное — с 4 (1%). На десятом уровне: 26% обычное, 50% редкое, 17% эпическое, 7% легендарное.
                Для каждого вида снаряжения в продаже не меньше <b className="text-parch">6 вариантов</b>. Каждая позиция с шансом{" "}
                <b className="text-parch">15%</b> выходит уровня лавки (база при этом не выше её уровня);
                «Обновить прилавок» генерирует новый набор товаров, а не перемешивает старый.
                Припасы и реагенты можно продавать. Купить припас или реагент можно, только если его уровень
                не выше уровня лавки. Фильтры: снаряжение — по слоту (шлем, тело, наручи, ботинки, кольца и т. д.),
                припасы — по уровню, реагенты — по категории; реагенты сначала идут по уровню.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <FlaskConical size={15} className="mt-1 shrink-0 text-flame" aria-hidden />
              <span>
                Реагентов {REAGENTS.length} видов. Урон расходников — 15 + 2 × ЛОВ,
                урон приёмов и свитков — 10 + 2 × ИНТ; только свитки требуют Интеллекта для чтения.
                Обычные зелья лечения и поддержки работают без множителя. У припаса есть уровень — минимальный этаж, с которого он выпадает.
                Для всех свитков нужны <b className="text-parch">пергамент</b> и <b className="text-parch">магические чернила</b>,
                для метательных расходников — <b className="text-parch">металлолом</b>, для зелий — <b className="text-parch">фляга</b>.
                Алхимия варит зелья и свитки, мастерская собирает метательные расходники и спец. предметы.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <FlaskConical size={15} className="mt-1 shrink-0 text-flame" aria-hidden />
              <span>
                Камни — десять видов реагентов, по два на каждый уровень от 1 до 5. Камень уровня N выпадает
                с этажа N и продаётся в лавке, когда её уровень не ниже N. В рецепте «Большого зелья лечения»
                второй мох заменён гематитом, а в рецепте «Свитка огня» второй огненный гриб — ониксом.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <ScrollText size={15} className="mt-1 shrink-0 text-flame" aria-hidden />
              <span>
                Рецепты покупаются навсегда: у алхимика — зелья и свитки, у мастера — метательные расходники и спец. предметы
                (вкладка «Жители»: подвкладки «Рецепты» и «Создание»). Самые дешёвые листы открыты сразу, самые дорогие — при доверии 5. Создание возможно в лобби при нужном Интеллекте;
                шанс успеха {Math.round((1 - BREW_FAILURE_CHANCE) * 100)}%, при неудаче реагенты сгорают.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <Hammer size={15} className="mt-1 shrink-0 text-flame" aria-hidden />
              <span>
                Кузница у кузнеца (вкладка «Жители») улучшает качество, изношенность и уровень. Цена работы —
                <b className="text-parch"> качество 100 / 500 / 1000 золота</b> (обычное → редкое → эпическое →
                легендарное), <b className="text-parch">изношенность 100 / 375</b> (потрёпанное → ношеное → новое),
                <b className="text-parch"> уровень 100 + 50 × (уровень + 1)</b>.
                Если в горн положены реагенты, неудача вещь не ломает: попытка просто не даёт результата,
                сгорают золото и реагенты. Без реагентов неудача уничтожает предмет, как раньше.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <FlaskConical size={15} className="mt-1 shrink-0 text-flame" aria-hidden />
              <span>
                Реагенты в горне снижают шанс неудачи. Полный набор: качество —
                <b className="text-parch"> 5 реагентов</b> (обычное → редкое, неудача 10%),
                <b className="text-parch"> 15</b> (редкое → эпическое, 25%),
                <b className="text-parch"> 25</b> (эпическое → легендарное, 45%);
                изношенность — <b className="text-parch">5 металлолома</b> (потрёпанное → ношеное, 0%) и
                <b className="text-parch"> 10 металлолома + 5 других реагентов</b> (ношеное → новое, 25%);
                уровень — <b className="text-parch">2 реагента за каждый уровень предмета</b>, шанс неудачи вдвое
                ниже обычного. Неполный набор снижает риск лишь частично, а без реагентов риск максимальный.
                Не хватает реагентов — кнопка <b className="text-parch">«Докупить»</b> покупает недостающее по цене лавки:
                каждая единица считается отдельной покупкой, купон скидки действует на одну из них.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <FlaskConical size={15} className="mt-1 shrink-0 text-flame" aria-hidden />
              <span>
                Набор складывается из разных реагентов, сумма при этом та же. Качество: 5 — костяная пыль 2,
                порох 2, кровавый мох 1; 15 — костяная пыль 6, порох 5, слеза банши 4; 25 — костяная пыль 8,
                порох 7, уголь с дна 5, шёлк паука 5. Изношенность: 5 металлолома, затем 10 металлолома
                и 5 зачарованной ткани. Уровень: 40% горькой полыни, 30% шёлка паука и 30% угля с дна
                от общей суммы. Наведи курсор на плитку «реагенты» у улучшения — покажет состав и сколько
                чего есть в сумке. Другие реагенты вместо нужных не подходят: неполный набор снижает риск только по нужным долям.
                Металлолом годится только на изношенность: в качество и уровень его не кладут.
                В горн не идут пергамент, магические чернила и фляга — они нужны рецептам.
                Не класть реагенты можно, но тогда любая неудача стоит вещи.
              </span>
            </p>
          </Reference>

          <Reference id="guide-quests" title="Жители деревни">
            <p>
              Вкладка «Жители» — восемь NPC: священник, кузнец, торговец, волшебник, наёмник, проходимец, алхимик и мастер.
              Они выдают задания; можно вести до четырёх одновременно.
              <b className="text-parch"> Убить</b> — существо на указанном этаже; оно отмечено на карте
              восклицательным знаком и засчитывается сразу, сдать можно в лобби.
              <b className="text-parch"> Принести</b> — трофей с существа, остатки товарища или живого товарища:
              метки видны даже в тумане, а принесённое попадает в лобби только если ты вернулся живым.
              <b className="text-parch"> Реагенты</b> — берутся из сумки при сдаче.
            </p>
            <p>
              Кузнец и торговец иногда дают скидку 25% на одну следующую покупку. Волшебник продаёт свитки и зелья
              по три штуки. Священник продаёт благословение на один поход. Наёмник — редкое и лучшее снаряжение по двойной
              цене, уровень не выше открытого этажа. Проходимец — реагенты с чёрного хода дешевле, но ограниченно. После каждого нового этажа появляются 1–2 задания,
              а товары волшебника, проходимца и наёмника обновляются.
            </p>
            <p>
              <b className="text-parch"> Доверие</b> — от 0 до 5 у каждого жителя. Каждое сданное задание этого NPC даёт +1.
              С ростом доверия открываются новые товары: у волшебника, проходимца и наёмника — новые позиции на витрине,
              у священника — сильные благословения (Стальная вера от 4, Благодать от 5), у кузнеца и торговца скидка 25%
              на каждое задание с доверием 3. Каждый житель здоровается по-разному, в зависимости от доверия.
            </p>
          </Reference>

          <Reference id="guide-bestiary" title="Бестиарий, угрозы и добыча">
            <p className="flex items-start gap-2">
              <Skull size={15} className="mt-1 shrink-0 text-flame" aria-hidden />
              <span>
                На этаже N встречаются монстры уровня N−1, N и N+1. Переход 1→2 усиливает здоровье, урон и броню
                в <b className="text-parch">1.50</b> раза, 2→3 — в <b className="text-parch">1.45</b>, дальше множитель
                перехода снижается на 0.05 за уровень, но никогда не опускается ниже <b className="text-parch">1.05</b>.
                Число ходов не масштабируется.
              </span>
            </p>
            <p>
              Приёмы с негативными эффектами — страх, печати, порчу, яд, кровотечение, раскол, оглушение, мрак,
              холодное касание и силу ада — тварь применяет с <b className="text-parch">общей перезарядкой
              3 раунда</b>: применив любой из них, она три раунда не может пользоваться остальными и бьёт
              обычными ударами, двойным выпадом, похищением жизни или уходит в стойку.
            </p>
            <p>
              Обычный монстр (80% до 10-го этажа) даёт добычу: золото, реагенты, припасы и снаряжение выпадают каждое своим
              броском, так что с одного монстра может упасть сразу несколько наград. Ужас (15%) сильнее и оставляет снаряжение чаще.
              Катастрофа (5%) — мини-босс с дополнительными приёмами, эффектами и печатью.
              С 11-го этажа обычных становится меньше: за каждый этаж −4 п.п. обычных, +3 п.п. ужаса и +1 п.п. катастрофы.
              Когда обычные исчезают (30-й этаж), катастрофа каждый этаж получает ещё 1 п.п. за счёт ужаса и станет 100% на 105-м.
              Босс охраняет лестницу и всегда оставляет трофей: 50% редкий, 10% эпический, 1% легендарный.
              Печати (немота, забвение, оковы) накладывают только катастрофы и стражи лестниц:
              у обычного монстра и ужаса их не бывает.
            </p>
            <p>
              Приёмы с негативными эффектами — страх, печати, порча, яд, кровотечение, раскол, мрак, немота лечения и
              горение — уходят на <b className="text-parch">перезарядку 3 раунда</b>: использованный в раунде N приём
              снова доступен с раунда N+3. Пока он перезаряжается, тварь бьёт обычной атакой или держит защиту.
              В кодексе противника у каждого такого приёма видно, сколько раундов осталось.
            </p>
            <p className="text-[0.93rem] text-mute">
              Любая тварь — это пара «тип + род». Тип задаёт профиль боя, род — иммунитеты, уязвимости и приёмы.
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              {MONSTER_TYPES.map((id) => (
                <div key={id} className="border border-line bg-black/30 p-2 text-[0.93rem]">
                  <b className="text-parch">{MONSTER_TYPE_META[id].name}.</b>{" "}
                  <span className="text-mute">{MONSTER_TYPE_META[id].note}</span>
                </div>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {MONSTER_RACES.map((id) => (
                <div key={id} className="border border-line bg-black/30 p-2 text-[0.93rem]">
                  <b className="text-flamehi">{MONSTER_RACE_META[id].name}.</b>{" "}
                  <span className="text-mute">{MONSTER_RACE_META[id].note}</span>
                </div>
              ))}
            </div>
            <Btn onClick={onOpenBestiary}>
              <Swords size={14} className="mr-1.5 inline" aria-hidden />
              Открыть бестиарий
            </Btn>
          </Reference>

          <Reference id="guide-events" title="События в комнатах">
            <p>
              События стоят в комнатах: одна комната — одно событие, а значок на карте сразу
              говорит, что тебя ждёт. Событие срабатывает, когда ты шагаешь на его клетку, а не при входе в комнату. На этаж выпадает одно <b className="text-verd">положительное</b>,
              одно-два <b className="text-flame">нейтральных</b> и одно <b className="text-rubric">негативное</b>;
              на 1–2 этажах негативного нет — только положительное и нейтральное.
            </p>
            <ul className="mt-2 space-y-1.5 text-[0.93rem] text-mute">
              <li>
                <b className="text-verd">Положительное:</b> дар без подвоха — лечение, свет, золото, вещь.
                Взять можно один раз; «не сейчас» оставляет событие на карте до следующего захода.
              </li>
              <li>
                <b className="text-flame">Нейтральное:</b> две проверки характеристик и уход. Шанс удачи
                растёт на 5 % за каждую единицу характеристики сверх трёх, поэтому сильный лезет к алтарю,
                ловкий — к вороту, умный — к запискам.
              </li>
              <li>
                <b className="text-rubric">Негативное:</b> срабатывает само, как только ты шагнул на его клетку.
                Оно бьёт здоровьем, золотом, ядом или проклятием, а иногда призывает катастрофу или
                четырёх тварей прямо на карту рядом с героем.
              </li>
            </ul>
            {[
              { kind: "positive", title: "Положительные", list: POSITIVE_EVENTS, tone: "text-verd" },
              { kind: "neutral", title: "Нейтральные", list: NEUTRAL_EVENTS, tone: "text-flame" },
              { kind: "negative", title: "Негативные", list: NEGATIVE_EVENTS, tone: "text-rubric" },
            ].map((group) => (
              <div key={group.kind} className="mt-3 space-y-2">
                <div className={`font-mono text-[0.72rem] uppercase tracking-[0.16em] ${group.tone}`}>
                  {group.title} — {group.list.length}
                </div>
                {group.list.map((ev) => (
                  <details key={ev.id} className="group border border-line bg-black/25">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2">
                      <span className="font-display text-[1.02rem] uppercase tracking-[0.08em] text-flamehi">{ev.name}</span>
                      <ChevronRight size={14} className="text-mute transition-transform group-open:rotate-90" aria-hidden />
                    </summary>
                    <div className="border-t border-line/60 px-3 py-2">
                      <p className="text-[0.93rem] italic text-mute">{ev.prompt}</p>
                      {ev.kind === "negative" ? (
                        <p className="mt-2 border-l-2 border-rubric/60 pl-2.5 text-[0.92rem] text-mute">{ev.text}</p>
                      ) : (
                        <ul className="mt-2 space-y-1.5 text-[0.92rem]">
                          {ev.choices.map((c) => (
                            <li key={c.id} className="border-l-2 border-flamedim/60 pl-2.5">
                              <b className="text-parch">{c.label}</b>{" "}
                              <span className="font-mono text-[0.84rem] text-verd">
                                {c.leave
                                  ? "без последствий"
                                  : c.stat
                                    ? `${c.stat.toUpperCase()} · удача ${Math.round(c.chance * 100)}% +5% за единицу`
                                    : "удача 100%"}
                              </span>
                              {!c.leave && (
                                <div className="text-mute">
                                  {c.detail}: {c.goodText}
                                  {c.badText ? <span className="text-rubric/80"> · иначе: {c.badText}</span> : null}
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </details>
                ))}
              </div>
            ))}
          </Reference>

          <Reference id="guide-return" title="Выход, смерть и сохранение">
            <p>
              «Покинуть подземелье» сохраняет добычу вылазки, если потерь нет. Смерть забирает часть найденного
              на этажах (на 1–2 этажах — 30%, на 3 и глубже — от 100% в начале этажа до 20% после зачистки),
              но уровень, характеристики, рецепты, уровень лавки и купленное ранее снаряжение остаются.
              Побег из боя уносит 10% трофеев текущего похода. Уход с карты на 3 и глубже этажах теряет 90% добычи
              в начале этажа и ничего — после зачистки этажа (кроме босса).
            </p>
            <p>
              Победа над Стражом открывает следующий этаж навсегда: в разделе «Подземелья» лобби можно выбрать любой открытый ярус.
              Прогресс сохраняется в браузере; обновление страницы посреди вылазки вернёт к последнему сохранению
              без текущей добычи.
            </p>
          </Reference>
        </div>
        <Rune className="mt-6" />
      </section>
    </article>
  );
}
