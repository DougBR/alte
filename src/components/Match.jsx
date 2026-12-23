import { useEffect, useRef, useState } from "react";
import { t } from "../i18n/index.js";
import { playSound, vibrate } from "../lib/feedback.js";
import { signed } from "../lib/messages.js";
import { fadingCell } from "../../shared/rules.js";
import Board from "./Board.jsx";
import Confetti from "./Confetti.jsx";
import Replay from "./Replay.jsx";

/** Sounds and vibration for each new move and for the end. */
function useMatchFeedback(id, game, result) {
  const seen = useRef({ id, moveCount: game.moveCount, over: game.over });
  useEffect(() => {
    const before = seen.current;
    seen.current = { id, moveCount: game.moveCount, over: Boolean(result) };
    if (before.id === id && game.moveCount > before.moveCount) {
      playSound(game.turn === "O" ? "X" : "O");
      if (game.variant === "infinite" && game.moveCount > 6) playSound("vanish");
      vibrate("place");
    }
    if (result && !(before.id === id && before.over)) {
      const outcome = result === "friendly" ? "win" : result;
      const timer = setTimeout(() => {
        playSound(outcome);
        vibrate(outcome);
      }, 220);
      return () => clearTimeout(timer);
    }
  }, [id, game, result]);
}

/** Number keys 1 to 9 play the matching cell, read like the board: 1 is the top left. */
function useNumberKeys(onPlay) {
  useEffect(() => {
    if (!onPlay) return;
    const listener = (event) => {
      if (event.target.matches("input, textarea") || event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^[1-9]$/.test(event.key)) onPlay(Number(event.key) - 1);
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [onPlay]);
}

function Side({ symbol, side, score, active, winner }) {
  return (
    <div className={`side side-${symbol}`} data-active={active || undefined} data-winner={winner || undefined}>
      <span className="side-avatar" aria-hidden="true">{side.avatar}</span>
      <span className="side-name">
        {side.name}
        {side.note && <small>{side.note}</small>}
      </span>
      <strong className="side-score">{score}</strong>
      {side.bubble && <span key={side.bubble.key} className="bubble">{side.bubble.emoji}</span>}
    </div>
  );
}

/**
 * The playing screen every kind of match shares.
 * `result`: null while playing, then "win" | "loss" | "draw", or "friendly" when both players are here.
 */
export default function Match({ id, game, moves, sides, score, status, result, delta, onPlay, timer, actions, endActions }) {
  const [reviewing, setReviewing] = useState(null);
  useMatchFeedback(id, game, result);
  useNumberKeys(result ? null : onPlay);

  const isReviewing = Boolean(result) && reviewing === id;
  const celebrates = result === "win" || result === "friendly";

  return (
    <div className="match">
      <div className="sides">
        <Side symbol="O" side={sides.O} score={score.O} active={!result && game.turn === "O"} winner={game.winner === "O"} />
        <span className="draws"><strong>{score.draw}</strong> {t("draws")}</span>
        <Side symbol="X" side={sides.X} score={score.X} active={!result && game.turn === "X"} winner={game.winner === "X"} />
      </div>

      <div className="status" data-result={result ?? undefined} aria-live="polite">
        <h1 key={status}>{status}</h1>
        {result && typeof delta === "number" && (
          <span className="delta" data-sign={Math.sign(delta)}>{t("points", { n: signed(delta), count: delta })}</span>
        )}
      </div>

      {timer ?? <div className="timer-space" />}

      {isReviewing ? (
        <Replay game={{ moves, variant: game.variant, first: firstOf(game, moves) }} />
      ) : (
        <Board game={game} onPlay={onPlay} className={result === "loss" ? "shake" : ""} />
      )}

      <div className="actions">
        {result ? (
          <>
            {endActions}
            {moves.length > 0 && (
              <button type="button" className="button" onClick={() => setReviewing(isReviewing ? null : id)}>
                {isReviewing ? t("closeReplay") : t("review")}
              </button>
            )}
          </>
        ) : (
          actions ?? (fadingCell(game) !== null && <p className="hint">{t("fadingHint")}</p>)
        )}
      </div>
      {celebrates && game.winner && <Confetti key={id} />}
    </div>
  );
}

const firstOf = (game, moves) => (moves.length % 2 ? { O: "X", X: "O" }[game.turn] : game.turn);
