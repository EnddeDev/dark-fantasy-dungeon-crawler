import { shownEventKind } from "../game/mapEvents";
import { Fragment, useMemo, useState } from "react";
import { Footprints, X } from "lucide-react";
import { ITEMS, canTwoHandGrip, canWear, consumableIntReq, consumablePower, slotsForItem, wearRequirementNote } from "../game/content";
import { derived } from "../game/battle";
import { FOOD_STAMINA } from "../game/stamina";
import { Btn } from "./ui";
import { TORCH, computeVisibility, monsterKindAt, monsterThreatAt, openDirs, trapKindAt } from "../game/maze";
import { foeArtSrc } from "../game/artManifest";
import { monsterRaceArtSrc } from "../game/raceArt";
import { logOf, markAlwaysVisible } from "../game/quests";
import { BIOMES, BIOME_MAP_COLORS, biomeHealingAmount, biomeVision, mazeBiome } from "../game/biomes";
import { BiomeRule, biomeStyle } from "./BiomeLabel";
import type { GearItem, Player, Run, Slot } from "../game/types";
import { SLOT_META } from "../game/types";
import { ItemArt } from "./ItemArt";
import { PlayTopBar } from "./PlayTopBar";
import { BagModal, QuestsModal } from "./PlayModals";
import { PouchSlots } from "./PouchSlots";
import type { LobbyAccount } from "./LobbyChrome";
import { GearNote } from "./GearNote";

const CS = 34;

export function Dungeon({
  run,
  player,
  bag,
  intStat,
  intDiscount,
  path,
  pathPaused,
  onMove,
  onCellClick,
  onUseItem,
  onCancelPath,
  onResumePath,
  onSetPouch,
  onEquip,
  account,
}: {
  run: Run;
  player: Player;
  bag: Record<string, number>;
  intStat: number;
  intDiscount: number;
  path: { x: number; y: number }[];
  pathPaused: boolean;
  onMove: (dx: number, dy: number) => void;
  onCellClick: (x: number, y: number) => void;
  /** Предмет на карте; для еды — сколько единиц съесть. */
  onUseItem: (id: string, count?: number) => void;
  onCancelPath: () => void;
  onResumePath: () => void;
  onSetPouch?: (index: number, id: string | null) => string | null;
  /** Надеть предмет из рюкзака прямо на карте (без исследования). */
  onEquip?: (uid: string, slot: Slot, grip?: "one" | "two") => void;
  /** Вход или сообщество: кнопка в шапке, как в лобби. */
  account?: LobbyAccount;
}) {
  const m = run.maze;
  const biome = mazeBiome(m);
  const colors = BIOME_MAP_COLORS[biome];
  const torchActive = (run.torchTurns ?? 0) > 0;
  const radius = torchActive ? TORCH + 1 : biomeVision(biome, TORCH);
  const S = m.size;
  const W = S * CS;
  const [detailUid, setDetailUid] = useState<string | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [questsOpen, setQuestsOpen] = useState(false);
  /* Сколько единиц еды съесть на карте (выбирается степпером). */
  const [foodCount, setFoodCount] = useState(1);
  const activeQuests = logOf(player).active.length;

  /* 0 — темнота, 1 — луч факела, 2 — уже пройденные клетки */
  const vis = useMemo(() => computeVisibility(m, run.pos, run.seen, run.torchTurns ?? 0), [m, run.pos, run.seen, run.torchTurns]);
  const visAt = (x: number, y: number) => (x < 0 || y < 0 || x >= S || y >= S ? 0 : vis[y][x]);

  const wallPath = useMemo(() => {
    const parts: string[] = [];
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        if (!vis[y][x]) continue;
        const px = x * CS;
        const py = y * CS;
        if (m.h[y][x]) parts.push(`M${px} ${py}h${CS}`);
        if (m.v[y][x]) parts.push(`M${px} ${py}v${CS}`);
        if ((m.h[y + 1]?.[x] ?? true) && !visAt(x, y + 1)) parts.push(`M${px} ${py + CS}h${CS}`);
        if ((m.v[y][x + 1] ?? true) && !visAt(x + 1, y)) parts.push(`M${px + CS} ${py}v${CS}`);
      }
    }
    return parts.join(" ");
  }, [vis, m, S]);

  const neighbourCells = openDirs(m, run.pos.x, run.pos.y).map(([dx, dy]) => [run.pos.x + dx, run.pos.y + dy]);
  const isNextTo = (x: number, y: number) => neighbourCells.some(([nx, ny]) => nx === x && ny === y);

  const seenTrail: string[] = [];
  const dark: { x: number; y: number; o: number }[] = [];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      if (run.seen[`${x},${y}`] && vis[y][x] === 2) {
        seenTrail.push(`M${x * CS + CS / 2 - 1.5} ${y * CS + CS / 2 - 1.5}h3`);
        dark.push({ x, y, o: 0.28 });
      } else if (!vis[y][x]) {
        dark.push({ x, y, o: 1 });
      } else if (vis[y][x] === 1) {
        const dist = Math.max(Math.abs(x - run.pos.x), Math.abs(y - run.pos.y));
        if (dist === radius) dark.push({ x, y, o: 0.35 });
      }
    }
  }

  const px = run.pos.x * CS + CS / 2;
  const py = run.pos.y * CS + CS / 2;
  const center = (i: number) => ({ cx: (i % S) * CS + CS / 2, cy: Math.floor(i / S) * CS + CS / 2 });

  /* Маршрут, выбранный мышью: рисуем от руки рваный штрих */
  const routeD = useMemo(() => {
    if (path.length === 0) return "";
    const pts: [number, number][] = [[px, py]];
    path.forEach((c) => pts.push([c.x * CS + CS / 2, c.y * CS + CS / 2]));
    return pts.map(([x, y], i) => (i === 0 ? `M${x} ${y}` : `L${x} ${y}`)).join(" ");
  }, [path, px, py]);

  const fieldConsumables = Object.entries(bag).filter(([id]) => {
    const t = ITEMS[id]?.use?.type;
    return t === "heal" || t === "cleanse" || t === "antidote" || t === "special_map" || t === "special_water" || t === "special_torch";
  });
  /* Еда: отдельная строка с выбором количества, не кнопка «одна единица». */
  const foodEntry = Object.entries(bag).find(([id, n]) => n > 0 && ITEMS[id]?.use?.type === "special_food");


  const detailItem = player.armory.find((item) => item.uid === detailUid);
  const inspectGear = (uid: string) => {
    onCancelPath();
    setDetailUid(uid);
  };

  /* Окно предмета из рюкзака: кнопки надевания по слотам (без «Исследовать» и без смены в бою). */
  const equipActions = (item: GearItem) => {
    if (!onEquip || Object.values(player.equip).includes(item.uid)) return undefined;
    const wearable = canWear(item, player);
    const why = wearable ? undefined : wearRequirementNote(item, player);
    const equipTo = (slot: Slot, grip?: "one" | "two") => {
      onEquip(item.uid, slot, grip);
      setDetailUid(null);
    };
    return (
      <>
        {slotsForItem(item).map((target) =>
          canTwoHandGrip(item) && target === "mainHand" ? (
            <Fragment key={target}>
              <Btn tone="verd" disabled={!wearable} title={why ?? "Надеть одной рукой"} onClick={() => equipTo(target, "one")}>
                Одной рукой
              </Btn>
              <Btn tone="flame" disabled={!wearable} title={why ?? "Взять двумя руками: урон ×1.5, левая рука свободна"} onClick={() => equipTo(target, "two")}>
                Двумя руками
              </Btn>
            </Fragment>
          ) : (
            <Btn key={target} tone="verd" disabled={!wearable} title={why ?? `Надеть: ${SLOT_META[target].name}`} onClick={() => equipTo(target)}>
              Надеть: {SLOT_META[target].name}
            </Btn>
          ),
        )}
      </>
    );
  };

  return (
    <div className="biome-surface flex min-h-screen flex-col bg-soot" data-biome={biome} style={biomeStyle(biome)}>
      <PlayTopBar
        floor={run.floor}
        biome={biome}
        activeQuests={activeQuests}
        onOpenQuests={() => setQuestsOpen(true)}
        onOpenBag={() => setBagOpen(true)}
        account={account}
      />
      {biome !== "classic" && (
        <div className="border-b border-line bg-black/30 px-4 py-2 sm:px-6">
          <BiomeRule biome={biome} />
        </div>
      )}

      <div className="flex flex-1 flex-col items-center gap-6 px-4 py-6 sm:px-6 min-[1400px]:flex-row min-[1400px]:items-start min-[1400px]:justify-center">
        {/* КАРТА-ЧЕРТЁЖ */}
        <div className="relative w-full min-w-0 max-w-[600px]">
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[0.86rem] text-mute">
            <span className="tab">шагов: <span className="text-parch">{run.steps}</span></span>
            <span className="tab">добыча: <span className="text-flame">{run.gold}</span></span>
            <span className="tab text-verd">ключи: {run.keys}</span>
            {torchActive && <span className="tab text-flame">факел: {run.torchTurns} ход.</span>}
            {run.mapRevealed && <span className="tab text-flame">карта раскрыта</span>}
          </div>
          <div className="grain relative border border-line bg-ink p-2 shadow-[0_30px_80px_-40px_#000]">
            <svg viewBox={`-6 -6 ${W + 12} ${W + 12}`} className="block w-full" role="img" aria-label={`План подземелья: ${BIOMES[biome].name}`}>
              <defs>
                <radialGradient id="torch">
                  <stop offset="0%" stopColor={colors.accentHi} stopOpacity="0.65" />
                  <stop offset="50%" stopColor={colors.accent} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={colors.accent} stopOpacity="0" />
                </radialGradient>
                <pattern id="grid" width={CS} height={CS} patternUnits="userSpaceOnUse">
                  <path d={`M${CS} 0V${CS}H0`} fill="none" stroke={colors.grid} strokeOpacity="0.18" strokeWidth="0.7" />
                </pattern>
                <pattern id="fogHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="8" height="8" fill={colors.fog} />
                  <path d="M0 0V8" stroke={colors.fogLine} strokeWidth="2.8" />
                </pattern>
                <pattern id="roomHall" width="12" height="12" patternUnits="userSpaceOnUse">
                  <rect width="12" height="12" fill={colors.room} />
                  <path d="M12 0V12H0" fill="none" stroke={colors.roomLine} strokeWidth="1" />
                </pattern>
                <pattern id="roomThrone" width="14" height="14" patternUnits="userSpaceOnUse">
                  <rect width="14" height="14" fill="#661912" />
                  <path d="M0 0L14 14M14 0L0 14" stroke="#8a2a22" strokeWidth="1.2" />
                  <circle cx="7" cy="7" r="2" fill="#e0a33c" />
                </pattern>
                <pattern id="roomCrypt" width="12" height="12" patternUnits="userSpaceOnUse">
                  <rect width="12" height="12" fill="#262329" />
                  <path d="M0 6h12M6 0v12" stroke="#3d3744" strokeWidth="1" />
                </pattern>
                <pattern id="roomSanctuary" width="16" height="16" patternUnits="userSpaceOnUse">
                  <rect width="16" height="16" fill="#1b2026" />
                  <circle cx="8" cy="8" r="5" fill="none" stroke="#5f8f7a" strokeWidth="1.2" />
                </pattern>
                <pattern id="roomArmory" width="10" height="10" patternUnits="userSpaceOnUse">
                  <rect width="10" height="10" fill="#524338" />
                  <path d="M0 0L10 10M10 0L0 10" stroke="#736052" strokeWidth="1" />
                </pattern>
                <pattern id="roomTreasury" width="12" height="12" patternUnits="userSpaceOnUse">
                  <rect width="12" height="12" fill="#a8894d" />
                  <circle cx="6" cy="6" r="3" fill="#ffd470" stroke="#7a5c20" strokeWidth="0.8" />
                </pattern>
                {biome !== "classic" && (
                  <pattern id="biomeTexture" width="44" height="44" patternUnits="userSpaceOnUse">
                    {biome === "swamp" && (
                      <>
                        <ellipse cx="12" cy="14" rx="10" ry="5" fill="#496b3a" opacity="0.38" />
                        <ellipse cx="33" cy="34" rx="8" ry="4" fill="#3f6a35" opacity="0.32" />
                        <path d="M22 40v-9m0 4l-4-5m4 2l4-6M6 30v-7m0 3l-3-4" stroke="#2f4f2a" strokeWidth="1.3" fill="none" opacity="0.55" />
                      </>
                    )}
                    {biome === "ice" && (
                      <>
                        <path d="M11 4v14M4 11h14M6 6l10 10M16 6L6 16" stroke="#ffffff" strokeWidth="1.1" opacity="0.85" />
                        <path d="M33 27v12M27 33h12M29 29l8 8M37 29l-8 8" stroke="#bfe3f2" strokeWidth="1" opacity="0.8" />
                        <circle cx="30" cy="9" r="1.6" fill="#ffffff" opacity="0.9" />
                        <circle cx="8" cy="34" r="1.3" fill="#ffffff" opacity="0.8" />
                      </>
                    )}
                    {biome === "dark" && (
                      <>
                        <path d="M0 44L44 0M-11 11L11 -11M33 55L55 33" stroke="#6a6e72" strokeWidth="1" opacity="0.28" />
                        <circle cx="12" cy="12" r="1" fill="#4a4e52" opacity="0.35" />
                        <circle cx="32" cy="28" r="1.4" fill="#4a4e52" opacity="0.3" />
                      </>
                    )}
                    {biome === "fire" && (
                      <>
                        <path d="M4 40L14 26L10 18L22 8M28 44L32 30L42 22M18 34L26 30" stroke="#ff6a2a" strokeWidth="1.6" fill="none" opacity="0.6" />
                        <circle cx="34" cy="10" r="2" fill="#ffb347" opacity="0.75" />
                        <circle cx="8" cy="8" r="1.4" fill="#ff8a3d" opacity="0.7" />
                      </>
                    )}
                  </pattern>
                )}
              </defs>

              <rect x={0} y={0} width={W} height={W} fill={colors.paper} />
              {biome === "classic" && (
                <image
                  href="images/parchment.jpg"
                  x={0}
                  y={0}
                  width={W}
                  height={W}
                  preserveAspectRatio="xMidYMid slice"
                  opacity="0.34"
                  style={{ mixBlendMode: "multiply" }}
                />
              )}
              <rect x={0} y={0} width={W} height={W} fill={colors.wash} opacity={biome === "classic" ? 0.22 : 0.18} style={{ mixBlendMode: "screen" }} />
              {biome !== "classic" && <rect x={0} y={0} width={W} height={W} fill="url(#biomeTexture)" opacity="0.55" />}
              <rect x={0} y={0} width={W} height={W} fill="url(#grid)" />

              {/* Комнаты разных типов с индивидуальным настилом и бордюром */}
              {m.rooms.map((room, ri) => {
                let anyVisible = false;
                for (let y = room.y; y < room.y + room.h && !anyVisible; y++)
                  for (let x = room.x; x < room.x + room.w; x++)
                    if (visAt(x, y) > 0) { anyVisible = true; break; }
                if (!anyVisible) return null;
                const rx = room.x * CS;
                const ry = room.y * CS;
                const rw = room.w * CS;
                const rh = room.h * CS;
                /* Настил и цвет подписи — по тону комнаты: видов комнат много,
                   а узоров шесть, поэтому тон важнее конкретного названия. */
                const tone = (room.tone ?? "plain") as "plain" | "crypt" | "throne" | "arcane" | "forge" | "store";
                const TONE_PATTERN: Record<string, string> = {
                  plain: "roomHall",
                  crypt: "roomCrypt",
                  throne: "roomThrone",
                  arcane: "roomSanctuary",
                  forge: "roomArmory",
                  store: "roomTreasury",
                };
                const TONE_LABEL: Record<string, string> = {
                  plain: "#6b4f2a",
                  crypt: "#9a8672",
                  throne: "#f6d48a",
                  arcane: "#8fc4ae",
                  forge: "#d8963f",
                  store: "#c9a227",
                };
                const patternId = biome !== "classic" ? "roomHall" : TONE_PATTERN[tone] ?? "roomHall";
                const labelColor = biome !== "classic" ? colors.roomLabel : TONE_LABEL[tone] ?? "#6b4f2a";

                return (
                  <g key={`room${ri}`}>
                    <rect x={rx + 2} y={ry + 2} width={rw - 4} height={rh - 4} fill={`url(#${patternId})`} opacity="0.92" />
                    <rect
                      x={rx + 2} y={ry + 2} width={rw - 4} height={rh - 4}
                      fill="none" stroke={colors.accent} strokeOpacity="0.5" strokeWidth="1.4" strokeDasharray="5 4"
                    />
                    <text
                      x={rx + 6} y={ry + 12} fill={labelColor} fontSize="9"
                      fontFamily="Forum, Georgia, serif" letterSpacing="1.8" opacity="0.95"
                    >
                      {room.name.toUpperCase()}
                    </text>
                    {room.pillars.map(([pxc, pyc], pi) => (
                      <g key={`pil${ri}-${pi}`} transform={`translate(${pxc * CS + CS / 2} ${pyc * CS + CS / 2})`}>
                        <rect x={-9} y={-9} width={18} height={18} fill={colors.wallShadow} stroke={colors.wallShadow} strokeWidth="2" />
                        <path d="M-9 -9h18M-9 -9v18" stroke={colors.wallEdge} strokeWidth="1.6" fill="none" />
                      </g>
                    ))}
                  </g>
                );
              })}

              <path d={seenTrail.join(" ")} stroke={colors.trail} strokeOpacity="0.65" strokeWidth="2.4" fill="none" />

              {/* сундуки */}
              {m.chests.map((i) => {
                const { cx, cy } = center(i);
                const open = m.openedChests.includes(i);
                if (!visAt(i % S, Math.floor(i / S))) return null;
                if (m.doors.includes(i) && !m.openedDoors.includes(i)) return null;
                return (
                  <g key={`c${i}`} transform={`translate(${cx} ${cy})`} opacity={open ? 0.4 : 1}>
                    <rect x={-11} y={-4} width={22} height={13} fill={open ? "#6b5b45" : "#c98b2e"} stroke={colors.wallShadow} strokeWidth="2" />
                    <path d="M-11 -4a11 8 0 0 1 22 0" fill={open ? "#6b5b45" : "#e0a33c"} stroke={colors.wallShadow} strokeWidth="2" />
                    <rect x={-2} y={0} width={4} height={5} fill={colors.wallShadow} />
                  </g>
                );
              })}

              {/* двери */}
              {m.doors.map((i) => {
                const { cx, cy } = center(i);
                if (!visAt(i % S, Math.floor(i / S))) return null;
                const opened = m.openedDoors.includes(i);
                return (
                  <g key={`d${i}`} transform={`translate(${cx} ${cy})`}>
                    <path
                      d="M-9 12V-2a9 9 0 0 1 18 0v14z"
                      fill={opened ? "none" : colors.trail}
                      stroke={colors.wallShadow}
                      strokeWidth="2.2"
                      strokeDasharray={opened ? "3 3" : undefined}
                    />
                    {!opened && (
                      <>
                        <circle cx={0} cy={2} r={2.6} fill="#5f8f7a" />
                        <path d="M0 4v5" stroke="#5f8f7a" strokeWidth="2" />
                      </>
                    )}
                  </g>
                );
              })}

              {/* ключи */}
              {m.keys
                .filter((i) => !m.takenKeys.includes(i) && visAt(i % S, Math.floor(i / S)))
                .map((i) => {
                  const { cx, cy } = center(i);
                  return (
                    <g key={`k${i}`} transform={`translate(${cx} ${cy})`}>
                      <circle cx={-5} cy={0} r={4.5} fill="none" stroke={colors.trail} strokeWidth="2.6" />
                      <path d="M-1 0h11M7 0v4M10 0v3" stroke={colors.trail} strokeWidth="2.6" strokeLinecap="round" />
                    </g>
                  );
                })}

              {/* события карты: у каждого вида свой значок, виден до подхода.
                  Положительное — звезда, нейтральное — руна в ромбе, негативное — треугольник с молнией. */}
              {m.events
                .filter((i) => !m.usedEvents.includes(i) && visAt(i % S, Math.floor(i / S)) > 0)
                .map((i) => {
                  const { cx, cy } = center(i);
                  const spawn = m.eventSpawns?.find((sp) => sp.cell === i);
                  const kind = shownEventKind(run, spawn?.kind, i);
                  /* Значки событий: белая фигура с чёрной обводкой, прозрачный фон. */
                  const src =
                    kind === "positive"
                      ? "images/map/event-positive.png"
                      : kind === "negative"
                      ? "images/map/event-negative.png"
                      : "images/map/event-neutral.png";
                  return (
                    <g key={`e${i}`} transform={`translate(${cx} ${cy})`} className="breathe">
                      <image href={src} x={-12} y={-12} width={24} height={24} preserveAspectRatio="xMidYMid meet" />
                    </g>
                  );
                })}

              {/* Метки заданий: восклицательный знак. Принесение видно даже в тумане войны;
                  убийство — только в круге света, как и обычные монстры. */}
              {(m.questMarks ?? [])
                .filter(
                  (q) =>
                    markAlwaysVisible(q) ||
                    visAt(q.cell % S, Math.floor(q.cell / S)) === 1 ||
                    !!run.mapRevealed,
                )
                .map((q) => {
                  const x = q.cell % S;
                  const y = Math.floor(q.cell / S);
                  const lit = visAt(x, y) > 0;
                  const cx = x * CS + CS - 8;
                  const cy = y * CS + 8;
                  return (
                    <g key={`qm${q.cell}`} transform={`translate(${cx} ${cy})`} opacity={lit ? 1 : 0.55}>
                      <title>{q.label}</title>
                      <path d="M0 -9 L9 0 L0 9 L-9 0 Z" fill="#2a1c06" stroke="#f0c25a" strokeWidth="1.6" />
                      <text textAnchor="middle" dy="4" fontSize="12" fontWeight="bold" fill="#ffd66b">
                        !
                      </text>
                    </g>
                  );
                })}

              {/* Ловушки скрыты, пока карта или факел их не раскроют. Сработавшие не показываем. */}
              {(m.traps ?? [])
                .filter((i) => (run.revealedTraps ?? []).includes(i) && !(run.sprungTraps ?? []).includes(i))
                .map((i) => {
                  const x = i % S;
                  const y = Math.floor(i / S);
                  const lit = visAt(x, y) === 1;
                  const kind = trapKindAt(m, i);
                  return (
                    <g key={`tr${i}`} transform={`translate(${x * CS + CS / 2} ${y * CS + CS / 2})`} opacity={lit ? 1 : 0.75}>
                      {kind ? (
                        /* Значок ловушки: прозрачный фон, без круглой обрезки и кольца. */
                        <image href={`images/map/trap-${kind}.png`} x={-12} y={-12} width={24} height={24} preserveAspectRatio="xMidYMid meet" />
                      ) : (
                        <>
                          <circle r={10} fill="none" stroke="#8a2a22" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
                          <path d="M-8 8L-4 -5L0 6L4 -8L8 6L9 8" fill="none" stroke="#8a2a22" strokeWidth="2" strokeLinejoin="round" />
                        </>
                      )}
                    </g>
                  );
                })}

              {/* Босс перед лестницей */}
              {visAt(m.boss.x, m.boss.y) > 0 && (
                <g transform={`translate(${m.boss.x * CS + CS / 2} ${m.boss.y * CS + CS / 2})`} opacity={m.bossDefeated ? 0.35 : 1}>
                  <circle r={11} fill={m.bossDefeated ? "#5a4a3a" : "#8f1d14"} stroke={colors.wallShadow} strokeWidth="2" />
                  <path d="M-6 -3L-3 -8L0 -4L3 -8L6 -3L5 5L-5 5Z" fill="#f6d48a" stroke={colors.wallShadow} strokeWidth="1.4" />
                  {!m.bossDefeated && (
                    <>
                      <circle cx={-2.5} cy={1} r={1.3} fill="#8f1d14" />
                      <circle cx={2.5} cy={1} r={1.3} fill="#8f1d14" />
                    </>
                  )}
                </g>
              )}

              {/* Лестница */}
              {visAt(m.stairs.x, m.stairs.y) > 0 && (
                <g transform={`translate(${m.stairs.x * CS + 7} ${m.stairs.y * CS + 8})`}>
                  <path d="M0 0h18M3 5h15M6 10h12M9 15h9" stroke={colors.wallShadow} strokeWidth="2.6" strokeLinecap="round" />
                  <path d="M25 3l5 5-5 5" fill="none" stroke="#a52a2a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </g>
              )}

              {/* тьма */}
              {dark.map((c) => (
                <rect key={`z${c.x}-${c.y}`} x={c.x * CS} y={c.y * CS} width={CS} height={CS} fill="url(#fogHatch)" opacity={c.o} />
              ))}

              {/* Монстры этажа: видны в круге света; на раскрытой карте — приглушённо */}
              {m.monsters
                .filter((i) => !(run.clearedMonsters ?? []).includes(i))
                .map((i) => {
                  const x = i % S;
                  const y = Math.floor(i / S);
                  const lit = visAt(x, y) === 1;
                  const marked = !!run.mapRevealed && visAt(x, y) === 0;
                  if (!lit && !marked) return null;
                  const art = monsterKindAt(m, i);
                  const threat = monsterThreatAt(m, i);
                  /* Картина по расе и угрозе; у старых карт без угрозы — прежний портрет вида. */
                  const src = art ? (threat ? monsterRaceArtSrc(art, threat) : null) ?? foeArtSrc(art) : null;
                  return (
                    <g key={`mo${i}`} transform={`translate(${x * CS + CS / 2} ${y * CS + CS / 2})`} opacity={lit ? 1 : 0.5}>
                      <circle r={11} fill={colors.fog} opacity="0.4" />
                      {src ? (
                        /* Значок с прозрачным фоном и своей обводкой: без круглой обрезки и кольца. */
                        <image href={src} x={-12} y={-12} width={24} height={24} preserveAspectRatio="xMidYMid meet" />
                      ) : (
                        <>
                          <path d="M-8 2l-3-7 7 3h8l7-3-3 7z" fill="#1b1310" stroke={colors.wallShadow} strokeWidth="1.4" />
                          <circle cx={-3} cy={-1} r={1.7} fill="#e04a2a" />
                          <circle cx={3} cy={-1} r={1.7} fill="#e04a2a" />
                          <path d="M-4 6h8" stroke="#f6d48a" strokeWidth="1.1" strokeLinecap="round" />
                        </>
                      )}
                    </g>
                  );
                })}

              {/* Стены лабиринта: поверх тумана, трёхслойная тёплая кладка с золотой факельной кромкой */}
              <path d={wallPath} stroke={colors.wallShadow} strokeWidth="7" strokeLinecap="square" fill="none" opacity="0.95" />
              <path d={wallPath} stroke={colors.wall} strokeWidth="4.5" strokeLinecap="square" fill="none" />
              <path d={wallPath} stroke={colors.wallEdge} strokeWidth="1.8" strokeLinecap="square" fill="none" />
              <path d={wallPath} stroke={colors.wallLight} strokeWidth="0.8" strokeLinecap="square" fill="none" opacity="0.9" />

              {/* Потрёпанная карта: метки поверх тумана, даже вне видимости */}
              {run.mapRevealed && (
                <g opacity="0.9">
                  {m.chests.filter((i) => !m.openedChests.includes(i) && !visAt(i % S, Math.floor(i / S))).map((i) => {
                    const { cx, cy } = center(i);
                    return (
                      <g key={`rc${i}`} transform={`translate(${cx} ${cy})`}>
                        <circle r="13" fill="none" stroke="#e0a33c" strokeWidth="1.6" strokeDasharray="4 3" />
                        <rect x="-8" y="-3" width="16" height="10" fill="#c98b2e" stroke={colors.wallShadow} strokeWidth="1.5" />
                      </g>
                    );
                  })}
                  {!m.bossDefeated && !visAt(m.boss.x, m.boss.y) && (
                    <g transform={`translate(${m.boss.x * CS + CS / 2} ${m.boss.y * CS + CS / 2})`}>
                      <circle r="13" fill="none" stroke="#a52a2a" strokeWidth="1.8" strokeDasharray="4 3" />
                      <path d="M-6 -8h12v8a6 6 0 0 1-12 0z" fill="#a52a2a" />
                    </g>
                  )}
                  {m.events.filter((i) => !m.usedEvents.includes(i) && !visAt(i % S, Math.floor(i / S))).map((i) => {
                    const { cx, cy } = center(i);
                    const kind = m.eventSpawns?.find((sp) => sp.cell === i)?.kind ?? "neutral";
                    const tint = kind === "positive" ? "#7fd0a8" : kind === "negative" ? "#e0695a" : "#5aa9e6";
                    return (
                      <g key={`re${i}`} transform={`translate(${cx} ${cy})`}>
                        <circle r="12" fill="none" stroke={tint} strokeWidth="1.6" strokeDasharray="4 3" />
                        <text textAnchor="middle" dy="5" fontSize="15" fill={tint}>
                          {kind === "positive" ? "+" : kind === "negative" ? "!" : "?"}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}

              {/* маршрут, выбранный мышью */}
              {routeD && (
                <g>
                  <path d={routeD} fill="none" stroke={colors.accent} strokeOpacity="0.55" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
                  <path
                    d={routeD}
                    fill="none"
                    stroke={colors.accent}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="7 8"
                    className="route-mark"
                  />
                  <g transform={`translate(${path[path.length - 1].x * CS + CS / 2} ${path[path.length - 1].y * CS + CS / 2})`}>
                    <circle r={7} fill="none" stroke="#a52a2a" strokeWidth="2.5" />
                  </g>
                </g>
              )}

              {/* клик-зоны */}
              {Array.from({ length: S * S }).map((_, i) => {
                const x = i % S;
                const y = Math.floor(i / S);
                const near = isNextTo(x, y);
                const onRoute = path.some((p) => p.x === x && p.y === y);
                return (
                  <rect
                    key={`h${i}`}
                    x={x * CS}
                    y={y * CS}
                    width={CS}
                    height={CS}
                    fill="transparent"
                    className={`cursor-pointer hover:fill-flame/25 ${near ? "" : ""}`}
                    style={onRoute ? { fill: "rgba(224,163,60,0.14)" } : undefined}
                    onClick={() => onCellClick(x, y)}
                  />
                );
              })}

              {/* персонаж */}
              <g style={{ transform: `translate(${px}px, ${py}px)`, transition: "transform 280ms cubic-bezier(.2,.8,.2,1)" }} className="flicker">
                <circle r={CS * 1.4} fill="url(#torch)" />
                <image href="images/map/hero.png" x={-12} y={-12} width={24} height={24} preserveAspectRatio="xMidYMid meet" />
              </g>
            </svg>
            <div className="vignette pointer-events-none absolute inset-2" />
          </div>

          {path.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border border-flamedim/70 bg-black/45 px-3 py-2 font-mono text-[0.88rem]">
              <span className="flex items-center gap-2 text-flamehi">
                <Footprints size={14} aria-hidden />
                {pathPaused ? "маршрут приостановлен" : "маршрут"}: {path.length} {path.length === 1 ? "шаг" : path.length < 5 ? "шага" : "шагов"}
                <span className="text-mute">{pathPaused ? "— можно продолжить или отменить" : "— шаги пойдут по очереди"}</span>
              </span>
              <span className="flex items-center gap-3">
                {pathPaused && (
                  <button onClick={onResumePath} className="text-verd transition-colors hover:text-flamehi">
                    продолжить
                  </button>
                )}
                <button onClick={onCancelPath} className="flex items-center gap-1 text-mute transition-colors hover:text-rubric">
                  <X size={13} aria-hidden /> отменить
                </button>
              </span>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 font-mono text-[0.82rem] text-mute">
            <span className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 bg-[#c98b2e]" />сундук</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5" style={{ backgroundColor: colors.trail }} />дверь</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full border-2" style={{ borderColor: colors.trail }} />ключ</span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rotate-45 border" style={{ borderColor: colors.accent }} />
                событие
              </span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#e04a2a]" />монстр</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 bg-[#8a2a22]" />ловушка</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#8f1d14]" />босс</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 bg-[#a52a2a]" />лестница</span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 border border-dashed" style={{ borderColor: colors.roomLine, backgroundColor: colors.room }} />
                комната
              </span>
            </span>
            <span>наведи на клетку — пойдём сами</span>
          </div>
        </div>

        {/* СНАРЯЖЕНИЕ + УПРАВЛЕНИЕ + ЖУРНАЛ */}
        <div className="flex w-full max-w-[600px] flex-col gap-4">
          {onSetPouch && <PouchSlots player={player} onSet={onSetPouch} />}
          <div className="flex items-start gap-5">
            <div className="grid shrink-0 grid-cols-3 gap-1.5">
              {(
                [
                  ["", 0, 0], ["▲", 0, -1], ["", 0, 0],
                  ["◀", -1, 0], ["◈", 0, 0], ["▶", 1, 0],
                  ["", 0, 0], ["▼", 0, 1], ["", 0, 0],
                ] as [string, number, number][]
              ).map(([label, dx, dy], i) =>
                label === "" ? (
                  <span key={i} className="h-11 w-11" />
                ) : label === "◈" ? (
                  <span key={i} className="flex h-11 w-11 items-center justify-center border border-line bg-black/40 font-mono text-[0.81rem] text-flamedim" title="Ты здесь">·</span>
                ) : (
                  <button
                    key={i}
                    onClick={() => onMove(dx, dy)}
                    className="h-11 w-11 border border-line bg-slab2 font-mono text-parch transition-colors hover:border-flame hover:bg-flame/15 hover:text-flamehi active:translate-y-px"
                    aria-label={`Шаг ${label}`}
                  >
                    {label}
                  </button>
                ),
              )}
            </div>
            <div className="flex-1">
              <div className="sc mb-1.5">Журнал этажа</div>
              <div className="max-h-40 space-y-1 overflow-y-auto border border-line bg-black/40 px-3 py-2 text-[0.96rem] leading-snug">
                {run.log.length === 0 && <span className="italic text-mute">Тишина.</span>}
                {run.log.slice(-40).reverse().map((l, i) => (
                  <div
                    key={i}
                    className={
                      l.includes("урон") || l.includes("ловуш") || l.includes("Ловуш") || l.includes("СТРАЖ") || l.includes("Событие")
                        ? "text-rubric"
                        : l.includes("Сундук") || l.includes("ключ") || l.includes("Победа") || l.includes("удача")
                          ? "text-flame"
                          : "text-parch/80"
                    }
                  >
                    {l}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="border border-line bg-slab/70 px-4 py-3">
            <div className="sc mb-2">Перевязка в коридоре</div>
            {foodEntry && (() => {
              const [fid, have] = foodEntry;
              const def = ITEMS[fid];
              const d = derived(player);
              const cur = player.stamina ?? d.staminaMax;
              const missing = Math.max(0, d.staminaMax - cur);
              const per = def.use?.power ?? FOOD_STAMINA;
              const useful = Math.ceil(missing / per);
              /* Съесть можно не больше, чем нужно до полной выносливости, и не больше запаса. */
              const maxEat = Math.min(have, useful);
              const count = Math.min(Math.max(1, foodCount), Math.max(1, maxEat));
              const gain = Math.min(missing, count * per);
              return (
                <div className="mb-2 flex flex-wrap items-center gap-3 border border-verd/60 bg-slab2 px-3 py-2">
                  <ItemArt id={fid} name={def.name} size={36} framed={false} />
                  <span className="mr-auto">
                    <span className="block font-display text-[0.94rem] uppercase tracking-[0.1em] text-verd">
                      {def.name} <span className="font-mono text-[0.84rem]">×{have}</span>
                    </span>
                    <span className="block font-mono text-[0.82rem] text-mute">
                      {maxEat === 0
                        ? "выносливость уже полная"
                        : `+${per} выносливости за ед. · сейчас ${cur}/${d.staminaMax}`}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <Btn disabled={maxEat === 0 || count <= 1} onClick={() => setFoodCount(count - 1)}>−</Btn>
                    <span className="w-8 text-center font-mono text-parch">{count}</span>
                    <Btn disabled={maxEat === 0 || count >= maxEat} onClick={() => setFoodCount(count + 1)}>+</Btn>
                  </div>
                  <Btn
                    tone="verd"
                    disabled={maxEat === 0}
                    title={maxEat === 0 ? "Выносливость уже полная" : `Съесть ${count}: +${gain} выносливости`}
                    onClick={() => {
                      onUseItem(fid, count);
                      setFoodCount(1);
                    }}
                  >
                    Съесть {count} · +{gain}
                  </Btn>
                </div>
              );
            })()}
            <div className="flex flex-wrap gap-2">
              {fieldConsumables.map(([id, n]) => {
                const def = ITEMS[id];
                const req = consumableIntReq(def, intDiscount);
                const intOk = intStat >= req;
                return (
                  <button
                    key={id}
                    disabled={!intOk}
                    onClick={() => onUseItem(id)}
                    title={def.desc}
                    className="flex items-center gap-2 border border-verd/60 bg-slab2 px-3 py-2 text-left transition-colors enabled:hover:border-verd enabled:hover:bg-verd/15 disabled:opacity-45"
                  >
                    <ItemArt id={id} name={def.name} size={36} framed={false} />
                    <span>
                      <span className="block font-display text-[0.94rem] uppercase tracking-[0.1em] text-verd">
                        {def.name} <span className="font-mono text-[0.84rem]">×{n}</span>
                      </span>
                      <span className="block font-mono text-[0.82rem] text-mute">
                        {!intOk
                          ? `нужен ИНТ ${req}`
                          : def.use?.type === "heal"
                            ? `+${biomeHealingAmount(biome, consumablePower(def, player.stats), def.kind === "potion")} здоровья`
                            : def.use?.type === "antidote"
                              ? (def.use?.cleanseAll ? "снять все негативные эффекты" : `снять негативный эффект${def.use?.power ? ` (+${def.use.power} ОЗ)` : ""}`)
                              : def.use?.type === "cleanse"
                              ? `снять раны, проклятие и яд (+${biomeHealingAmount(biome, def.use?.power ?? 8, def.kind === "potion")} ОЗ)`
                              : def.use?.type === "special_map"
                                ? "отметить сундуки, босса и события"
                                : def.use?.type === "special_water"
                                  ? "снять горение на карте"
                                  : `+1 видимость на ${def.use?.rounds ?? 5} ходов`}
                      </span>
                    </span>
                  </button>
                );
              })}
              {fieldConsumables.length === 0 && (
                <span className="text-sm italic text-mute">Целебных зелий, свитков исцеления и полевых спец. предметов не осталось.</span>
              )}
            </div>
          </div>

        </div>
      </div>

      {questsOpen && <QuestsModal player={player} onClose={() => setQuestsOpen(false)} />}
      {bagOpen && (
        <BagModal
          player={player}
          onSetPouch={onSetPouch}
          onInspect={(uid) => {
            setBagOpen(false);
            inspectGear(uid);
          }}
          onClose={() => setBagOpen(false)}
        />
      )}

      {detailItem && (
        <GearNote
          item={detailItem}
          player={player}
          onClose={() => setDetailUid(null)}
          actions={equipActions(detailItem)}
        />
      )}
    </div>
  );
}
