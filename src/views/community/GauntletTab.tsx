import { useEffect, useRef, useState, type ReactNode } from "react";
import type { OnlineSession } from "../../net/online";
import { duelDetailOf, clock, revealRows, stageLabel } from "../../net/gauntlet";
import type { GauntletView } from "../../net/protocol";
import { DuelRoom, type DuelSource } from "./DuelsTab";
import { EmptyNote, ErrorBar, Panel, useSync } from "./shared";

/** Вид режима с временем получения: таймеры этапов идут от сервера, отсчёт ведём локально. */
interface Entry {
  view: GauntletView;
  at: number;
}

const STATUS_LABEL: Record<GauntletView["status"], string> = {
  pending: "ждёт ответа",
  active: "идёт",
  finished: "окончен",
  declined: "отклонён",
  cancelled: "отозван",
};

/** Ход режима: вызовы, текущий режим с таймером и кнопками, арена дуэли и прошлые режимы. */
export function GauntletTab({
  online,
  playingId,
  onPlay,
}: {
  online: OnlineSession;
  /** Режим, героя которого сейчас ведём в игре. */
  playingId: string | null;
  onPlay: (view: GauntletView) => void;
}) {
  const [items, setItems] = useState<Entry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [arenaId, setArenaId] = useState<string | null>(null);
  /* Дуэли, на арену которых уже выводили игрока: повторно открываем только новую дуэль, не ту, что свернули. */
  const shownDuels = useRef(new Set<string>());

  const load = async () => {
    try {
      const res = await online.api.gauntlets();
      const at = Date.now();
      setItems(res.gauntlets.map((view) => ({ view, at })));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить режим");
    }
  };
  useSync(load, { live: online.live, scopes: ["gauntlet"], ms: 2000, enabled: !!online.profile });

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      await load();
      if (ok) setError(ok);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  };

  /* Новая дуэль режима открывает арену сама: игрок не должен искать её в списке. */
  useEffect(() => {
    for (const { view } of items) {
      if (view.stage !== "duel" || !view.duel) continue;
      const key = `${view.id}:${view.duelIndex}`;
      if (shownDuels.current.has(key)) continue;
      shownDuels.current.add(key);
      setArenaId(view.id);
    }
  }, [items]);

  const incoming = items.filter((e) => e.view.status === "pending" && e.view.yourSide === "b");
  const outgoing = items.filter((e) => e.view.status === "pending" && e.view.yourSide === "a");
  const active = items.filter((e) => e.view.status === "active");
  const past = items.filter((e) => !["pending", "active"].includes(e.view.status));

  return (
    <div className="space-y-4">
      <ErrorBar error={error} onClose={() => setError(null)} />

      <Panel title="Режим «Пять минут»" hint="Вызов — из вкладки «Игроки». Оба начинают с нуля и дерутся три раза.">
        <p className="font-mono text-[0.86rem] leading-relaxed text-mute">
          Прокачка 7 минут → запасная минута (нажмите «Готов», чтобы закрыть героя) → дуэль. Призы: 500 за первую
          дуэль, 1000 за вторую, решающая — победитель выигрывает режим. Золото только в режиме.
          Пока режим идёт, рынок и обмены недоступны.
        </p>
      </Panel>

      <Panel title="Вам бросили вызов" hint={`${incoming.length} ждут ответа`}>
        {incoming.length === 0 ? (
          <EmptyNote>Вызовов в режим нет.</EmptyNote>
        ) : (
          incoming.map(({ view }) => (
            <Row key={view.id} title={`Вызывает: ${view.opponent.name}`}>
              <button
                onClick={() => run(() => online.api.gauntletReply(view.id, "accept"), "Режим начат")}
                disabled={busy}
                className="border border-verd/60 bg-verd/10 px-3 py-1 font-mono text-[0.82rem] text-verd hover:bg-verd/20 disabled:opacity-40"
              >
                принять
              </button>
              <button
                onClick={() => run(() => online.api.gauntletReply(view.id, "decline"))}
                disabled={busy}
                className="border border-line px-3 py-1 font-mono text-[0.82rem] text-mute hover:border-rubric hover:text-rubric disabled:opacity-40"
              >
                отклонить
              </button>
            </Row>
          ))
        )}
      </Panel>

      {outgoing.length > 0 && (
        <Panel title="Ваши вызовы" hint="Ждут ответа соперника">
          {outgoing.map(({ view }) => (
            <Row key={view.id} title={`Вызов: ${view.opponent.name}`}>
              <button
                onClick={() => run(() => online.api.gauntletReply(view.id, "cancel"))}
                disabled={busy}
                className="border border-line px-3 py-1 font-mono text-[0.82rem] text-mute hover:border-rubric hover:text-rubric disabled:opacity-40"
              >
                отозвать
              </button>
            </Row>
          ))}
        </Panel>
      )}

      <Panel title="Идёт режим" hint={active.length > 0 ? `${active.length} в игре` : undefined}>
        {active.length === 0 ? (
          <EmptyNote>Сейчас нет активного режима.</EmptyNote>
        ) : (
          active.map((entry) => (
            <ActiveCard
              key={entry.view.id}
              entry={entry}
              online={online}
              playing={playingId === entry.view.id}
              onPlay={onPlay}
              arenaOpen={arenaId === entry.view.id}
              onArena={(open) => setArenaId(open ? entry.view.id : null)}
              onChanged={load}
              onError={setError}
            />
          ))
        )}
      </Panel>

      {past.length > 0 && (
        <Panel title="Прошлые режимы" hint={`${past.length}`}>
          {past.map(({ view }) => (
            <Row key={view.id} title={`Против ${view.opponent.name}`}>
              <span className="font-mono text-[0.82rem] text-mute">
                {STATUS_LABEL[view.status]}
                {view.status === "finished" && view.winner
                  ? ` · победил ${view.winner === view.yourSide ? "вы" : view.opponent.name}`
                  : ""}
              </span>
            </Row>
          ))}
        </Panel>
      )}
    </div>
  );
}

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 py-2 last:border-0">
      <span className="font-display text-[1rem] uppercase tracking-[0.04em] text-parch">{title}</span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function ActiveCard({
  entry,
  online,
  playing,
  onPlay,
  arenaOpen,
  onArena,
  onChanged,
  onError,
}: {
  entry: Entry;
  online: OnlineSession;
  playing: boolean;
  onPlay: (view: GauntletView) => void;
  arenaOpen: boolean;
  onArena: (open: boolean) => void;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const { view, at } = entry;
  /* Таймер: остаток от сервера минус прошедшее с его получения. */
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  const left = view.timeLeft === null ? null : view.timeLeft - (Date.now() - at);
  const mine = view.yourSide;
  const other = mine === "a" ? "b" : "a";

  const ready = async () => {
    try {
      await online.api.gauntletReady(view.id);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Не удалось подтвердить");
    }
  };

  const forfeit = async () => {
    if (!window.confirm("Сдаться в режиме? Режим сразу засчитается сопернику как поражение.")) return;
    try {
      await online.api.gauntletForfeit(view.id);
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Не удалось сдаться");
    }
  };

  const source: DuelSource = {
    scope: "gauntlet",
    load: async () => {
      const v = await online.api.gauntlet(view.id);
      const detail = duelDetailOf(v);
      if (!detail) throw new Error("Дуэли сейчас нет");
      return detail;
    },
    act: async (action) => {
      const v = await online.api.gauntletAction(view.id, action);
      const detail = duelDetailOf(v);
      if (!detail) throw new Error("Дуэли сейчас нет");
      return detail;
    },
  };

  return (
    <div className="mb-3 border border-line bg-black/30 p-3 last:mb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-[1.05rem] uppercase tracking-[0.04em] text-parch">
          Против {view.opponent.name}
        </span>
        <span className="font-mono text-[0.84rem] text-mute">
          {stageLabel(view)} · дуэль {Math.min(view.duelIndex + 1, view.duelsTotal)} из {view.duelsTotal}
          {left !== null && <span className="ml-2 tab text-flamehi">{clock(left)}</span>}
        </span>
      </div>

      <p className="mt-1 font-mono text-[0.84rem] text-mute">
        Победы: вы <span className="text-flamehi">{view.wins[mine]}</span> : {view.wins[other]} · призы: вы{" "}
        <span className="text-flame">{view.prizes[mine]}</span> зол.
      </p>

      <StageHint view={view} />

      <div className="mt-2 flex flex-wrap gap-2">
        {(view.stage === "prep" || view.stage === "reserve") && view.you && (
          <button
            onClick={() => onPlay(view)}
            className="border border-flame bg-flame/15 px-3 py-1.5 font-mono text-[0.84rem] text-flamehi hover:bg-flame/25"
          >
            {playing ? "в режиме" : "играть в режиме"}
          </button>
        )}
        {view.stage === "reserve" && !view.ready && (
          <button
            onClick={() => void ready()}
            className="border border-verd/60 bg-verd/10 px-3 py-1.5 font-mono text-[0.84rem] text-verd hover:bg-verd/20"
          >
            готов
          </button>
        )}
        <button
          onClick={() => void forfeit()}
          className="border border-rubric/60 px-3 py-1.5 font-mono text-[0.84rem] text-rubric hover:bg-rubric/15"
        >
          сдаться в режиме
        </button>
        {view.stage === "duel" && (
          <button
            onClick={() => onArena(!arenaOpen)}
            className="border border-rubric/70 bg-rubric/10 px-3 py-1.5 font-mono text-[0.84rem] text-rubric hover:bg-rubric/20"
          >
            {arenaOpen ? "свернуть арену" : "на арену"}
          </button>
        )}
      </div>

      {arenaOpen && view.stage === "duel" && (
        <div className="mt-3">
          <DuelRoom
            online={online}
            duelId={view.id}
            source={source}
            onExit={() => onArena(false)}
            onFinished={() => void onChanged()}
          />
        </div>
      )}

      {view.opponent.reveal ? (
        <div className="mt-3 border-t border-line/60 pt-2">
          <span className="sc text-flamedim">Соперник после дуэли</span>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-[0.84rem]">
            {revealRows(view.opponent.reveal).map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-mute">{row.label}</dt>
                <dd className="text-parch">{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p className="mt-3 border-t border-line/60 pt-2 font-mono text-[0.82rem] text-mute">
          Снаряжение, таланты и характеристики соперника станут видны после первой дуэли.
        </p>
      )}
    </div>
  );
}

function StageHint({ view }: { view: GauntletView }) {
  if (view.stage === "prep") {
    return <p className="mt-2 font-mono text-[0.84rem] text-parch/85">Прокачивайтесь: снаряжение, навыки, лавка, подземелье.</p>;
  }
  if (view.stage === "reserve") {
    if (view.ready) {
      return (
        <p className="mt-2 font-mono text-[0.84rem] text-verd">
          Вы готовы, герой закрыт. {view.opponent.ready ? "Соперник тоже готов — дуэль начинается." : "Ждём соперника."}
        </p>
      );
    }
    return (
      <p className="mt-2 font-mono text-[0.84rem] text-flamehi">
        Запасная минута: закупитесь и нажмите «готов». Не успеете — дуэль начнётся сама.
        {view.opponent.ready ? " Соперник готов." : ""}
      </p>
    );
  }
  if (view.stage === "duel") {
    return <p className="mt-2 font-mono text-[0.84rem] text-rubric">Идёт дуэль. На каждый ход даётся 20 секунд.</p>;
  }
  return null;
}
