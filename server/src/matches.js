import { randomInt, randomUUID } from "node:crypto";
import { REACTIONS } from "../../shared/players.js";
import { ratingChange } from "../../shared/rating.js";
import { O, VARIANTS, X, other, play, resultFor, startGame } from "../../shared/rules.js";

const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 4;
const ABANDONED_ROOM_MS = 10 * 60 * 1000;

const gamesPlayed = (player) => player.wins + player.draws + player.losses;

/**
 * Online matches, kept in memory. `connection` is anything with a `send(message)`; each player has at most one,
 * and a dropped player keeps the seat until the turn clock runs out.
 */
export function createMatches(store, { turnMs = 20_000 } = {}) {
  const connections = new Map();
  const roomOf = new Map();
  const rooms = new Map();
  const queues = new Map(VARIANTS.map((variant) => [variant, null]));

  const send = (playerId, message) => connections.get(playerId)?.send(message);
  const seatOf = (room, playerId) => [O, X].find((seat) => room.seats[seat] === playerId);
  const broadcast = (room, message) => Object.values(room.seats).forEach((id) => id && send(id, message));

  function newCode() {
    let code;
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("");
    while (rooms.has(code));
    return code;
  }

  function openRoom(playerId, variant, rated) {
    const room = { code: newCode(), variant, rated, seats: { [O]: playerId, [X]: null }, score: { O: 0, X: 0, draw: 0 } };
    rooms.set(room.code, room);
    roomOf.set(playerId, room);
    room.timer = setTimeout(() => closeRoom(room), ABANDONED_ROOM_MS);
    return room;
  }

  function closeRoom(room) {
    clearTimeout(room.timer);
    rooms.delete(room.code);
    for (const id of Object.values(room.seats)) {
      if (id && roomOf.get(id) === room) roomOf.delete(id);
    }
    if (queues.get(room.variant) === room) queues.set(room.variant, null);
  }

  function viewFor(room, playerId) {
    const you = seatOf(room, playerId);
    const opponentId = room.seats[other(you)];
    return {
      type: "match",
      code: room.code,
      rated: room.rated,
      variant: room.variant,
      you,
      opponent: opponentId ? store.player(opponentId) : null,
      opponentOnline: connections.has(opponentId),
      score: room.score,
      id: room.id,
      first: room.first,
      moves: room.moves,
      msLeft: room.outcome ? null : Math.max(0, room.deadline - Date.now()),
      turnMs,
      rematch: room.rematch ?? [],
      outcome: room.outcome
        ? { winner: room.outcome.winner, reason: room.outcome.reason, delta: room.outcome.deltas?.[you] ?? null }
        : null,
    };
  }

  const sendMatch = (room) => Object.values(room.seats).forEach((id) => id && send(id, viewFor(room, id)));

  function startRound(room) {
    room.id = randomUUID();
    room.first = room.first ? other(room.first) : [O, X][randomInt(2)];
    room.game = startGame(room.variant, room.first);
    room.moves = [];
    room.outcome = null;
    room.rematch = [];
    startClock(room);
    sendMatch(room);
  }

  function startClock(room) {
    clearTimeout(room.timer);
    room.deadline = Date.now() + turnMs;
    room.timer = setTimeout(() => finish(room, other(room.game.turn), "time"), turnMs);
  }

  function finish(room, winner, reason) {
    clearTimeout(room.timer);
    room.timer = setTimeout(() => closeRoom(room), ABANDONED_ROOM_MS);
    room.score = { ...room.score, [winner ?? "draw"]: room.score[winner ?? "draw"] + 1 };

    const players = { [O]: store.player(room.seats[O]), [X]: store.player(room.seats[X]) };
    if (!players[O] || !players[X]) return closeRoom(room);

    const deltas = {};
    const entries = [O, X].map((seat) => {
      const [me, rival] = [players[seat], players[other(seat)]];
      const result = resultFor({ winner }, seat);
      deltas[seat] = room.rated ? ratingChange(me.rating, rival.rating, result, gamesPlayed(me)) : null;
      const game = {
        id: room.id,
        kind: "online",
        variant: room.variant,
        opponent: { name: rival.name, avatar: rival.avatar },
        you: seat,
        first: room.first,
        moves: room.moves,
        result,
        reason,
        delta: deltas[seat],
        at: Date.now(),
      };
      return { playerId: me.id, game };
    });
    store.saveGames(entries);
    room.outcome = { winner, reason, deltas };
    sendMatch(room);
  }

  /** Leaves the current room; walking out of a running game loses it. */
  function leave(playerId) {
    const room = roomOf.get(playerId);
    if (!room) return;
    const seat = seatOf(room, playerId);
    if (room.game && !room.outcome) finish(room, other(seat), "left");
    roomOf.delete(playerId);
    room.seats[seat] = null;
    broadcast(room, { type: "opponent-left" });
    closeRoom(room);
  }

  const actions = {
    quick(playerId, { variant }) {
      if (!VARIANTS.includes(variant)) return;
      leave(playerId);
      const waiting = queues.get(variant);
      if (waiting) {
        queues.set(variant, null);
        sit(waiting, playerId);
      } else {
        queues.set(variant, openRoom(playerId, variant, true));
        clearTimeout(queues.get(variant).timer);
        send(playerId, { type: "searching" });
      }
    },
    create(playerId, { variant }) {
      if (!VARIANTS.includes(variant)) return;
      leave(playerId);
      send(playerId, { type: "room", code: openRoom(playerId, variant, false).code, variant });
    },
    join(playerId, { code }) {
      const room = rooms.get(String(code).toUpperCase());
      if (room && seatOf(room, playerId)) return resume(playerId);
      if (!room || room.rated) return send(playerId, { type: "error", code: "room-not-found" });
      if (room.seats[X]) return send(playerId, { type: "error", code: "room-full" });
      leave(playerId);
      sit(room, playerId);
    },
    move(playerId, { cell, id }) {
      const room = roomOf.get(playerId);
      if (!room?.game || room.outcome || room.id !== id || room.game.turn !== seatOf(room, playerId)) return;
      const next = play(room.game, cell);
      if (!next) return;
      room.game = next;
      room.moves = [...room.moves, cell];
      if (next.over) return finish(room, next.winner, next.winner ? "line" : "draw");
      startClock(room);
      sendMatch(room);
    },
    rematch(playerId) {
      const room = roomOf.get(playerId);
      if (!room?.outcome || room.rematch.includes(playerId)) return;
      room.rematch = [...room.rematch, playerId];
      if (room.rematch.length === 2) startRound(room);
      else sendMatch(room);
    },
    react(playerId, { emoji }) {
      const room = roomOf.get(playerId);
      if (!room || !REACTIONS.includes(emoji)) return;
      const rival = room.seats[other(seatOf(room, playerId))];
      if (rival) send(rival, { type: "reaction", emoji });
    },
    leave,
  };

  function sit(room, playerId) {
    room.seats[X] = playerId;
    roomOf.set(playerId, room);
    startRound(room);
  }

  function resume(playerId) {
    const room = roomOf.get(playerId);
    if (!room) return send(playerId, { type: "idle" });
    if (room.game) return sendMatch(room);
    send(playerId, room.rated ? { type: "searching" } : { type: "room", code: room.code, variant: room.variant });
  }

  return {
    connect(playerId, connection) {
      const previous = connections.get(playerId);
      connections.set(playerId, connection);
      if (previous && previous !== connection) previous.replaced?.();
      resume(playerId);
    },
    disconnect(playerId, connection) {
      if (connections.get(playerId) !== connection) return;
      connections.delete(playerId);
      const room = roomOf.get(playerId);
      if (!room) return;
      // Nobody should be matched with a player who is gone; friends' rooms wait for them to come back.
      if (!room.game && room.rated) closeRoom(room);
      else if (room.game) sendMatch(room);
    },
    receive(playerId, message) {
      if (Object.hasOwn(actions, message?.type)) actions[message.type](playerId, message);
    },
    leave,
    close: () => [...rooms.values()].forEach(closeRoom),
  };
}
