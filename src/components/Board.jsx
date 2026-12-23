import { useId } from "react";
import { fadingCell } from "../../shared/rules.js";
import { PIECE_NAMES } from "../lib/messages.js";

const center = (cell) => [50 + (cell % 3) * 100, 50 + Math.floor(cell / 3) * 100];
const ARROWS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
const SHADOW_REACH = 130;
const SHADOW_HALF_WIDTH = { O: 21, X: 32 };

function Piece({ symbol, cell, tint, fading }) {
  const [x, y] = center(cell);
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={`piece piece-${symbol}`} data-fading={fading || undefined}>
        {symbol === "O" ? (
          <circle r="29" fill={`url(#${tint}-O)`} />
        ) : (
          <>
            <path d="M-23 -23 L23 23" stroke={`url(#${tint}-X)`} />
            <path d="M23 -23 L-23 23" stroke={`url(#${tint}-X)`} />
          </>
        )}
      </g>
    </g>
  );
}

function Shadow({ symbol, cell, tint }) {
  const [x, y] = center(cell);
  const w = SHADOW_HALF_WIDTH[symbol];
  const r = SHADOW_REACH;
  return (
    <polygon
      className="shadow"
      transform={`translate(${x} ${y})`}
      fill={`url(#${tint}-shadow)`}
      points={`${w},${-w} ${-w},${w} ${r - w},${r + w} ${r + w},${r - w}`}
    />
  );
}

function Strike({ line }) {
  const [[x1, y1], [x2, y2]] = [center(line[0]), center(line[2])];
  const [dx, dy] = [Math.sign(x2 - x1) * 34, Math.sign(y2 - y1) * 34];
  const ends = { pathLength: 1, x1: x1 - dx, y1: y1 - dy, x2: x2 + dx, y2: y2 + dy };
  return (
    <>
      <line className="strike strike-edge" {...ends} />
      <line className="strike" {...ends} />
    </>
  );
}

/** The board of any screen. Without `onPlay` it is only a picture. */
export default function Board({ game, onPlay, className = "" }) {
  const tint = useId();
  const pieces = game.squares.flatMap((symbol, cell) => (symbol ? [{ symbol, cell }] : []));
  const fading = fadingCell(game);

  function moveFocus(event, cell) {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[(cell + step + 9) % 9].focus();
  }

  return (
    <div className={`board ${className}`} data-next={onPlay ? game.turn : undefined}>
      <svg viewBox="0 0 300 300" aria-hidden="true">
        <defs>
          {["O", "X"].map((symbol) => (
            <linearGradient key={symbol} id={`${tint}-${symbol}`} gradientUnits="userSpaceOnUse" x1="-1" x2="1" y1="0" y2="0">
              <stop offset="0.5" stopColor={`var(--${symbol.toLowerCase()}-light)`} />
              <stop offset="0.5" stopColor={`var(--${symbol.toLowerCase()}-dark)`} />
            </linearGradient>
          ))}
          <linearGradient id={`${tint}-grid`} gradientUnits="userSpaceOnUse" x1="149" x2="151" y1="0" y2="0">
            <stop offset="0.5" stopColor="var(--grid-light)" />
            <stop offset="0.5" stopColor="var(--grid-dark)" />
          </linearGradient>
          <linearGradient id={`${tint}-shadow`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={SHADOW_REACH} y2={SHADOW_REACH}>
            <stop offset="0.3" stopColor="var(--shade)" />
            <stop offset="1" stopColor="var(--shade)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {pieces.map((piece) => (
          <Shadow key={`${piece.symbol}${piece.cell}`} {...piece} tint={tint} />
        ))}
        <g fill={`url(#${tint}-grid)`}>
          {[94, 194].map((at) => (
            <g key={at}>
              <rect x={at} y="0" width="12" height="300" />
              <rect x="0" y={at} width="300" height="12" />
            </g>
          ))}
        </g>
        {pieces.map((piece) => (
          <Piece key={`${piece.symbol}${piece.cell}`} {...piece} tint={tint} fading={piece.cell === fading} />
        ))}
        {game.line && <Strike line={game.line} />}
      </svg>
      {onPlay && (
        <div className="cells" role="group" aria-label="Tabuleiro">
          {game.squares.map((symbol, cell) => (
            <button
              key={cell}
              type="button"
              aria-label={`Linha ${Math.floor(cell / 3) + 1}, coluna ${(cell % 3) + 1}: ${symbol ? PIECE_NAMES[symbol] : "vazia"}`}
              aria-disabled={Boolean(symbol) || game.over}
              onClick={() => onPlay(cell)}
              onKeyDown={(event) => moveFocus(event, cell)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
