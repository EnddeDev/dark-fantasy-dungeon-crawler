import type { GauntletView } from "../net/protocol";
import { clock, stageLabel } from "../net/gauntlet";
import { useEffect, useState } from "react";

/**
 * Плашка режима «Пять минут» поверх игры: этап, таймер и действия без похода в сообщество.
 * Пока режим идёт, героя нельзя вывести в основную игру: выход — только после конца режима.
 */
export function GauntletBanner({
  view,
  at,
  onReady,
  onForfeit,
  onCommunity,
  onLeave,
}: {
  view: GauntletView | null;
  /** Когда получен вид: таймер идёт от этого момента. */
  at: number;
  onReady: () => void;
  /** Сдача всего режима (подтверждение — на стороне вызывающего). */
  onForfeit: () => void;
  onCommunity: () => void;
  onLeave: () => void;
}) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!view) {
    return (
      <div className="fixed bottom-3 left-1/2 z-40 -translate-x-1/2 border border-flamedim bg-soot/95 px-4 py-2 font-mono text-[0.86rem] text-mute">
        Режим «Пять минут»: загрузка…
      </div>
    );
  }

  const left = view.timeLeft === null ? null : view.timeLeft - (Date.now() - at);
  const finished = view.status !== "active";
  const locked = view.stage === "reserve" && view.ready;

  let text: string;
  if (finished) {
    text = view.winner ? `Режим окончен · победил ${view.winner === view.yourSide ? "вы" : view.opponent.name}` : "Режим окончен";
  } else if (view.stage === "duel") {
    text = `Идёт дуэль с ${view.opponent.name}. Арена — в сообществе, вкладка «Режим»`;
  } else if (view.stage === "reserve") {
    text = `Запасная минута ${left !== null ? clock(left) : ""}${locked ? " · герой закрыт, ждём соперника" : ""}`;
  } else {
    text = `Прокачка ${left !== null ? clock(left) : ""} · с ${view.opponent.name}`;
  }

  return (
    <div className="fixed bottom-3 left-1/2 z-40 flex max-w-[95vw] -translate-x-1/2 flex-wrap items-center gap-2 border border-flame bg-soot/95 px-4 py-2 font-mono text-[0.86rem] text-parch shadow-lg">
      <span className="sc text-flamehi">{stageLabel(view)}</span>
      <span>{text}</span>
      {view.stage === "reserve" && !view.ready && (
        <button onClick={onReady} className="border border-verd/60 bg-verd/10 px-2.5 py-1 text-verd hover:bg-verd/20">
          готов
        </button>
      )}
      <button onClick={onCommunity} className="border border-line px-2.5 py-1 text-mute hover:border-flamedim hover:text-parch">
        сообщество
      </button>
      {!finished && (
        <button onClick={onForfeit} className="border border-rubric/60 px-2.5 py-1 text-rubric hover:bg-rubric/15">
          сдаться
        </button>
      )}
      {finished && (
        <button onClick={onLeave} className="border border-flame bg-flame/15 px-2.5 py-1 text-flamehi hover:bg-flame/25">
          вернуться в основную игру
        </button>
      )}
    </div>
  );
}
