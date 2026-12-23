import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { AVATARS, cleanName, isValidName } from "../../shared/players.js";
import { submitBotGames } from "./botGames.js";
import { createMatches } from "./matches.js";

const BODY_LIMIT = 64 * 1024;
const GAMES_PER_REQUEST = 50;
const HEARTBEAT_MS = 25_000;
const AUTH_TIMEOUT_MS = 10_000;
const LIMITS = { signup: { max: 10, ms: 60 * 60 * 1000 }, request: { max: 240, ms: 60 * 1000 } };

// Any site may call the API: access depends on the bearer token, never on cookies.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400",
};

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

function createLimiter({ max, ms }) {
  let counts = new Map();
  const reset = setInterval(() => (counts = new Map()), ms);
  reset.unref();
  return (key) => {
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    if (count > max) throw new HttpError(429, "too-many-requests");
  };
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request.setEncoding("utf8")) {
    body += chunk;
    if (body.length > BODY_LIMIT) throw new HttpError(413, "too-large");
  }
  try {
    const value = JSON.parse(body);
    if (value && typeof value === "object") return value;
  } catch {
    // handled below, like any other malformed body
  }
  throw new HttpError(400, "invalid-json");
}

function readProfile(body) {
  const name = cleanName(body.name);
  if (!isValidName(name)) throw new HttpError(422, "invalid-name");
  if (!AVATARS.includes(body.avatar)) throw new HttpError(422, "invalid-avatar");
  return { name, avatar: body.avatar };
}

export function createApp(store, { trustProxy = false, turnMs } = {}) {
  const matches = createMatches(store, { turnMs });
  const limitSignup = createLimiter(LIMITS.signup);
  const limitRequest = createLimiter(LIMITS.request);

  const addressOf = (request) =>
    (trustProxy && request.headers["x-forwarded-for"]?.split(",").at(-1).trim()) || request.socket.remoteAddress;

  const playerOf = (request) => {
    const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    return token ? store.playerByToken(token) : undefined;
  };
  const requirePlayer = (request) => {
    const player = playerOf(request);
    if (!player) throw new HttpError(401, "unauthorized");
    return player;
  };

  const routes = {
    "GET /health": () => ({ ok: true }),
    "POST /api/players": async (request) => {
      const { name, avatar } = readProfile(await readJson(request));
      limitSignup(addressOf(request));
      const created = store.createPlayer(name, avatar);
      if (!created) throw new HttpError(409, "name-taken");
      return created;
    },
    "GET /api/me": (request) => ({ player: requirePlayer(request) }),
    "PATCH /api/me": async (request) => {
      const { id } = requirePlayer(request);
      const { name, avatar } = readProfile(await readJson(request));
      const player = store.updatePlayer(id, name, avatar);
      if (!player) throw new HttpError(409, "name-taken");
      return { player };
    },
    "DELETE /api/me": (request) => {
      const { id } = requirePlayer(request);
      matches.leave(id);
      store.deletePlayer(id);
      return { ok: true };
    },
    "GET /api/games": (request) => ({ games: store.games(requirePlayer(request).id) }),
    "POST /api/games": async (request) => {
      const { id } = requirePlayer(request);
      const { games } = await readJson(request);
      if (!Array.isArray(games) || games.length > GAMES_PER_REQUEST) throw new HttpError(422, "invalid-games");
      const results = submitBotGames(store, id, games);
      return { results, player: store.player(id) };
    },
    "GET /api/ranking": (request, url) => store.ranking(url.searchParams.get("period"), playerOf(request)?.id),
  };

  const server = createServer(async (request, response) => {
    const reply = (status, body) => {
      response.writeHead(status, { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(body && JSON.stringify(body));
    };
    try {
      if (request.method === "OPTIONS") return reply(204);
      limitRequest(addressOf(request));
      const url = new URL(request.url, "http://localhost");
      const route = routes[`${request.method} ${url.pathname}`];
      if (!route) throw new HttpError(404, "not-found");
      reply(200, await route(request, url));
    } catch (error) {
      if (!(error instanceof HttpError)) console.error(error);
      reply(error.status ?? 500, { error: error.status ? error.message : "internal" });
    }
  });

  const sockets = new WebSocketServer({ server, path: "/ws", maxPayload: 1024 });
  sockets.on("connection", (socket) => {
    let playerId = null;
    const connection = {
      send: (message) => socket.readyState === socket.OPEN && socket.send(JSON.stringify(message)),
      replaced: () => socket.close(4001, "replaced"),
    };
    const authTimeout = setTimeout(() => socket.close(4003, "unauthorized"), AUTH_TIMEOUT_MS);

    socket.isAlive = true;
    socket.on("pong", () => (socket.isAlive = true));
    socket.on("error", () => socket.terminate());
    socket.on("message", (data) => {
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      if (playerId) return matches.receive(playerId, message);
      const player = message?.type === "auth" && typeof message.token === "string" && store.playerByToken(message.token);
      if (!player) return socket.close(4003, "unauthorized");
      clearTimeout(authTimeout);
      playerId = player.id;
      matches.connect(playerId, connection);
    });
    socket.on("close", () => {
      clearTimeout(authTimeout);
      if (playerId) matches.disconnect(playerId, connection);
    });
  });

  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!socket.isAlive) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, HEARTBEAT_MS);

  return {
    listen: (port, host) => new Promise((done) => server.listen(port, host, () => done(server.address().port))),
    close: () => {
      clearInterval(heartbeat);
      matches.close();
      sockets.clients.forEach((socket) => socket.terminate());
      return new Promise((done) => server.close(done));
    },
  };
}
