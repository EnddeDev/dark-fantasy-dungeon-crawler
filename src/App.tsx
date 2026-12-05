import { useEffect, useRef, useState } from "react";
import { checkpointOf } from "./game/runCheckpoint";
import { useOnline } from "./net/online";
import { applyHeroToModel, useSaveSync, wireRun } from "./net/useSaveSync";
import type { GauntletView } from "./net/protocol";
import { AuthView } from "./views/AuthView";
import { CommunityView, type CommunityTab } from "./views/CommunityView";
import { GauntletBanner } from "./components/GauntletBanner";
import { NotifyToast } from "./components/NotifyToast";
import { AudioSettings } from "./components/AudioSettings";
import { mazeBiome } from "./game/biomes";
import { GameView } from "./views/GameView";
import { TitleView } from "./views/TitleView";
import { useAmbient } from "./views/hooks/useAmbient";
import { useGame } from "./views/hooks/useGame";

/**
 * Composition root.
 * MVC: Model хранит состояние, Controller принимает команды, View только отображает.
 * Онлайн-слой (аккаунт, рынок, обмены, дуэли, чаты) подключается поверх игры и
 * не мешает соло-режиму, если сервер недоступен.
 * Режим «Пять минут»: герой режима подменяет героя в модели, сохраняется отдельно, а основной аккаунт не трогается.
 */
export default function App() {
  const { controller, state } = useGame();
  const online = useOnline();
  const [community, setCommunity] = useState(false);
  const [communityTab, setCommunityTab] = useState<CommunityTab>("players");
  /* Меняется при каждом открытии сообщества из кода: CommunityView пересоздаётся и берёт нужную вкладку. */
  const [communityKey, setCommunityKey] = useState(0);
  /** Режим, героя которого ведём в игре. */
  const [modeId, setModeId] = useState<string | null>(null);
  const [modeView, setModeView] = useState<GauntletView | null>(null);
  const [modeAt, setModeAt] = useState(0);
  const modeIdRef = useRef<string | null>(null);
  modeIdRef.current = modeId;
  /** Стадию сменили, а героя ещё не вернули с сервера (шёл бой): вернём, как только бой закончится. */
  const pendingRestore = useRef(false);
  useSaveSync(controller, online, modeId ? { id: modeId, canEdit: modeView?.canEdit ?? false } : null);
  useAmbient(state.screen, state.run ? mazeBiome(state.run.maze) : null);

  /** Вход в режим: основной герой сначала сохраняется, потом в модель попадает герой режима. */
  async function enterMode(view: GauntletView) {
    if (!view.you) return;
    if (controller.model.getSnapshot().battle) {
      window.alert("Сначала закончите бой: героя режима нельзя подменить посреди схватки.");
      return;
    }
    if (!modeIdRef.current && online.status === "online") {
      const cp = checkpointOf(controller.model.getSnapshot());
      if (cp) {
        const snap = controller.model.getSnapshot();
        try {
          await online.api.save(cp.player, snap.unlockedFloor, snap.best, wireRun(cp.run));
        } catch {
          /* Сеть пропала: основной герой сохранится при следующем изменении. */
        }
      }
    }
    applyHeroToModel(controller, view.you.hero, view.you.run);
    setModeAt(Date.now());
    setModeView(view);
    setModeId(view.id);
    setCommunity(false);
  }

  /** Выход из режима: основной герой возвращается из профиля. */
  async function leaveMode() {
    setModeId(null);
    setModeView(null);
    pendingRestore.current = false;
    await online.reload();
  }

  /** Опрос режима: таймеры, готовность и смена этапа. На смену этапа герой возвращается с сервера. */
  useEffect(() => {
    if (!modeId || online.status !== "online") return;
    let stopped = false;
    let lastStage: string | null = null;
    /* Перерисовываем игру только при изменении вида: таймер в плашке сам тикает раз в секунду. */
    let lastJson = "";
    const poll = async () => {
      try {
        const v = await online.api.gauntlet(modeId);
        if (stopped) return;
        /* Время сервера и остаток таймера меняются каждую секунду: для сравнения их не берём. */
        const { serverNow: _now, timeLeft: _left, ...stable } = v;
        const json = JSON.stringify(stable);
        if (json !== lastJson) {
          lastJson = json;
          setModeView(v);
          setModeAt(Date.now());
        }
        if (lastStage !== null && lastStage !== v.stage) {
          pendingRestore.current = true;
          /* Дуэль началась (обоим «Готов» или по таймеру): переводим игрока на арену. */
          if (v.stage === "duel") {
            setCommunityTab("gauntlet");
            setCommunityKey((k) => k + 1);
            setCommunity(true);
          }
        }
        lastStage = v.stage;
        if (pendingRestore.current && v.you && !controller.model.getSnapshot().battle) {
          applyHeroToModel(controller, v.you.hero, v.you.run);
          pendingRestore.current = false;
        }
      } catch {
        /* Сеть пропала: следующий опрос повторит. */
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 1000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [modeId, online.status, online.api, controller]);

  return (
    <>
      {state.screen === "title" ? (
        <TitleView onEnter={(entry) => controller.enterLobby(entry)} />
      ) : (
        <GameView
          game={controller}
          state={state}
          onOpenCommunity={online.status === "online" ? () => { setCommunityTab("players"); setCommunity(true); } : undefined}
          onOpenAuth={online.status === "online" ? undefined : online.openAuth}
          communityUnread={online.unread}
        />
      )}
      {community && online.status === "online" && (
        <CommunityView
          key={communityKey}
          player={state.player}
          onClose={() => setCommunity(false)}
          onPlayerChanged={async () => {
            await online.reload();
          }}
          playingId={modeId}
          onPlayMode={(view) => void enterMode(view)}
          initialTab={communityTab}
        />
      )}
      {modeId && online.status === "online" && (
        <GauntletBanner
          view={modeView}
          at={modeAt}
          onReady={() => {
            if (!modeId) return;
            void online.api.gauntletReady(modeId).catch(() => undefined);
          }}
          onForfeit={() => {
            if (!modeId) return;
            if (!window.confirm("Сдаться в режиме? Режим сразу засчитается сопернику как поражение.")) return;
            void online.api
              .gauntletForfeit(modeId)
              .then((v) => setModeView(v))
              .catch((err: unknown) => window.alert(err instanceof Error ? err.message : "Не удалось сдаться"));
          }}
          onCommunity={() => {
            setCommunityTab("gauntlet");
            setCommunity(true);
          }}
          onLeave={() => void leaveMode()}
        />
      )}
      {/* В лобби и на карте звук в верхней панели; на остальных экранах — плавающая кнопка. */}
      {state.screen !== "lobby" && state.screen !== "dungeon" && <AudioSettings />}
      {/* Форма входа, а при недоступном сервере — объяснение, почему онлайн не работает. */}
      {online.authOpen && <AuthView />}
      {/* Подсказка о новом уведомлении: видна в игре, пока её не закроют или не пройдёт время. */}
      {online.status === "online" && online.toast && <NotifyToast toast={online.toast} onOpen={() => { online.dismissToast(); setCommunity(true); }} onClose={online.dismissToast} />}
    </>
  );
}
