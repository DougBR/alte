import { AVATARS, cleanName, isValidName } from "../../shared/players.js";
import { submitBotGames } from "./botGames.js";
import { createMatches } from "./matches.js";
import { isOffensive } from "./nicknames.js";

const BODY_LIMIT = 64 * 1024;
const GAMES_PER_REQUEST = 50;
const MESSAGE_LIMIT = 1024;
// Apps say something every 20 s; a socket quiet for longer than this belongs to somebody who is gone.
const SILENCE_MS = 90_000;
const AUTH_TIMEOUT_MS = 10_000;
// Per address, so sign-ups leave room for a whole class or party on the same Wi-Fi.
const LIMITS = { signup: { max: 40, ms: 60 * 60 * 1000 }, request: { max: 240, ms: 60 * 1000 } };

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
  let resetAt = 0;
  return (key) => {
    if (Date.now() >= resetAt) {
      counts = new Map();
      resetAt = Date.now() + ms;
    }
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    if (count > max) throw new HttpError(429, "too-many-requests");
  };
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request.body?.pipeThrough(new TextDecoderStream()) ?? []) {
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
  if (isOffensive(name)) throw new HttpError(422, "offensive-name");
  if (!AVATARS.includes(body.avatar)) throw new HttpError(422, "invalid-avatar");
  return { name, avatar: body.avatar };
}

const reply = (status, body) =>
  new Response(body && JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

/** Returns the function that answers every request. */
export function createApp(store, { turnMs } = {}) {
  const matches = createMatches(store, { turnMs });
  const limitSignup = createLimiter(LIMITS.signup);
  const limitRequest = createLimiter(LIMITS.request);

  const addressOf = (request) => request.headers.get("CF-Connecting-IP");

  const playerOf = (request) => {
    const token = request.headers.get("Authorization")?.match(/^Bearer (.+)$/)?.[1];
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

  function openSocket() {
    const { 0: client, 1: socket } = new WebSocketPair();
    socket.accept();

    let playerId = null;
    const connection = {
      send: (message) => socket.readyState === WebSocket.OPEN && socket.send(JSON.stringify(message)),
      replaced: () => socket.close(4001, "replaced"),
    };
    let timeout = setTimeout(() => socket.close(4003, "unauthorized"), AUTH_TIMEOUT_MS);
    const gone = () => {
      clearTimeout(timeout);
      if (playerId) matches.disconnect(playerId, connection);
    };
    const waitForNext = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        gone();
        socket.close(4000, "silent");
      }, SILENCE_MS);
    };

    socket.addEventListener("message", ({ data }) => {
      if (typeof data !== "string" || data.length > MESSAGE_LIMIT) return socket.close(1009, "too-large");
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      if (playerId) {
        waitForNext();
        return matches.receive(playerId, message);
      }
      const player = message?.type === "auth" && typeof message.token === "string" && store.playerByToken(message.token);
      if (!player) return socket.close(4003, "unauthorized");
      waitForNext();
      playerId = player.id;
      matches.connect(playerId, connection);
    });
    socket.addEventListener("close", gone);
    socket.addEventListener("error", gone);
    return new Response(null, { status: 101, webSocket: client });
  }

  return async function handle(request) {
    try {
      if (request.method === "OPTIONS") return reply(204);
      limitRequest(addressOf(request));
      const url = new URL(request.url);
      if (url.pathname === "/ws" && request.headers.get("Upgrade") === "websocket") return openSocket();
      const route = routes[`${request.method} ${url.pathname}`];
      if (!route) throw new HttpError(404, "not-found");
      return reply(200, await route(request, url));
    } catch (error) {
      if (!(error instanceof HttpError)) console.error(error);
      return reply(error.status ?? 500, { error: error.status ? error.message : "internal" });
    }
  };
}
