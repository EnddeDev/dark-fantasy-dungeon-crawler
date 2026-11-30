import { useState } from "react";
import {
  SKILL_RANK_MAX,
  skillBranchesOf,
  skillNodeById,
  skillNodeText,
  skillPointsAvailable,
  skillPointsEarned,
  skillPointsSpent,
  skillRankOf,
  type SkillBranchDef,
  type SkillNodeDef,
} from "../game/archetypeSkills";
import { ARCHETYPES, type ArchetypeId } from "../game/archetypes";
import { SPECIAL_CONCENTRATION } from "../game/battle";
import type { Player } from "../game/types";
import { Btn, Panel } from "./ui";

const KIND_LABEL: Record<SkillNodeDef["kind"], string> = {
  passive: "Пассив",
  technique: "Приём",
  upgrade: "Усиление",
  effect: "Эффект",
};

/* Ключ выбора корня-архетипа: не совпадает ни с одним id узла. */
const ARCHETYPE_KEY = "__archetype__";

/* Линии дерева: тонкие полоски между плитками, как в древе навыков. */
const LINE = "bg-flamedim/70";

/**
 * Экран «Навыки»: дерево архетипа. Сверху — архетип, от него расходятся три ветки-колонки.
 * В каждой ветке: пассив → приём → два узла-потомка (усиление и эффект), соединённые линиями.
 * Нажатие на плитку открывает описание узла внизу; «−» и «+1» меняют ранг.
 */
export function SkillsPanel({
  player,
  onRank,
}: {
  player: Player;
  onRank: (nodeId: string, rank: number) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  if (!player.archetype) return null;
  const archetype = ARCHETYPES[player.archetype];
  const branches = skillBranchesOf(player.archetype);
  const earned = skillPointsEarned(player.level);
  const spent = skillPointsSpent(player.skillRanks);
  const free = skillPointsAvailable(player);
  const selectedNode = selected && selected !== ARCHETYPE_KEY ? skillNodeById(selected) : null;

  return (
    <Panel
      className="p-4"
      title="Навыки"
      right={
        <span className="font-mono text-sm tab text-flame">
          очки: <span className="text-flamehi">{free}</span>
          <span className="text-mute"> / {earned} (потрачено {spent})</span>
        </span>
      }
    >
      {free > 0 && (
        <p className="mb-3 border border-verd/60 bg-verd/10 px-3 py-2 font-mono text-[0.95rem] text-verd">
          Свободно очков навыков: <b>{free}</b>. Распредели их по узлам дерева.
        </p>
      )}
      <p className="text-[1rem] leading-relaxed text-parch/85">
        Дерево {ARCHETYPES[player.archetype].name.toLowerCase()}: три ветки, в каждой пассив, приём оружия, усиление
        приёма и новый эффект. Узел открывается после предыдущего, каждый качается до {SKILL_RANK_MAX}. Очко за каждый
        уровень выше 5; на 15 уровне — 10. Полное дерево стоит 36 очков, выбор важнее.
      </p>

      <div className="mt-4 overflow-x-auto pb-2">
        <div className="min-w-[700px]">
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => setSelected(ARCHETYPE_KEY)}
              aria-pressed={selected === ARCHETYPE_KEY}
              title={`Спец-приём: ${archetype.special.name}`}
              className={`border-2 border-flamedim bg-black/40 px-6 py-2 text-center transition-colors hover:bg-flame/10 ${
                selected === ARCHETYPE_KEY ? "ring-1 ring-flamehi" : ""
              }`}
            >
              <div className="font-display text-[0.95rem] uppercase tracking-[0.12em] text-flamehi">{archetype.name}</div>
              <div className="font-mono text-[0.75rem] text-mute">корень · спец-приём</div>
            </button>
            <div className={`h-5 w-px ${LINE}`} />
          </div>

          <div className="relative grid grid-cols-3">
            {/* Горизонтальная линия от центра первой ветки до центра третьей. */}
            <div className={`absolute left-[16.66%] right-[16.66%] top-0 h-px ${LINE}`} />
            {branches.map((branch) => (
              <BranchColumn
                key={branch.id}
                branch={branch}
                player={player}
                selected={selected}
                onSelect={setSelected}
                onRank={onRank}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 border-t border-line/60 pt-3">
        {selected === ARCHETYPE_KEY ? (
          <ArchetypeSpecialDetails archetype={player.archetype} />
        ) : selectedNode ? (
          <NodeDetails node={selectedNode} player={player} />
        ) : (
          <p className="text-sm italic text-mute">Нажмите на узел или на архетип, чтобы прочитать описание.</p>
        )}
      </div>
    </Panel>
  );
}

function BranchColumn({
  branch,
  player,
  selected,
  onSelect,
  onRank,
}: {
  branch: SkillBranchDef;
  player: Player;
  selected: string | null;
  onSelect: (id: string) => void;
  onRank: (nodeId: string, rank: number) => void;
}) {
  const [passive, tech, up, fx] = branch.nodes;
  const tileProps = { player, selected, onSelect, onRank };
  return (
    <div className="flex flex-col items-center px-2">
      <div className={`h-5 w-px ${LINE}`} />
      <div className="text-center">
        <div className="font-display text-[1rem] uppercase tracking-[0.1em] text-parch">{branch.name}</div>
        <p className="mt-1 text-[0.82rem] leading-snug text-parch/70">{branch.desc}</p>
      </div>
      <div className={`h-4 w-px ${LINE}`} />
      <NodeTile node={passive} {...tileProps} />
      <div className={`h-4 w-px ${LINE}`} />
      <NodeTile node={tech} {...tileProps} />
      <div className={`h-4 w-px ${LINE}`} />
      {/* Два потомка приёма: линия делит их пополам, от неё отходят вертикальные стойки. */}
      <div className="relative grid w-full grid-cols-2">
        <div className={`absolute left-1/4 right-1/4 top-0 h-px ${LINE}`} />
        <div className="flex flex-col items-center">
          <div className={`h-4 w-px ${LINE}`} />
          <NodeTile node={up} {...tileProps} />
        </div>
        <div className="flex flex-col items-center">
          <div className={`h-4 w-px ${LINE}`} />
          <NodeTile node={fx} {...tileProps} />
        </div>
      </div>
    </div>
  );
}

function NodeTile({
  node,
  player,
  selected,
  onSelect,
  onRank,
}: {
  node: SkillNodeDef;
  player: Player;
  selected: string | null;
  onSelect: (id: string) => void;
  onRank: (nodeId: string, rank: number) => void;
}) {
  const rank = skillRankOf(player, node.id);
  const parentOpen = !node.requires || skillRankOf(player, node.requires) >= 1;
  const free = skillPointsAvailable(player);
  const canUp = parentOpen && rank < SKILL_RANK_MAX && free >= 1;
  const canDown = rank > 0;
  const isSelected = selected === node.id;
  const border = rank > 0 ? "border-flamehi" : parentOpen ? "border-flamedim/70" : "border-mute/40";
  return (
    <div className="flex w-full flex-col items-center">
      <button
        type="button"
        onClick={() => onSelect(node.id)}
        aria-pressed={isSelected}
        title={`${KIND_LABEL[node.kind]}: ${node.name}`}
        className={`flex h-16 w-16 flex-col items-center justify-center border-2 bg-slab2 transition-colors hover:bg-flame/10 ${border} ${
          isSelected ? "ring-1 ring-flamehi" : ""
        } ${parentOpen ? "" : "opacity-50"}`}
      >
        <span className="font-mono text-[0.68rem] uppercase tracking-wide text-mute">{KIND_LABEL[node.kind]}</span>
        <span
          className={`font-mono text-[0.95rem] tab ${rank > 0 ? "text-flamehi" : "text-parch/70"}`}
          aria-label={`Ранг ${rank} из ${SKILL_RANK_MAX}`}
        >
          {rank}/{SKILL_RANK_MAX}
        </span>
      </button>
      <div className="mt-1 min-h-[2.2rem] max-w-[9.5rem] text-center text-[0.8rem] leading-tight text-parch/85">
        {node.name}
      </div>
      <div className="flex gap-1">
        <Btn tone="ghost" disabled={!canDown} onClick={() => onRank(node.id, rank - 1)} title="Снизить ранг">
          −
        </Btn>
        <Btn tone={canUp ? "flame" : "ghost"} disabled={!canUp} onClick={() => onRank(node.id, rank + 1)} title="Повысить ранг">
          +1
        </Btn>
      </div>
    </div>
  );
}

function NodeDetails({ node, player }: { node: SkillNodeDef; player: Player }) {
  const rank = skillRankOf(player, node.id);
  const req = node.requires ? skillNodeById(node.requires) : null;
  const parentOpen = !req || skillRankOf(player, req.id) >= 1;
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-display text-[1.02rem] uppercase tracking-[0.1em] text-flamehi">{node.name}</span>
        <span className="font-mono text-[0.8rem] text-mute">{KIND_LABEL[node.kind]}</span>
        <span className="font-mono text-[0.9rem] tab text-flamehi">
          ранг {rank}/{SKILL_RANK_MAX}
        </span>
      </div>
      <p className="mt-1 text-[0.95rem] leading-snug text-parch/85">{skillNodeText(node, Math.max(1, rank))}</p>
      {!parentOpen && req && (
        <p className="mt-1 font-mono text-[0.82rem] text-rubric">Сначала откройте «{req.name}».</p>
      )}
    </div>
  );
}

/** Описание спец-приёма архетипа: открывается по нажатию на корень дерева. */
export function ArchetypeSpecialDetails({ archetype }: { archetype: ArchetypeId }) {
  const def = ARCHETYPES[archetype];
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-display text-[1.02rem] uppercase tracking-[0.1em] text-flamehi">{def.special.name}</span>
        <span className="font-mono text-[0.8rem] text-mute">спец-приём · {def.name}</span>
      </div>
      <p className="mt-1 text-[0.95rem] leading-snug text-parch/85">{def.special.desc}</p>
      <p className="mt-1 font-mono text-[0.82rem] text-mute">
        В бою открывается при концентрации {SPECIAL_CONCENTRATION} и тратит {SPECIAL_CONCENTRATION}; остаток сохраняется.
      </p>
    </div>
  );
}
