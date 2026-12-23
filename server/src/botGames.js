import { LEVELS, candidateMoves } from "../../shared/bot.js";
import { BOT_RATING, ratingChange } from "../../shared/rating.js";
import { INFINITE_MOVE_LIMIT, O, VARIANTS, X, play, resultFor, startGame } from "../../shared/rules.js";

const ID_PATTERN = /^[\w-]{8,64}$/;
const HUMAN = O;
const BOT = X;

/** Replays a game sent by an app. Returns its result, or null if it could not have happened. */
export function refereeBotGame(game) {
  if (!game || !ID_PATTERN.test(game.id) || !VARIANTS.includes(game.variant) || !LEVELS.includes(game.level)) return null;
  if (![O, X].includes(game.first) || !Array.isArray(game.moves) || game.moves.length > INFINITE_MOVE_LIMIT) return null;

  let state = startGame(game.variant, game.first);
  for (const cell of game.moves) {
    if (state.over) return null;
    if (state.turn === BOT && !candidateMoves(state, game.level).includes(cell)) return null;
    state = play(state, cell);
    if (!state) return null;
  }
  return state.over ? resultFor(state, HUMAN) : null;
}

/** Records each game once, in order, and says what became of it. */
export function submitBotGames(store, playerId, games) {
  return games.map((game) => {
    const id = typeof game?.id === "string" ? game.id : null;
    const saved = id && store.game(playerId, id);
    if (saved) return { id, delta: saved.delta };

    const result = refereeBotGame(game);
    if (!result) return { id, rejected: true };

    const player = store.player(playerId);
    const delta = ratingChange(
      player.rating,
      BOT_RATING[game.level],
      result,
      player.wins + player.draws + player.losses
    );
    const at = Number.isSafeInteger(game.at) && game.at > 0 ? Math.min(game.at, Date.now()) : Date.now();
    const { variant, level, first, moves } = game;
    store.saveGames([{ playerId, game: { id, kind: "bot", variant, level, first, moves, you: HUMAN, result, delta, at } }]);
    return { id, delta };
  });
}
