import { useEffect, useMemo, useRef, useState } from "react";
import { REACTIONS } from "../../shared/players.js";
import { replay, resultFor } from "../../shared/rules.js";
import { PieceIcon } from "../components/Board.jsx";
import Choice from "../components/Choice.jsx";
import Match from "../components/Match.jsx";
import ServerGate from "../components/ServerGate.jsx";
import { errorMessage } from "../lib/api.js";
import { playSound } from "../lib/feedback.js";
import { VARIANT_NAMES, endMessage } from "../lib/messages.js";
import { copy, shareRoom } from "../lib/native.js";
import { useOnline } from "../lib/online.js";
import { account, recordGame } from "../lib/player.js";
import { go, goHome } from "../lib/route.js";
import { change, settings } from "../lib/settings.js";
import { toast } from "../lib/toast.js";

const VARIANTS = ["classic", "infinite"].map((value) => ({ value, label: VARIANT_NAMES[value] }));
const LAST_SECONDS = 5;

export default function Online({ code }) {
  return (
    <ServerGate
      unavailable="As partidas online ainda não estão no ar. Por enquanto, treine com o bot ou chame alguém para jogar aqui do lado."
      reason={code ? `Falta só isso para entrar na sala ${code.toUpperCase()}.` : "É como os adversários vão ver você."}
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
      toast({ icon: "👋", title: "Seu adversário saiu" });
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
        <p>Você abriu o online em outro lugar, então esta tela parou.</p>
        <button type="button" className="button primary" onClick={goHome}>Voltar ao início</button>
      </div>
    );
  }
  if (link === "unauthorized") {
    return (
      <div className="empty">
        <span aria-hidden="true">🔑</span>
        <p>O servidor não reconheceu seu perfil.</p>
        <button type="button" className="button primary" onClick={() => go("perfil")}>Ver perfil</button>
      </div>
    );
  }
  if (!state) return <Waiting title="Conectando…" />;
  if (state.type === "match") {
    return <OnlineMatch state={state} send={send} bubble={bubble} opponentLeft={opponentLeft} reconnecting={link !== "open"} onLeave={reset} />;
  }

  const cancel = () => {
    send({ type: "leave" });
    reset();
  };
  if (state.type === "searching") return <Waiting title="Procurando adversário…" hint="Assim que alguém entrar, começa." onCancel={cancel} />;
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
      {onCancel && <button type="button" className="button" onClick={onCancel}>Cancelar</button>}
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
      <h1>Online</h1>
      <Choice label="Modo" options={VARIANTS} value={variant} onChange={(value) => change({ variant: value })} />
      <button type="button" className="button primary big" onClick={() => send({ type: "quick", variant })}>
        Partida rápida <small>contra qualquer um, valendo ranking</small>
      </button>
      <button type="button" className="button big" onClick={() => send({ type: "create", variant })}>
        Criar sala <small>chame um amigo, só pela honra</small>
      </button>
      <form className="join" onSubmit={join}>
        <label className="field">
          Código da sala
          <input
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            maxLength={4}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck="false"
          />
        </label>
        <button className="button" disabled={code.trim().length !== 4}>Entrar</button>
      </form>
    </div>
  );
}

function Room({ code, onCancel }) {
  async function invite() {
    const outcome = await shareRoom(code);
    if (outcome === "copied") toast({ icon: "📋", title: "Convite copiado", tone: "good" });
    if (outcome === "failed") toast({ icon: "📋", title: `Passe o código ${code} para seu amigo` });
  }
  return (
    <Waiting title="Sala aberta" hint="Mande o código e espere seu amigo entrar." onCancel={onCancel}>
      <button type="button" className="room-code" onClick={() => copy(code).then((r) => r === "copied" && toast({ icon: "📋", title: "Código copiado", tone: "good" }))} aria-label={`Copiar código ${code}`}>
        {code}
      </button>
      <button type="button" className="button primary" onClick={invite}>Convidar</button>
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
  let status = myTurn ? "Sua vez" : `Vez de ${opponent.name}`;
  if (reconnecting) status = "Reconectando…";
  else if (outcome?.reason === "time") status = result === "win" ? "O tempo deles acabou!" : "Acabou seu tempo!";
  else if (outcome?.reason === "left") status = result === "win" ? "Vitória por W.O.!" : "Você saiu da partida";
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
        [you]: { name: me.name, avatar: me.avatar, note: rated ? me.rating : "você" },
        [them]: {
          name: opponent.name,
          avatar: opponent.avatar,
          note: state.opponentOnline || outcome ? (rated ? opponent.rating : "amistoso") : "caiu…",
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
          <div className="reactions" role="group" aria-label="Reações">
            {REACTIONS.map((emoji) => (
              <button key={emoji} type="button" onClick={() => send({ type: "react", emoji })}>{emoji}</button>
            ))}
          </div>
          <button type="button" className="button quiet" onClick={confirming ? leave : () => setConfirming(true)}>
            {confirming ? "Sair e perder a partida?" : "Desistir"}
          </button>
        </>
      }
      endActions={
        <>
          {!roomIsGone && (
            <button type="button" className="button primary" disabled={askedRematch} onClick={() => send({ type: "rematch" })}>
              {askedRematch ? "Esperando resposta…" : state.rematch.length ? "Aceitar revanche" : "Revanche"}
            </button>
          )}
          <button type="button" className={`button ${roomIsGone ? "primary" : ""}`} onClick={leave}>Nova partida</button>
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
