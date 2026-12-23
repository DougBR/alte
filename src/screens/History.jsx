import { useState } from "react";
import { BOT_AVATAR } from "../../shared/players.js";
import { replay } from "../../shared/rules.js";
import Board from "../components/Board.jsx";
import Choice from "../components/Choice.jsx";
import Replay from "../components/Replay.jsx";
import { t } from "../i18n/index.js";
import { botName, formatDate, signed } from "../lib/messages.js";
import { games } from "../lib/player.js";
import { statsOf } from "../lib/progress.js";
import { go } from "../lib/route.js";

const PAGE = 20;
const FILTERS = ["all", "bot", "online", "local"];

function describe(game) {
  if (game.kind === "local") {
    const winner = { win: "won.O", loss: "won.X" }[game.result];
    return { title: t(winner ?? "result.draw"), tone: "draw", opponent: t("withFriend"), avatar: "🤝" };
  }
  const base = { title: t(`result.${game.result}`), tone: game.result };
  return game.kind === "bot"
    ? { ...base, opponent: botName(game.level), avatar: BOT_AVATAR[game.level] }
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
          <small>{t(`variant.${game.variant}`)} · {formatDate(game.at)}</small>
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
        <h1>{t("nav.history")}</h1>
        <div className="empty">
          <span aria-hidden="true">📜</span>
          <p>{t("historyEmpty")}</p>
          <button type="button" className="button primary" onClick={() => go("bot")}>{t("playFirst")}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="page">
      <h1>{t("nav.history")}</h1>
      <dl className="stats">
        <div><dt>{t("wins")}</dt><dd>{stats.win}</dd></div>
        <div><dt>{t("drawsCount")}</dt><dd>{stats.draw}</dd></div>
        <div><dt>{t("losses")}</dt><dd>{stats.loss}</dd></div>
        <div><dt>{t("bestStreak")}</dt><dd>{stats.bestStreak}</dd></div>
      </dl>
      <Choice
        label={t("show")}
        hideLabel
        options={FILTERS.map((value) => ({ value, label: t(`filter.${value}`) }))}
        value={filter}
        onChange={setFilter}
      />
      {visible.length === 0 && <p className="hint">{t("noneOfKind")}</p>}
      <div className="entries">
        {visible.slice(0, shown).map((game) => <Entry key={game.id} game={game} />)}
      </div>
      {visible.length > shown && (
        <button type="button" className="button" onClick={() => setShown(shown + PAGE)}>{t("showMore")}</button>
      )}
    </div>
  );
}
