import { useState } from "react";
import { BOT_AVATAR } from "../../shared/players.js";
import { replay } from "../../shared/rules.js";
import Board from "../components/Board.jsx";
import Choice from "../components/Choice.jsx";
import Replay from "../components/Replay.jsx";
import { LEVEL_NAMES, PIECE_NAMES, RESULT_NAMES, VARIANT_NAMES, formatDate, signed } from "../lib/messages.js";
import { games } from "../lib/player.js";
import { statsOf } from "../lib/progress.js";
import { go } from "../lib/route.js";

const PAGE = 20;
const FILTERS = [
  { value: "all", label: "Todas" },
  { value: "bot", label: "Bot" },
  { value: "online", label: "Online" },
  { value: "local", label: "Amigo" },
];

function describe(game) {
  if (game.kind === "local") {
    const winner = { win: PIECE_NAMES.O, loss: PIECE_NAMES.X }[game.result];
    return { title: winner ? `${winner} venceu` : "Deu velha", tone: "draw", opponent: "Com amigo", avatar: "🤝" };
  }
  const base = { title: RESULT_NAMES[game.result], tone: game.result };
  return game.kind === "bot"
    ? { ...base, opponent: `Bot ${LEVEL_NAMES[game.level]}`, avatar: BOT_AVATAR[game.level] }
    : { ...base, opponent: game.opponent.name, avatar: game.opponent.avatar };
}

function Entry({ game }) {
  const { title, tone, opponent, avatar } = describe(game);
  return (
    <details className="entry" data-tone={tone} name="history">
      <summary>
        <Board game={replay(game.moves, game.variant, game.first)} className="mini" />
        <span className="entry-text">
          <strong>{title}</strong>
          <span>{avatar} {opponent}</span>
          <small>{VARIANT_NAMES[game.variant]} · {formatDate(game.at)}</small>
        </span>
        {typeof game.delta === "number" && <span className="delta" data-sign={Math.sign(game.delta)}>{signed(game.delta)}</span>}
      </summary>
      <Replay game={game} />
    </details>
  );
}

export default function History() {
  const all = games.use();
  const [filter, setFilter] = useState("all");
  const [shown, setShown] = useState(PAGE);
  const stats = statsOf(all);
  const visible = filter === "all" ? all : all.filter(({ kind }) => kind === filter);

  if (all.length === 0) {
    return (
      <div className="page">
        <h1>Histórico</h1>
        <div className="empty">
          <span aria-hidden="true">📜</span>
          <p>Suas partidas aparecem aqui, com replay de cada jogada.</p>
          <button type="button" className="button primary" onClick={() => go("bot")}>Jogar a primeira</button>
        </div>
      </div>
    );
  }
  return (
    <div className="page">
      <h1>Histórico</h1>
      <dl className="stats">
        <div><dt>Vitórias</dt><dd>{stats.win}</dd></div>
        <div><dt>Velhas</dt><dd>{stats.draw}</dd></div>
        <div><dt>Derrotas</dt><dd>{stats.loss}</dd></div>
        <div><dt>Melhor sequência</dt><dd>{stats.bestStreak}</dd></div>
      </dl>
      <Choice label="Mostrar" hideLabel options={FILTERS} value={filter} onChange={setFilter} />
      {visible.length === 0 && <p className="hint">Nenhuma partida desse tipo ainda.</p>}
      <div className="entries">
        {visible.slice(0, shown).map((game) => <Entry key={game.id} game={game} />)}
      </div>
      {visible.length > shown && (
        <button type="button" className="button" onClick={() => setShown(shown + PAGE)}>Mostrar mais</button>
      )}
    </div>
  );
}
