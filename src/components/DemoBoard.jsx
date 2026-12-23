import { useEffect, useState } from "react";
import { pickMove } from "../../shared/bot.js";
import { play, replay, startGame } from "../../shared/rules.js";
import Board from "./Board.jsx";

const STILL = replay([4, 1, 5], "classic", "O");
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Two bots playing each other forever, as decoration. */
export default function DemoBoard() {
  const [game, setGame] = useState(STILL);

  useEffect(() => {
    if (reducedMotion()) return;
    const timer = setTimeout(
      () => setGame(game.over ? startGame("infinite", game.turn) : play(game, pickMove(game, game.turn === "O" ? "high" : "middle"))),
      game.over ? 2200 : 850
    );
    return () => clearTimeout(timer);
  }, [game]);

  return <Board game={game} className="demo" />;
}
