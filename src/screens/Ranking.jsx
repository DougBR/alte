import { useCallback, useEffect, useState } from "react";
import Choice from "../components/Choice.jsx";
import { NoServer, SignUp } from "../components/ServerGate.jsx";
import { t } from "../i18n/index.js";
import { ApiError, CONTACT_EMAIL, call, errorMessage, hasServer } from "../lib/api.js";
import { signed } from "../lib/messages.js";
import { account, sync } from "../lib/player.js";
import { tierOf } from "../lib/progress.js";

const PERIODS = ["all", "week"];
const MEDALS = { 1: "🥇", 2: "🥈", 3: "🥉" };

function Row({ player, period, isMe }) {
  return (
    <li className="rank-row" data-me={isMe || undefined}>
      <span className="rank">{MEDALS[player.rank] ?? player.rank}</span>
      <span className="rank-avatar" aria-hidden="true">{player.avatar}</span>
      <span className="rank-name">
        {player.name}
        <small>{t(`tier.${tierOf(player.rating).id}`)} · {t("record", { w: player.wins, d: player.draws, l: player.losses })}</small>
      </span>
      <strong>{period === "week" ? signed(player.points) : player.points}</strong>
    </li>
  );
}

function List({ token }) {
  const [period, setPeriod] = useState("all");
  const [{ data, error }, setState] = useState({});

  const load = useCallback(async () => {
    setState({});
    try {
      await sync();
      setState({ data: await call("GET", `/api/ranking?period=${period}`, { token }) });
    } catch (failure) {
      if (!(failure instanceof ApiError)) throw failure;
      setState({ error: failure });
    }
  }, [period, token]);
  useEffect(() => {
    load();
  }, [load]);

  const meIsListed = data?.me && data.players.some(({ id }) => id === data.me.id);
  return (
    <>
      <Choice
        label={t("period.label")}
        hideLabel
        options={PERIODS.map((value) => ({ value, label: t(`period.${value}`) }))}
        value={period}
        onChange={setPeriod}
      />
      {error && (
        <div className="empty">
          <span aria-hidden="true">📡</span>
          <p>{errorMessage(error)}</p>
          <button type="button" className="button primary" onClick={load}>{t("tryAgain")}</button>
        </div>
      )}
      {!data && !error && <div className="skeleton" aria-label={t("loadingRanking")} />}
      {data?.total === 0 && (
        <div className="empty">
          <span aria-hidden="true">🏆</span>
          <p>{t("rankingEmpty")}</p>
        </div>
      )}
      {data?.total > 0 && (
        <ol className="rank-list">
          {data.players.map((player) => (
            <Row key={player.id} player={player} period={period} isMe={player.id === data.me?.id} />
          ))}
          {data.me && !meIsListed && <Row player={data.me} period={period} isMe />}
        </ol>
      )}
      {data?.total > 0 && (
        <p className="hint">
          {t("offensiveSeen")} <a href={`mailto:${CONTACT_EMAIL}?subject=Velha`}>{t("report")}</a>
        </p>
      )}
    </>
  );
}

export default function Ranking() {
  const me = account.use();
  return (
    <div className="page">
      <h1>{t("nav.ranking")}</h1>
      {hasServer ? (
        <>
          {!me && <SignUp reason={t("rankingReason")} />}
          <List token={me?.token} />
        </>
      ) : (
        <NoServer>{t("rankingUnavailable")}</NoServer>
      )}
    </div>
  );
}
