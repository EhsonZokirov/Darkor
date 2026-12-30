import { useCallback, useEffect, useRef, useState } from "react";
import "../game/game.css";
import { useAuth } from "../context/auth";
import { CHARACTERS, getCharacter, lookFor } from "../game/characters";
import { createSession } from "../game/session";
import { createSound } from "../game/sound";
import { store } from "../game/storage";
import { ONLINE, startRun, finishRun, fetchTop, withTimeout } from "../game/leaderboard";
import { useFaces } from "../game/ui/useFaces";
import Hud from "../game/ui/Hud";
import CharacterSelect from "../game/ui/CharacterSelect";
import { Countdown, PauseMenu, GameOver, Leaderboard } from "../game/ui/Overlays";

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Game() {
  const { user } = useAuth();
  const faces = useFaces();

  const hostRef = useRef(null);
  const canvasRef = useRef(null);
  const sessionRef = useRef(null);
  const soundRef = useRef(null);
  const timers = useRef([]);
  // Серверный забег: { seq, promise (-> uuid | null), done }. Один на игру; promise не блокирует игру.
  const runRef = useRef(null);
  const runSeq = useRef(0);
  const aliveRef = useRef(true);
  const playCharRef = useRef(store.character());
  const [playChar, setPlayChar] = useState(() => store.character());
  const userRef = useRef(user);
  const hudEls = useRef(null);
  const nameRef = useRef(store.name());

  const [screen, setScreen] = useState("select"); // select | countdown | play | over
  const [overlay, setOverlay] = useState(null); // null | board
  const [paused, setPaused] = useState(false);
  const [count, setCount] = useState(3);
  const [chosen, setChosen] = useState(() => getCharacter(store.character()).id);
  const [focus, setFocus] = useState(() => Math.max(0, CHARACTERS.findIndex((c) => c.id === store.character())));
  const [muted, setMuted] = useState(() => store.muted());
  const [name, setName] = useState(() => store.name());
  const [best, setBest] = useState(() => store.best());
  const [bestByChar, setBestByChar] = useState(() => store.bestByChar());
  const [result, setResult] = useState(null);
  const [newBest, setNewBest] = useState(false);
  const [sync, setSync] = useState({ status: "local" });
  const [tab, setTab] = useState("local");
  const [remote, setRemote] = useState([]);
  const [remoteState, setRemoteState] = useState("idle");
  const [localRuns, setLocalRuns] = useState(() => store.runs());

  useEffect(() => {
    userRef.current = user;
    nameRef.current = name;
  }, [user, name]);

  const lookCharId = screen === "select" ? CHARACTERS[focus].id : playChar;

  // ---- HUD: обновляем цифры напрямую, без перерисовки React ----
  const onHud = useCallback((state) => {
    const host = hostRef.current;
    if (!host) return;
    if (!hudEls.current || !hudEls.current.score?.isConnected) {
      const map = {};
      host.querySelectorAll("[data-hud]").forEach((el) => (map[el.dataset.hud] = el));
      hudEls.current = map;
    }
    const m = hudEls.current;
    const setText = (key, value) => {
      const el = m[key];
      if (el && el.__v !== value) {
        el.__v = value;
        el.textContent = value;
      }
    };
    setText("score", String(state.score));
    setText("best", String(Math.max(store.best(), state.score)));
    setText("level", String(state.level));
    setText("like", String(state.counts.like));
    setText("follower", String(state.counts.follower));
    setText("view", String(state.counts.view));
    setText("diamond", String(state.counts.diamond));
    if (m.speed) m.speed.style.width = `${Math.round(((state.speed - 280) / 360) * 100)}%`;
    host.dataset.score = state.score;
    host.dataset.jumps = state.player.jumps;
    host.dataset.air = state.player.grounded ? "0" : "1";
  }, []);

  const handleOver = useCallback(async (summary) => {
    const character = playCharRef.current;
    const playerName = nameRef.current.trim() || "Гость";
    const { newBest: isBest } = store.saveRun({ score: summary.score, character, counts: summary.counts, name: playerName });
    setBest(store.best());
    setBestByChar(store.bestByChar());
    setLocalRuns(store.runs());
    setResult(summary);
    setNewBest(isBest);
    setScreen("over");

    // Забег закрывается ровно один раз: после первого вызова ссылка обнуляется.
    const run = runRef.current;
    runRef.current = null;
    if (!run || run.done) {
      setSync({ status: "local" });
      return;
    }
    run.done = true;

    // Статус показываем, только пока экран относится к этому забегу и страница жива.
    const show = (value) => aliveRef.current && runSeq.current === run.seq && setSync(value);

    show({ status: "saving" });
    try {
      // Ответ start_game_run мог ещё не прийти (очень быстрый Game Over или медленная сеть): ждём его,
      // но не вечно — игра и экран результата от этого не зависят.
      const runId = await withTimeout(run.promise, 8000);
      if (!runId) {
        show({ status: "error" });
        return;
      }
      const res = await Promise.race([
        finishRun(runId, summary, playerName),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 10000)),
      ]);
      if (!res?.accepted) {
        show({ status: res?.reason === "short" ? "short" : res?.reason === "run" ? "unverified" : "rejected" });
      } else if (res.improved === false) show({ status: "low", rank: res.rank });
      else show({ status: "ok", rank: res.rank });
    } catch {
      show({ status: "error" });
    }
  }, []);

  // ---- Создаём игровую сессию один раз ----
  useEffect(() => {
    aliveRef.current = true;
    const sound = createSound({ muted: store.muted() });
    soundRef.current = sound;
    const session = createSession({
      canvas: canvasRef.current,
      host: hostRef.current,
      sound,
      reducedMotion: reducedMotion(),
      onHud,
      onOver: handleOver,
      onPause: () => setPaused(true),
      onResume: () => setPaused(false),
    });
    sessionRef.current = session;
    const pending = timers.current;
    // Крючок для проверки игры автотестами; включается только вручную в браузере.
    try {
      if (window.localStorage.getItem("darkor_game_debug") === "1") window.__darkorGame = session;
    } catch {
      // нет доступа к localStorage — не страшно
    }

    return () => {
      aliveRef.current = false;
      pending.forEach(clearTimeout);
      if (window.__darkorGame === session) delete window.__darkorGame;
      session.destroy();
      sound.dispose();
      sessionRef.current = null;
    };
  }, [onHud, handleOver]);

  // Внешний вид персонажа на сцене
  useEffect(() => {
    const face = faces[lookCharId]?.canvas;
    sessionRef.current?.setLook(face, lookFor(getCharacter(lookCharId)), faces[lookCharId]?.sprite || null);
  }, [faces, lookCharId]);

  useEffect(() => {
    sessionRef.current?.setSelecting(screen === "select");
  }, [screen]);

  // Звук
  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    store.setMuted(next);
    soundRef.current?.setMuted(next);
    soundRef.current?.unlock();
  };

  // Пока идёт игра, страница не должна прокручиваться жестами по игре
  useEffect(() => {
    if (screen !== "play" && screen !== "countdown") return;
    window.scrollTo(0, 0); // поле и кнопка «вниз» должны быть видны целиком
    const prev = document.body.style.overscrollBehavior;
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overscrollBehavior = prev;
    };
  }, [screen]);

  // ---- Старт игры: обратный отсчёт → забег ----
  const play = (id) => {
    soundRef.current?.unlock();
    store.setCharacter(id);
    setChosen(id);
    playCharRef.current = id;
    setPlayChar(id);
    store.setName(name);
    setOverlay(null);
    setResult(null);
    hudEls.current = null;
    setScreen("countdown");

    const steps = [3, 2, 1];
    const gap = reducedMotion() ? 450 : 800;
    steps.forEach((n, i) => {
      timers.current.push(
        setTimeout(() => {
          setCount(n);
          soundRef.current?.play("tick");
        }, i * gap)
      );
    });
    timers.current.push(setTimeout(() => setCount("GO!"), 3 * gap));
    timers.current.push(
      setTimeout(() => {
        soundRef.current?.play("go");
        sessionRef.current?.start();
        setScreen("play");
        // Серверный забег открываем в фоне. Каждая игра получает свой номер (seq), поэтому
        // запоздавший ответ прошлой игры не может подменить забег новой.
        runRef.current =
          ONLINE && userRef.current
            ? { seq: ++runSeq.current, done: false, promise: startRun(id).catch(() => null) }
            : null;
        if (!runRef.current) runSeq.current += 1;
      }, 3 * gap + 350)
    );
  };

  const toSelect = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    sessionRef.current?.toIntro();
    runRef.current = null;
    runSeq.current += 1;
    setPaused(false);
    setOverlay(null);
    setFocus(Math.max(0, CHARACTERS.findIndex((c) => c.id === playCharRef.current)));
    setScreen("select");
  };

  const resume = () => {
    sessionRef.current?.resume();
    setPaused(false);
  };

  const choose = (id) => {
    store.setCharacter(id);
    setChosen(id);
  };

  const changeName = (value) => {
    setName(value);
    store.setName(value);
  };

  // ---- Рейтинг ----
  const loadRemote = useCallback(async () => {
    setRemoteState("loading");
    try {
      const rows = await fetchTop(20);
      setRemote(
        rows.map((r) => ({ id: `${r.rank}-${r.name}`, name: r.name, character: r.blogger, score: r.score, date: r.achieved_at, mine: Boolean(r.mine) }))
      );
      setRemoteState("ok");
    } catch {
      setRemoteState("error");
    }
  }, []);

  const openBoard = () => {
    setOverlay("board");
    setTab(ONLINE ? "global" : "local");
    setLocalRuns(store.runs());
    if (ONLINE) loadRemote();
  };

  const switchTab = (next) => {
    setTab(next);
    if (next === "global" && ONLINE) loadRemote();
  };

  const localRows = localRuns.map((r) => ({ ...r, mine: true }));

  const stageScreen = overlay ? "overlay" : screen;
  const playing = screen === "play";

  return (
    <main className="game-page" data-testid="game-page">
      <div
        ref={hostRef}
        className="game-stage"
        data-screen={stageScreen}
        data-paused={paused ? "1" : "0"}
      >
        <canvas ref={canvasRef} className="game-canvas" aria-label="DAVODAVSHIK" />

        {playing && (
          <Hud
            best={best}
            muted={muted}
            onPause={() => sessionRef.current?.pause()}
            onToggleSound={toggleSound}
            onDuck={(on) => sessionRef.current?.duck(on)}
          />
        )}

        {screen === "select" && !overlay && (
          <CharacterSelect
            focus={focus}
            chosen={chosen}
            faces={faces}
            skin={lookFor(CHARACTERS[focus])}
            bestByChar={bestByChar}
            name={name}
            muted={muted}
            onFocus={setFocus}
            onChoose={choose}
            onPlay={play}
            onBoard={openBoard}
            onToggleSound={toggleSound}
            onName={changeName}
          />
        )}

        {screen === "countdown" && <Countdown value={count} />}

        {paused && playing && !overlay && <PauseMenu onResume={resume} onChange={toSelect} />}

        {screen === "over" && result && !overlay && (
          <GameOver
            result={result}
            best={best}
            newBest={newBest}
            sync={sync}
            loggedIn={Boolean(user)}
            online={ONLINE}
            onAgain={() => play(playCharRef.current)}
            onChange={toSelect}
            onBoard={openBoard}
          />
        )}

        {overlay === "board" && (
          <Leaderboard
            tab={tab}
            onTab={switchTab}
            local={localRows}
            remote={remote}
            remoteState={remoteState}
            online={ONLINE}
            userId={user?.id}
            onClose={() => setOverlay(null)}
          />
        )}

      </div>
      <noscript>DAVODAVSHIK requires JavaScript.</noscript>
    </main>
  );
}

export default Game;
