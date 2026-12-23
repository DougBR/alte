import { useCallback, useEffect, useState } from "react";
import Choice from "../components/Choice.jsx";
import { NoServer, SignUp } from "../components/ServerGate.jsx";
import { ApiError, call, errorMessage, hasServer } from "../lib/api.js";
import { signed } from "../lib/messages.js";
import { account, sync } from "../lib/player.js";
import { tierOf } from "../lib/progress.js";

const PERIODS = [
  { value: "all", label: "Geral" },
  { value: "week", label: "Últimos 7 dias" },
];
const MEDALS = { 1: "🥇", 2: "🥈", 3: "🥉" };

function Row({ player, period, isMe }) {
  return (
    <li className="rank-row" data-me={isMe || undefined}>
      <span className="rank">{MEDALS[player.rank] ?? player.rank}</span>
      <span className="rank-avatar" aria-hidden="true">{player.avatar}</span>
      <span className="rank-name">
        {player.name}
        <small>{tierOf(player.rating).name} · {player.wins}V {player.draws}E {player.losses}D</small>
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
      <Choice label="Período" hideLabel options={PERIODS} value={period} onChange={setPeriod} />
      {error && (
        <div className="empty">
          <span aria-hidden="true">📡</span>
          <p>{errorMessage(error)}</p>
          <button type="button" className="button primary" onClick={load}>Tentar de novo</button>
        </div>
      )}
      {!data && !error && <div className="skeleton" aria-label="Carregando ranking" />}
      {data?.total === 0 && (
        <div className="empty">
          <span aria-hidden="true">🏆</span>
          <p>Ninguém pontuou ainda. O primeiro lugar está vago!</p>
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
    </>
  );
}

export default function Ranking() {
  const me = account.use();
  return (
    <div className="page">
      <h1>Ranking</h1>
      {hasServer ? (
        <>
          {!me && <SignUp reason="Suas partidas contra o bot já entram no ranking." />}
          <List token={me?.token} />
        </>
      ) : (
        <NoServer>O ranking geral ainda não está no ar. Seus pontos ficam guardados aqui e entram nele quando você criar seu perfil.</NoServer>
      )}
    </div>
  );
}
