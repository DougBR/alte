import { LINES, emptyCells, other, play } from "./rules.js";

export const LEVELS = ["low", "middle", "high", "super"];

const CORNERS = [0, 2, 6, 8];
const SIDES = [1, 3, 5, 7];
const INFINITE_DEPTH = { middle: 2, high: 4, super: 8 };
const WIN = 100;

export const pickMove = (game, level) => {
  const options = candidateMoves(game, level);
  return options[Math.floor(Math.random() * options.length)];
};

/**
 * Every move the bot may choose at this level. The server accepts a ranked game only if each bot move
 * is one of these, so changing a level rejects games from apps still running the older rule.
 */
export function candidateMoves(game, level) {
  const empty = emptyCells(game.squares);
  if (level === "low" || game.moveCount === 0) return empty;
  if (game.variant === "infinite") return bestMoves(game, INFINITE_DEPTH[level]);
  if (level === "super") return bestMoves(game, 9);
  return heuristicMoves(game, level, empty);
}

function heuristicMoves({ squares, turn }, level, empty) {
  const enemy = other(turn);
  const isFree = (cell) => squares[cell] === null;

  const wins = completingCells(squares, turn);
  if (wins.length) return wins;
  const blocks = completingCells(squares, enemy);
  if (blocks.length) return blocks;
  if (isFree(4)) return [4];

  const sides = SIDES.filter(isFree);
  const enemyHoldsDiagonal = [[0, 8], [2, 6]].some(([a, b]) => squares[a] === enemy && squares[b] === enemy);
  if (level === "high" && enemyHoldsDiagonal && sides.length) return sides;

  const corners = CORNERS.filter(isFree);
  return corners.length ? corners : empty;
}

function completingCells(squares, symbol) {
  const cells = LINES.flatMap((line) => {
    const free = line.filter((cell) => squares[cell] === null);
    const own = line.filter((cell) => squares[cell] === symbol);
    return free.length === 1 && own.length === 2 ? free : [];
  });
  return [...new Set(cells)];
}

function bestMoves(game, depth) {
  let best = -Infinity;
  let moves = [];
  for (const cell of emptyCells(game.squares)) {
    // The window starts just below the best score so equally good moves keep their exact value.
    const score = -search(play(game, cell), depth - 1, -Infinity, -(best - 1), 1);
    if (score > best) [best, moves] = [score, [cell]];
    else if (score === best) moves.push(cell);
  }
  return moves;
}

function search(game, depth, alpha, beta, ply) {
  if (game.winner) return ply - WIN;
  if (game.over || depth === 0) return 0;

  let best = -Infinity;
  for (const cell of emptyCells(game.squares)) {
    best = Math.max(best, -search(play(game, cell), depth - 1, -beta, -alpha, ply + 1));
    alpha = Math.max(alpha, best);
    if (alpha >= beta) break;
  }
  return best;
}
