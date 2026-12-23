import { useEffect, useMemo, useRef, useState } from "react";
import { REACTIONS } from "../../shared/players.js";
import { VARIANTS, replay, resultFor } from "../../shared/rules.js";
import { PieceIcon } from "../components/Board.jsx";
import Choice from "../components/Choice.jsx";
import Match from "../components/Match.jsx";
import ServerGate from "../components/ServerGate.jsx";
import { t } from "../i18n/index.js";
import { errorMessage } from "../lib/api.js";
import { playSound } from "../lib/feedback.js";
import { endMessage } from "../lib/messages.js";
import { copy, shareRoom } from "../lib/native.js";
import { useOnline } from "../lib/online.js";
import { account, recordGame } from "../lib/player.js";
import { go, goHome } from "../lib/route.js";
import { change, settings } from "../lib/settings.js";
import { toast } from "../lib/toast.js";

const LAST_SECONDS = 5;

export default function Online({ code }) {
  return (
    <ServerGate
      unavailable={t("onlineUnavailable")}
      reason={code ? t("joinReason", { code: code.toUpperCase() }) : t("onlineReason")}
    >
      <Connected invitedTo={code} />
    </ServerGate>
  );
}

function Connected({ invitedTo }) {
  const { token } = account.use();
  const [bubble, setBubble] = useState(null);
  const [opponentLeft, setOpponentLeft] = useState(false);

  const { link, state, send, reset } = useOnline(token, (event) => {
    if (event.type === "error") {
      toast({ icon: "🚪", title: errorMessage(event), tone: "bad" });
    } else if (event.type === "reaction") {
      setBubble({ emoji: event.emoji, key: Date.now() });
      playSound("toast");
    } else {
      setOpponentLeft(true);
      toast({ icon: "👋", title: t("opponentLeft") });
    }
  });

  const invitation = useRef(invitedTo);
  useEffect(() => {
    if (state?.type !== "idle" || !invitation.current) return;
    send({ type: "join", code: invitation.current });
    invitation.current = null;
    go("online");
  }, [state, send]);

  const matchId = state?.type === "match" ? state.id : null;
  useEffect(() => {
    if (!matchId) return;
    setOpponentLeft(false);
    playSound("match");
  }, [matchId]);

  if (link === "replaced") {
    return (
      <div className="empty">
        <span aria-hidden="true">📱</span>
        <p>{t("replaced")}</p>
        <button type="button" className="button primary" onClick={goHome}>{t("backHome")}</button>
      </div>
    );
  }
  if (link === "unauthorized") {
    return (
      <div className="empty">
        <span aria-hidden="true">🔑</span>
        <p>{t("unknownProfile")}</p>
        <button type="button" className="button primary" onClick={() => go("perfil")}>{t("seeProfile")}</button>
      </div>
    );
  }
  if (!state) return <Waiting title={t("connecting")} />;
  if (state.type === "match") {
    return <OnlineMatch state={state} send={send} bubble={bubble} opponentLeft={opponentLeft} reconnecting={link !== "open"} onLeave={reset} />;
  }

  const cancel = () => {
    send({ type: "leave" });
    reset();
  };
  if (state.type === "searching") return <Waiting title={t("searching")} hint={t("searchingHint")} onCancel={cancel} />;
  if (state.type === "room") return <Room code={state.code} onCancel={cancel} />;
  return <Lobby send={send} />;
}

function Waiting({ title, hint, onCancel, children }) {
  return (
    <div className="waiting">
      <div className="spinner" aria-hidden="true"><PieceIcon symbol="O" /><PieceIcon symbol="X" /></div>
      <h1>{title}</h1>
      {hint && <p>{hint}</p>}
      {children}
      {onCancel && <button type="button" className="button" onClick={onCancel}>{t("cancel")}</button>}
    </div>
  );
}

function Lobby({ send }) {
  const { variant } = settings.use();
  const [code, setCode] = useState("");

  function join(event) {
    event.preventDefault();
    send({ type: "join", code: code.trim() });
  }

  return (
    <div className="page lobby">
      <h1>{t("online")}</h1>
      <Choice
        label={t("mode")}
        options={VARIANTS.map((value) => ({ value, label: t(`variant.${value}`) }))}
        value={variant}
        onChange={(value) => change({ variant: value })}
      />
      <button type="button" className="button primary big" onClick={() => send({ type: "quick", variant })}>
        {t("quickMatch")} <small>{t("quickMatchHint")}</small>
      </button>
      <button type="button" className="button big" onClick={() => send({ type: "create", variant })}>
        {t("createRoom")} <small>{t("createRoomHint")}</small>
      </button>
      <form className="join" onSubmit={join}>
        <label className="field">
          {t("roomCode")}
          <input
            dir="ltr"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            maxLength={4}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck="false"
          />
        </label>
        <button className="button" disabled={code.trim().length !== 4}>{t("join")}</button>
      </form>
    </div>
  );
}

function Room({ code, onCancel }) {
  async function invite() {
    const outcome = await shareRoom(code);
    if (outcome === "copied") toast({ icon: "📋", title: t("inviteCopied"), tone: "good" });
    if (outcome === "failed") toast({ icon: "📋", title: t("passCode", { code }) });
  }
  return (
    <Waiting title={t("roomOpen")} hint={t("roomHint")} onCancel={onCancel}>
      <button type="button" className="room-code" onClick={() => copy(code).then((r) => r === "copied" && toast({ icon: "📋", title: t("codeCopied"), tone: "good" }))} aria-label={t("copyRoomCode", { code })}>
        {code}
      </button>
      <button type="button" className="button primary" onClick={invite}>{t("invite")}</button>
    </Waiting>
  );
}

function OnlineMatch({ state, send, bubble, opponentLeft, reconnecting, onLeave }) {
  const me = account.use();
  const [confirming, setConfirming] = useState(false);
  const { id, you, moves, variant, first, outcome, opponent, rated } = state;
  const them = you === "O" ? "X" : "O";
  const board = useMemo(() => replay(moves, variant, first), [moves, variant, first]);
  const game = useMemo(() => (outcome ? { ...board, over: true, winner: outcome.winner } : board), [board, outcome]);
  const myTurn = !outcome && board.turn === you;
  const roomIsGone = opponentLeft || outcome?.reason === "left";
  const askedRematch = state.rematch.includes(me.id);

  useEffect(() => setConfirming(false), [id]);
  useEffect(() => {
    if (!outcome) return;
    recordGame({
      id,
      kind: "online",
      variant,
      opponent: { name: opponent.name, avatar: opponent.avatar },
      you,
      first,
      moves,
      result: resultFor(outcome, you),
      reason: outcome.reason,
      delta: outcome.delta,
    });
  }, [id, outcome, variant, opponent, you, first, moves]);

  const result = outcome ? resultFor(outcome, you) : null;
  let status = myTurn ? t("yourTurn") : t("turnOf", { name: opponent.name });
  if (reconnecting) status = t("reconnecting");
  else if (outcome?.reason === "time") status = t(result === "win" ? "theirTimeUp" : "yourTimeUp");
  else if (outcome?.reason === "left") status = t(result === "win" ? "walkover" : "youLeft");
  else if (outcome) status = endMessage(result, id);

  function leave() {
    send({ type: "leave" });
    onLeave();
  }

  return (
    <Match
      id={id}
      game={game}
      moves={moves}
      sides={{
        [you]: { name: me.name, avatar: me.avatar, note: rated ? me.rating : t("youNote") },
        [them]: {
          name: opponent.name,
          avatar: opponent.avatar,
          note: state.opponentOnline || outcome ? (rated ? opponent.rating : t("friendly")) : t("dropped"),
          bubble,
        },
      }}
      score={state.score}
      status={status}
      result={result}
      delta={outcome?.delta}
      onPlay={(cell) => myTurn && send({ type: "move", id, cell })}
      timer={!outcome && <TurnTimer key={`${id}-${moves.length}-${state.receivedAt}`} state={state} myTurn={myTurn} />}
      actions={
        <>
          <div className="reactions" role="group" aria-label={t("reactions")}>
            {REACTIONS.map((emoji) => (
              <button key={emoji} type="button" onClick={() => send({ type: "react", emoji })}>{emoji}</button>
            ))}
          </div>
          <button type="button" className="button quiet" onClick={confirming ? leave : () => setConfirming(true)}>
            {t(confirming ? "confirmResign" : "resign")}
          </button>
        </>
      }
      endActions={
        <>
          {!roomIsGone && (
            <button type="button" className="button primary" disabled={askedRematch} onClick={() => send({ type: "rematch" })}>
              {t(askedRematch ? "waitingAnswer" : state.rematch.length ? "acceptRematch" : "rematch")}
            </button>
          )}
          <button type="button" className={`button ${roomIsGone ? "primary" : ""}`} onClick={leave}>{t("newMatch")}</button>
        </>
      }
    />
  );
}

function TurnTimer({ state: { msLeft, turnMs }, myTurn }) {
  useEffect(() => {
    if (!myTurn) return;
    const timers = Array.from({ length: LAST_SECONDS }, (_, second) =>
      setTimeout(() => playSound("tick"), msLeft - (second + 1) * 1000)
    ).filter((_, second) => msLeft > (second + 1) * 1000);
    return () => timers.forEach(clearTimeout);
  }, [msLeft, myTurn]);

  return (
    <div className="timer" role="presentation">
      <i style={{ animationDuration: `${turnMs}ms`, animationDelay: `${msLeft - turnMs}ms` }} />
    </div>
  );
}
