import { useCallback, useEffect, useMemo, useState } from "react";
import { pickMove } from "../../shared/bot.js";
import { BOT_AVATAR } from "../../shared/players.js";
import { O, X, other, play, replay, resultFor } from "../../shared/rules.js";
import { PieceIcon } from "../components/Board.jsx";
import Match from "../components/Match.jsx";
import { t } from "../i18n/index.js";
import { botName, endMessage } from "../lib/messages.js";
import { account, games, recordGame } from "../lib/player.js";
import { goHome } from "../lib/route.js";
import { settings } from "../lib/settings.js";
import { toast } from "../lib/toast.js";

const BOT_THINKS_MS = 550;
const HUMAN = O;

const newRound = (first) => ({ id: crypto.randomUUID(), first, moves: [] });

/** A match on this device, against the bot or against somebody beside you. */
export default function DeviceMatch({ kind }) {
  const [{ variant, level }] = useState(settings.get);
  const [round, setRound] = useState(() => newRound(O));
  const [score, setScore] = useState({ O: 0, X: 0, draw: 0 });
  const me = account.use();
  const saved = games.use().find(({ id }) => id === round.id);

  const againstBot = kind === "bot";
  const { id, first, moves } = round;
  const game = useMemo(() => replay(moves, variant, first), [moves, variant, first]);
  const botsTurn = againstBot && !game.over && game.turn === X;

  const place = useCallback(
    (cell) =>
      setRound((current) => {
        const next = play(replay(current.moves, variant, current.first), cell);
        return next ? { ...current, moves: [...current.moves, cell] } : current;
      }),
    [variant]
  );

  useEffect(() => {
    if (!botsTurn) return;
    const timer = setTimeout(() => place(pickMove(game, level)), BOT_THINKS_MS);
    return () => clearTimeout(timer);
  }, [botsTurn, game, level, place]);

  useEffect(() => {
    if (!game.over || games.get().some((played) => played.id === id)) return;
    setScore((current) => ({ ...current, [game.winner ?? "draw"]: current[game.winner ?? "draw"] + 1 }));
    recordGame({
      id,
      kind,
      variant,
      ...(againstBot && { level }),
      you: HUMAN,
      first,
      moves,
      result: resultFor(game, HUMAN),
    });
    if (!game.winner) toast({ icon: t("drawIcon"), title: t("draw"), sound: null });
  }, [game, id, kind, variant, level, againstBot, first, moves]);

  const sides = againstBot
    ? {
        O: { name: me?.name ?? t("you"), avatar: me?.avatar ?? <PieceIcon symbol="O" /> },
        X: { name: botName(level), avatar: BOT_AVATAR[level] },
      }
    : { O: { name: t("piece.O"), avatar: <PieceIcon symbol="O" /> }, X: { name: t("piece.X"), avatar: <PieceIcon symbol="X" /> } };

  let result = null;
  let status = againstBot ? t(botsTurn ? "botThinking" : "yourTurn") : t(`turn.${game.turn}`);
  if (game.over) {
    result = !game.winner ? "draw" : againstBot ? resultFor(game, HUMAN) : "friendly";
    status = endMessage(result, id);
  }

  return (
    <Match
      id={id}
      game={game}
      moves={moves}
      sides={sides}
      score={score}
      status={status}
      result={result}
      delta={saved?.delta}
      onPlay={botsTurn ? ignoreTouch : place}
      actions={
        !againstBot &&
        moves.length > 0 && (
          <button type="button" className="button" onClick={() => setRound({ ...round, moves: moves.slice(0, -1) })}>
            {t("undo")}
          </button>
        )
      }
      endActions={
        <>
          <button type="button" className="button primary" onClick={() => setRound(newRound(other(first)))}>{t("rematch")}</button>
          <button type="button" className="button" onClick={goHome}>{t("changeMode")}</button>
        </>
      }
    />
  );
}

const ignoreTouch = () => {};
