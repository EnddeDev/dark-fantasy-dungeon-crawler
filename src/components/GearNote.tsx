import type { ReactNode } from "react";
import { Check, Eye, Lock, Sparkles, Sword } from "lucide-react";
import {
  ARMOR_SKILLS,
  GEAR_BASES,
  EPIC_SKILLS,
  LEGENDARY_PASSIVES,
  armorSkillDesc,
  armorSkillFor,
  RARITY_META,
  RARE_AFFIXES,
  STAT_META,
  WEAR_META,
  WEAR_RANGE,
  gearBuyPrice,
  gearSellPrice,
  gearClassLabel,
  gearRequirement,
  identifyIntReq,
  identifyReqs,
  scaledGearStats,
  slotsForItem,
  epicSkillDesc,
  legendaryPassiveDesc,
  rareAffixDesc,
  canTwoHandGrip,
  effectiveHands,
  gearAffinity,
  gearKindFor,
  weaponTechniqueDesc,
} from "../game/content";
import { derived } from "../game/battle";
import { techniqueIntReq } from "../game/gearScaling";
import { GEAR_EFFECTS, GEAR_PASSIVES, effectDetail, passiveDetail } from "../game/gearEffects";
import { ARCHETYPES } from "../game/archetypes";
import { SLOT_META } from "../game/types";
import type { GearItem, Player, Slot } from "../game/types";
import { ItemArt } from "./ItemArt";
import { Btn, Modal, RARITY_TEXT, Tag } from "./ui";

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-3">
      <h3 className="sc mb-2 text-[0.86rem] text-flamedim">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1">
      <dt className="text-[0.98rem] text-mute">{label}</dt>
      <dd className="text-right font-mono text-[0.98rem] tab text-parch">{value}</dd>
    </div>
  );
}

/**
 * Полный разбор открывается кнопкой карточки, а не наведением мыши.
 * Без `player` окно только для просмотра (предмет другого игрока): без проверок «✓/✗»,
 * сравнения с надетым, цены продажи и кнопок исследования.
 */
export function GearNote({
  item,
  player,
  onClose,
  inShop = false,
  buyPrice,
  onIdentify,
  actions,
}: {
  item: GearItem;
  player?: Player;
  onClose: () => void;
  inShop?: boolean;
  /** Цена покупки, если она не базовая (наёмник, скидка). */
  buyPrice?: number;
  onIdentify?: (uid: string, mode: "int" | "gold") => void;
  /** Дополнительные кнопки перед «Закрыть»: надеть, снять, продать. */
  actions?: ReactNode;
}) {
  const st = scaledGearStats(item);
  const archetype = st.base.archetype ? ARCHETYPES[st.base.archetype] : null;
  const readOnly = !player;
  const intDiscount = player ? derived(player).intDiscount : 0;
  const level = item.level ?? 1;
  const req = gearRequirement(item);
  /* Неисследованный аксессуар показывает первый эффект; остальные скрыты до исследования. */
  const peekEffect = !item.identified && gearKindFor(item) === "accessory" && item.effects[0] ? item.effects[0] : null;
  const research = identifyReqs(item);
  const researchInt = identifyIntReq(item, intDiscount);
  const range = WEAR_RANGE[item.wear];
  const allowed = slotsForItem(item);
  const equip: Partial<Record<Slot, string | null>> = player?.equip ?? {};
  const armory = player?.armory ?? [];
  const wornIn = allowed.filter((slot) => equip[slot] === item.uid);
  const compareSlot = allowed.find((slot) => equip[slot] && equip[slot] !== item.uid) ?? allowed[0];
  const compared = armory.find((entry) => entry.uid === equip[compareSlot]);
  const other = !wornIn.length && compared && compared.uid !== item.uid ? scaledGearStats(compared) : null;
  const gripNote = canTwoHandGrip(item) ? (item.grip === "two" ? "Двумя руками (урон ×1.5)" : "Одной рукой; можно взять двумя (×1.5)") : effectiveHands(item) === 2 ? "Обе руки" : "Одна рука";
  const skill = st.skill;
  const skillInt = skill ? Math.max(1, skill.intReq - intDiscount) : 0;
  const skillOpen = !!skill && !!player && player.stats.int >= skillInt;
  const statOk = !req.stat || !player || player.stats[req.stat] >= req.value;
  const levelOk = !player || player.level >= level;
  const spread = Math.round((item.statMult - 1) * 100);
  const avg = (range?: [number, number]) => range ? (range[0] + range[1]) / 2 : 0;
  const deltas = other ? [
    { label: "Средний урон", value: Math.round((avg(st.dmg) - avg(other.dmg)) * 10) / 10 },
    { label: "Броня", value: st.armor - other.armor },
    { label: "Здоровье", value: st.hp - other.hp },
    { label: "Уклонение, п.п.", value: Math.round((st.evade - other.evade) * 100) },
    { label: "Регенерация", value: st.regen - other.regen },
  ].filter((entry) => entry.value !== 0) : [];

  return (
    <Modal
      title={st.base.name}
      sub="Полная информация о предмете"
      onClose={onClose}
      actions={
        <>
          {actions}
          <Btn onClick={onClose}>Закрыть</Btn>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-4">
          <ItemArt id={item.baseId} name={st.base.name} size={76} rarity={item.identified ? item.rarity : undefined} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1.5">
              <Tag>{gearClassLabel(item)}</Tag>
              <Tag>Уровень {level}</Tag>
              <Tag tone={item.wear === "new" ? "verd" : item.wear === "battered" ? "rubric" : "mute"}>{WEAR_META[item.wear].name}</Tag>
              {item.identified ? (
                <span className={`border border-line px-1.5 py-[3px] font-mono text-[0.86rem] leading-none ${RARITY_TEXT[item.rarity]}`}>{RARITY_META[item.rarity].name}</span>
              ) : <Tag tone="flame">Редкость неизвестна</Tag>}
              {wornIn.length > 0 && <Tag tone="verd">Надето: {wornIn.map((slot) => SLOT_META[slot].short).join(", ")}</Tag>}
              {archetype && <Tag tone="flame">Архетип: {archetype.name}</Tag>}
            </div>
            <p className="mt-2 text-[1rem] italic leading-relaxed text-mute">{st.base.desc}</p>
          </div>
        </div>

        <DetailSection title="Требования и ячейки">
          <div className="flex flex-wrap gap-2">
            {readOnly ? (
              <Tag>{req.stat ? `Требует ${STAT_META[req.stat].name}: ${req.value}` : "Без требований к характеристикам"}</Tag>
            ) : (
              <>
                <Tag tone={statOk ? "verd" : "rubric"}>
                  {req.stat
                    ? `${STAT_META[req.stat].name}: ${player.stats[req.stat]}/${req.value} ${statOk ? "✓" : "✗"}`
                    : `Без требований к характеристикам ${statOk ? "✓" : "✗"}`}
                </Tag>
                <Tag tone={levelOk ? "verd" : "rubric"}>Уровень персонажа: {player.level}/{level} {levelOk ? "✓" : "✗"}</Tag>
              </>
            )}
          </div>
          <p className="mt-2 text-[0.96rem] leading-relaxed text-mute">
            Ячейки: {allowed.map((slot) => SLOT_META[slot].name).join(" / ")}.
            {effectiveHands(item) === 2 && " Оружие занимает обе руки."}
          </p>
        </DetailSection>

        <DetailSection title="Характеристики этого экземпляра">
          <dl>
            {st.dmg && <Row label="Урон оружия" value={`${st.dmg[0]}–${st.dmg[1]}`} />}
            {st.armor > 0 && <Row label="Броня" value={`+${st.armor}`} />}
            {st.hp > 0 && <Row label="Здоровье" value={`+${st.hp}`} />}
            {st.evade > 0 && <Row label="Уклонение" value={`+${Math.round(st.evade * 100)}%`} />}
            {st.barrier > 0 && <Row label="Маг. барьер" value={`+${st.barrier}`} />}
            {st.regen > 0 && <Row label="Регенерация" value={`+${st.regen} за ход`} />}
            <Row label="Хват" value={gripNote} />
            <Row label="Состояние" value={`${WEAR_META[item.wear].name} · ×${st.wearMult.toFixed(3)}`} />
            <Row label="Диапазон состояния" value={`×${range.lo}–${range.hi}, базовый ×${range.base}`} />
            <Row label="Разброс параметров" value={`${spread > 0 ? "+" : ""}${spread}%`} />
            {st.dmg && <Row label="Множитель урона R" value={`×${(item.dmgMult ?? 1).toFixed(3)}`} />}
            {!readOnly && <Row label={inShop ? "Цена покупки" : "Цена продажи"} value={`${inShop ? buyPrice ?? gearBuyPrice(item) : gearSellPrice(item)} зол.`} />}
          </dl>
        </DetailSection>

        {other && (
          <DetailSection title={`Сравнение с надетым: ${other.base.name}`}>
            {deltas.length ? (
              <dl>{deltas.map((delta) => (
                <div key={delta.label} className="flex justify-between gap-3 py-1 text-[0.98rem]">
                  <dt className="text-mute">{delta.label}</dt>
                  <dd className={`font-mono tab ${delta.value > 0 ? "text-verd" : "text-rubric"}`}>{delta.value > 0 ? "+" : ""}{delta.value}</dd>
                </div>
              ))}</dl>
            ) : <p className="text-[0.97rem] text-mute">Базовые параметры совпадают.</p>}
            <p className="mt-1 text-[0.9rem] leading-snug text-mute">Сравниваются базовые параметры вещей; итоговые значения также зависят от характеристик и эффектов персонажа.</p>
          </DetailSection>
        )}

        {skill && (
          <DetailSection title="Приём оружия">
            <div className="border-l-2 border-flamedim bg-black/25 px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 font-display text-[1.08rem] uppercase tracking-[0.05em] text-flamehi"><Sword size={15} aria-hidden />{skill.name}</h4>
                {readOnly ? (
                  <span className="font-mono text-[0.9rem] text-mute">ИНТ {skillInt}</span>
                ) : (
                  <span className={`flex items-center gap-1 font-mono text-[0.9rem] ${skillOpen ? "text-verd" : "text-rubric"}`}>
                    {skillOpen ? <Check size={13} aria-hidden /> : <Lock size={13} aria-hidden />} ИНТ {skillInt} · {skillOpen ? "открыт" : "закрыт"}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[1rem] leading-relaxed text-parch/90">{weaponTechniqueDesc(skill, player?.skillRanks)}</p>
              <p className="mt-1.5 font-mono text-[0.9rem] text-mute">Откат: {skill.cooldown}. Масштабирование: {STAT_META[skill.scaleStat].short} ×{skill.scaleMult}.</p>
            </div>
          </DetailSection>
        )}

        <DetailSection title="Свойства и способности">
          {!item.identified ? (
            <div className="space-y-3">
              {peekEffect && GEAR_EFFECTS[peekEffect] && (
                <div className="border-l-2 border-verd/60 pl-3">
                  <h4 className="font-display text-[1.08rem] uppercase tracking-[0.04em] text-verd">{GEAR_EFFECTS[peekEffect].name}</h4>
                  <p className="mt-1 text-[0.98rem] leading-relaxed text-parch/85">{effectDetail(peekEffect, level, item.effectRolls?.[peekEffect])}</p>
                </div>
              )}
            <div className="border border-dashed border-flamedim/60 bg-black/25 p-3">
              <h4 className="flex items-center gap-2 font-display text-[1.08rem] uppercase tracking-[0.05em] text-flame"><Eye size={16} aria-hidden />Качество скрыто туманом</h4>
              <p className="mt-2 text-[0.98rem] leading-relaxed text-mute">
                {inShop
                  ? "Редкость, дополнительные свойства и способности станут известны после покупки и исследования в арсенале."
                  : "Исследуйте предмет, чтобы раскрыть редкость, дополнительные свойства и способности."}
              </p>
              {!inShop && onIdentify && player && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Btn tone="verd" disabled={player.stats.int < researchInt} onClick={() => onIdentify(item.uid, "int")}>
                    Исследовать · ИНТ {researchInt}
                  </Btn>
                  <Btn tone="flame" disabled={player.gold < research.gold} onClick={() => onIdentify(item.uid, "gold")}>
                    Оплатить · {research.gold} зол.
                  </Btn>
                </div>
              )}
              <p className="mt-2 text-[0.9rem] text-mute">Исследование за Интеллект не тратит золото.</p>
            </div>
            </div>
          ) : (
            <div className="space-y-3">
              {item.rarity === "common" && !item.effects.length && !item.epicSkill && !item.armorSkill && !item.passive && !item.rareAffix && !item.legendaryPassive && (
                <p className="text-[0.98rem] italic text-mute">Обычное качество: дополнительных свойств нет.</p>
              )}
              {item.effects.map((id, index) => {
                const effect = GEAR_EFFECTS[id];
                return effect ? (
                  <div key={`${id}-${index}`} className="border-l-2 border-verd/60 pl-3">
                    <h4 className="font-display text-[1.08rem] uppercase tracking-[0.04em] text-verd">{effect.name}</h4>
                    <p className="mt-1 text-[0.98rem] leading-relaxed text-parch/85">{effectDetail(id, level, item.effectRolls?.[id])}</p>
                  </div>
                ) : null;
              })}
              {item.rareAffix && (
                <div className="border-l-2 border-verd/60 pl-3">
                  <h4 className="font-display text-[1.08rem] uppercase tracking-[0.04em] text-verd">{RARE_AFFIXES[item.rareAffix].name}</h4>
                  <p className="mt-1 text-[0.98rem] leading-relaxed text-parch/85">{rareAffixDesc(item.rareAffix, level)}</p>
                </div>
              )}
              {item.epicSkill && (
                <div className="border-l-2 border-flamedim pl-3">
                  <h4 className="flex items-center gap-2 font-display text-[1.08rem] uppercase tracking-[0.04em] text-flamehi"><Sparkles size={14} aria-hidden />{EPIC_SKILLS[item.epicSkill].name}</h4>
                  <p className="mt-1 text-[0.98rem] leading-relaxed text-parch/85">{epicSkillDesc(item.epicSkill, level)}</p>
                  <p className="mt-1 font-mono text-[0.9rem] text-mute">Эпический приём · ИНТ {Math.max(1, techniqueIntReq(level, gearAffinity(item)) - intDiscount)} · откат {EPIC_SKILLS[item.epicSkill].cooldown}</p>
                </div>
              )}
              {item.armorSkill && ARMOR_SKILLS[item.armorSkill] && (
                <div className="border-l-2 border-flamedim pl-3">
                  <h4 className="flex items-center gap-2 font-display text-[1.08rem] uppercase tracking-[0.04em] text-flamehi"><Sparkles size={14} aria-hidden />{ARMOR_SKILLS[item.armorSkill].name}</h4>
                  <p className="mt-1 text-[0.98rem] leading-relaxed text-parch/85">{armorSkillDesc(ARMOR_SKILLS[item.armorSkill])}</p>
                  <p className="mt-1 font-mono text-[0.9rem] text-mute">Приём брони · {STAT_META[ARMOR_SKILLS[item.armorSkill].scaleStat].short}{(armorSkillFor(item)?.intReq ?? 0) > 0 ? ` ${Math.max(1, (armorSkillFor(item)?.intReq ?? 0) - (ARMOR_SKILLS[item.armorSkill].scaleStat === "int" ? intDiscount : 0))}` : ""} · откат {ARMOR_SKILLS[item.armorSkill].cooldown}</p>
                </div>
              )}
              {item.passive && (
                <div className="border-l-2 border-flamedim pl-3">
                  <h4 className="font-display text-[1.08rem] uppercase tracking-[0.04em] text-flamehi">{GEAR_PASSIVES[item.passive].name}</h4>
                  <p className="mt-1 text-[0.98rem] leading-relaxed text-parch/85">{passiveDetail(item.passive, level)}</p>
                </div>
              )}
              {item.legendaryPassive && (
                <div className="border-l-2 border-flamedim pl-3">
                  <h4 className="font-display text-[1.08rem] uppercase tracking-[0.04em] text-flamehi">{LEGENDARY_PASSIVES[item.legendaryPassive].name}</h4>
                  <p className="mt-1 text-[0.98rem] leading-relaxed text-parch/85">{legendaryPassiveDesc(item.legendaryPassive, level)}</p>
                </div>
              )}
            </div>
          )}
        </DetailSection>
      </div>
    </Modal>
  );
}

/**
 * Окно неопознанного предмета у другого игрока. Полного `GearItem` здесь нет:
 * сервер отдаёт только то, что владелец видит до исследования, поэтому статы не считаем.
 */
export function HiddenGearNote({
  item,
  onClose,
}: {
  item: { baseId: string; name: string; level: number; classLabel: string; wear: GearItem["wear"]; peek: { name: string; detail: string } | null };
  onClose: () => void;
}) {
  const base = GEAR_BASES[item.baseId];
  return (
    <Modal
      title={item.name}
      sub="Предмет не исследован"
      onClose={onClose}
      actions={<Btn onClick={onClose}>Закрыть</Btn>}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-4">
          <ItemArt id={item.baseId} name={item.name} size={76} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1.5">
              <Tag>{item.classLabel}</Tag>
              <Tag>Уровень {item.level}</Tag>
              <Tag tone={item.wear === "new" ? "verd" : item.wear === "battered" ? "rubric" : "mute"}>{WEAR_META[item.wear].name}</Tag>
              <Tag tone="flame">Редкость неизвестна</Tag>
            </div>
            {base?.desc && <p className="mt-2 text-[1rem] italic leading-relaxed text-mute">{base.desc}</p>}
          </div>
        </div>

        {item.peek && (
          <DetailSection title="Первое свойство">
            <div className="border-l-2 border-verd/60 pl-3">
              <h4 className="font-display text-[1.08rem] uppercase tracking-[0.04em] text-verd">{item.peek.name}</h4>
              <p className="mt-1 text-[0.98rem] leading-relaxed text-parch/85">{item.peek.detail}</p>
            </div>
          </DetailSection>
        )}

        <DetailSection title="Качество скрыто туманом">
          <p className="flex items-center gap-2 text-[0.98rem] leading-relaxed text-mute">
            <Eye size={16} aria-hidden />
            Владелец ещё не исследовал предмет, поэтому редкость, характеристики и свойства не видны.
          </p>
        </DetailSection>
      </div>
    </Modal>
  );
}
