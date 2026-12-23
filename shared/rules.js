export const O = "O";
export const X = "X";
export const VARIANTS = ["classic", "infinite"];

// Infinite: each side keeps three pieces; placing a fourth removes its oldest.
export const PIECES_KEPT = 3;
export const INFINITE_MOVE_LIMIT = 60;

export const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const other = (symbol) => (symbol === O ? X : O);

export const winningLine = (squares) =>
  LINES.find(([a, b, c]) => squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) ?? null;

export const emptyCells = (squares) => squares.flatMap((value, index) => (value === null ? [index] : []));

export function startGame(variant, first) {
  return {
    variant,
    squares: Array(9).fill(null),
    placed: { [O]: [], [X]: [] },
    turn: first,
    moveCount: 0,
    line: null,
    winner: null,
    over: false,
  };
}

/** Returns the next state, or null when the move is not allowed. */
export function play(game, cell) {
  if (game.over || !Number.isInteger(cell) || game.squares[cell] !== null) return null;

  const symbol = game.turn;
  const squares = [...game.squares];
  const own = [...game.placed[symbol], cell];
  if (game.variant === "infinite" && own.length > PIECES_KEPT) squares[own.shift()] = null;
  squares[cell] = symbol;

  const line = winningLine(squares);
  const moveCount = game.moveCount + 1;
  const outOfMoves = game.variant === "infinite" ? moveCount >= INFINITE_MOVE_LIMIT : !squares.includes(null);
  return {
    ...game,
    squares,
    placed: { ...game.placed, [symbol]: own },
    turn: other(symbol),
    moveCount,
    line,
    winner: line ? symbol : null,
    over: Boolean(line) || outOfMoves,
  };
}

/** Returns the state after all moves, or null when any of them is not allowed. */
export function replay(moves, variant, first) {
  let game = startGame(variant, first);
  for (const cell of moves) {
    game = play(game, cell);
    if (!game) return null;
  }
  return game;
}

/** The piece that disappears with the next move, or null. */
export function fadingCell(game) {
  const own = game.placed[game.turn];
  return game.variant === "infinite" && !game.over && own.length === PIECES_KEPT ? own[0] : null;
}

export const resultFor = (game, symbol) => (game.winner ? (game.winner === symbol ? "win" : "loss") : "draw");
