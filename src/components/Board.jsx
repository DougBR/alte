import { fadingCell } from "../../shared/rules.js";
import { t } from "../i18n/index.js";

const TILE = 92;
const STEP = 104;
const corner = (cell) => [(cell % 3) * STEP, Math.floor(cell / 3) * STEP];
const ARROWS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };

const Shape = ({ symbol }) => (symbol === "O" ? <circle r="23" /> : <path d="M-20 -20 L20 20 M20 -20 L-20 20" />);

/** A piece by itself, to stand for a player. */
export const PieceIcon = ({ symbol }) => (
  <svg className={`piece-icon piece-${symbol}`} viewBox="-32 -32 64 64" aria-hidden="true">
    <Shape symbol={symbol} />
  </svg>
);

/** The board of any screen. Without `onPlay` it is only a picture. */
export default function Board({ game, onPlay, className = "" }) {
  const fading = fadingCell(game);

  function moveFocus(event, cell) {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[(cell + step + 9) % 9].focus();
  }

  return (
    <div className={`board ${className}`}>
      <svg viewBox="0 0 300 300" aria-hidden="true">
        {game.squares.map((symbol, cell) => {
          const [x, y] = corner(cell);
          const place = game.line?.indexOf(cell) ?? -1;
          return (
            <g key={cell} transform={`translate(${x + TILE / 2} ${y + TILE / 2})`}>
              <g
                className={`cell ${symbol ? `piece-${symbol}` : ""}`}
                data-won={place >= 0 || undefined}
                style={place >= 0 ? { "--place": place } : undefined}
              >
                <rect className="tile" x={-TILE / 2} y={-TILE / 2} width={TILE} height={TILE} rx="22" />
                {symbol && (
                  <g key={symbol} className="piece" data-fading={cell === fading || undefined}>
                    <Shape symbol={symbol} />
                  </g>
                )}
              </g>
            </g>
          );
        })}
      </svg>
      {onPlay && (
        <div className="cells" role="group" aria-label={t("board")}>
          {game.squares.map((symbol, cell) => (
            <button
              key={cell}
              type="button"
              aria-label={t("cell", {
                row: Math.floor(cell / 3) + 1,
                column: (cell % 3) + 1,
                content: t(symbol ? `piece.${symbol}` : "empty"),
              })}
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
