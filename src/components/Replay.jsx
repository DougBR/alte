import { useEffect, useState } from "react";
import { replay } from "../../shared/rules.js";
import { t } from "../i18n/index.js";
import { playSound } from "../lib/feedback.js";
import Board from "./Board.jsx";

const STEP_MS = 700;

/** A finished game, move by move. */
export default function Replay({ game: { moves, variant, first } }) {
  const [shown, setShown] = useState(moves.length);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (shown >= moves.length) return setPlaying(false);
    const timer = setTimeout(() => {
      setShown(shown + 1);
      playSound("tap");
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, shown, moves.length]);

  function toggle() {
    if (!playing && shown === moves.length) setShown(0);
    setPlaying(!playing);
  }
  function jump(move) {
    setPlaying(false);
    setShown(move);
  }

  return (
    <div className="replay">
      <Board game={replay(moves.slice(0, shown), variant, first)} />
      <div className="replay-controls">
        <button type="button" className="button icon" onClick={toggle} aria-label={t(playing ? "pause" : "watch")}>
          {playing ? "⏸" : "▶"}
        </button>
        <input
          type="range"
          min="0"
          max={moves.length}
          value={shown}
          onChange={(event) => jump(Number(event.target.value))}
          aria-label={t("move")}
        />
        <output>{shown}/{moves.length}</output>
      </div>
    </div>
  );
}
