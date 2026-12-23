import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestHarness } from "wrangler";
import WebSocket from "ws";
import { pickMove } from "../../shared/bot.js";
import { O, X, emptyCells, play, startGame } from "../../shared/rules.js";

const TURN_MS = 300;
// The Worker as configured, on Cloudflare's own runtime, with an empty database for each test.
const server = createTestHarness({
  workers: [{ configPath: new URL("../wrangler.jsonc", import.meta.url), vars: { TURN_MS } }],
});
let base;

beforeEach(async () => {
  if (base) await server.reset();
  base = (await server.listen()).url.origin;
});
afterAll(() => server.close());

async function call(method, path, { token, body } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

const me = async ({ token }) => (await call("GET", "/api/me", { token })).body.player;
const signUp = async (name) => (await call("POST", "/api/players", { body: { name, avatar: "🦜" } })).body;

function botGame(level, wanted = () => true) {
  for (;;) {
    let game = startGame("classic", O);
    const moves = [];
    while (!game.over) {
      const empty = emptyCells(game.squares);
      const cell = game.turn === X ? pickMove(game, level) : empty[Math.floor(Math.random() * empty.length)];
      moves.push(cell);
      game = play(game, cell);
    }
    if (wanted(game)) return { id: crypto.randomUUID(), variant: "classic", level, first: O, moves, at: Date.now() };
  }
}

describe("players", () => {
  it("signs up, renames, restores by token and deletes", async () => {
    const { player, token } = await signUp("Zé da Esquina");
    expect(player).toMatchObject({ name: "Zé da Esquina", rating: 1000 });
    const renamed = await call("PATCH", "/api/me", { token, body: { name: "Zé", avatar: "🐊" } });
    expect(renamed.body.player).toMatchObject({ id: player.id, name: "Zé", avatar: "🐊" });
    expect((await call("GET", "/api/me", { token })).body.player.id).toBe(player.id);
    await call("DELETE", "/api/me", { token });
    expect((await call("GET", "/api/me", { token })).status).toBe(401);
  });

  it("refuses taken names, whatever the case, and bad ones", async () => {
    await signUp("Ana");
    const body = (name) => ({ body: { name, avatar: "🦜" } });
    expect((await call("POST", "/api/players", body("ANA"))).status).toBe(409);
    expect((await call("POST", "/api/players", body("<b>x</b>"))).status).toBe(422);
    expect((await call("POST", "/api/players", body(""))).status).toBe(422);
  });

  it("takes names in any script", async () => {
    for (const name of ["प्रिया", "राहुल शर्मा", "小明", "محمد", "Çağla"]) expect((await signUp(name)).player.name).toBe(name);
    const { status } = await call("POST", "/api/players", { body: { name: "Z\u0335\u0336\u0337a", avatar: "🦜" } });
    expect(status).toBe(422);
  });

  it("never exposes tokens", async () => {
    const { token } = await signUp("Ana");
    await call("POST", "/api/games", { token, body: { games: [botGame("low")] } });
    const ranking = JSON.stringify((await call("GET", "/api/ranking")).body);
    expect(ranking).toContain("Ana");
    expect(ranking).not.toMatch(/token/);
  });
});

describe("bot games", () => {
  it("counts a game once, however often it is sent", async () => {
    const { token } = await signUp("Ana");
    const game = botGame("low", (g) => g.winner === O);
    const first = await call("POST", "/api/games", { token, body: { games: [game] } });
    const again = await call("POST", "/api/games", { token, body: { games: [game] } });
    expect(first.body.results[0].delta).toBeGreaterThan(0);
    expect(again.body).toEqual(first.body);
    expect((await call("GET", "/api/games", { token })).body.games).toHaveLength(1);
  });

  it("rejects games the bot would never have played", async () => {
    const { token } = await signUp("Ana");
    const forged = { ...botGame("low"), level: "super", moves: [0, 1, 4, 2, 8] };
    const unfinished = { ...botGame("low"), moves: [0, 1] };
    const { body } = await call("POST", "/api/games", { token, body: { games: [forged, unfinished, null] } });
    expect(body.results.map((r) => r.rejected)).toEqual([true, true, true]);
    expect(body.player.rating).toBe(1000);
  });
});

describe("ranking", () => {
  it("orders everybody and finds me, overall and this week", async () => {
    const [ana, bia] = [await signUp("Ana"), await signUp("Bia")];
    await signUp("Nunca Jogou");
    await call("POST", "/api/games", { token: ana.token, body: { games: [botGame("low", (g) => g.winner === X)] } });
    await call("POST", "/api/games", { token: bia.token, body: { games: [botGame("low", (g) => g.winner === O)] } });
    for (const period of ["all", "week"]) {
      const { body } = await call("GET", `/api/ranking?period=${period}`, { token: ana.token });
      expect(body.players.map((p) => p.name)).toEqual(["Bia", "Ana"]);
      expect(body.me).toMatchObject({ name: "Ana", rank: 2 });
    }
  });
});

describe("online", () => {
  async function connect({ token }) {
    const socket = new WebSocket(`${base.replace("http", "ws")}/ws`);
    const inbox = [];
    const waiting = [];
    socket.on("message", (data) => {
      inbox.push(JSON.parse(data));
      waiting.splice(0).forEach((check) => check());
    });
    await new Promise((done) => socket.on("open", done));
    const until = (matches) =>
      new Promise((done) => {
        const check = () => {
          const index = inbox.findIndex(matches);
          if (index < 0) return waiting.push(check);
          done(inbox.splice(0, index + 1).at(-1));
        };
        check();
      });
    const send = (message) => socket.send(JSON.stringify(message));
    send({ type: "auth", token });
    return { send, until, socket };
  }
  const isMatch = (m) => m.type === "match";

  async function pair(open) {
    const accounts = [await signUp("Ana"), await signUp("Bia")];
    const players = await Promise.all(accounts.map(connect));
    await Promise.all(players.map((p) => p.until((m) => m.type === "idle")));
    await open(...players);
    const views = await Promise.all(players.map((p) => p.until(isMatch)));
    const starter = views[0].you === views[0].first ? 0 : 1;
    return { accounts, id: views[0].id, one: players[starter], two: players[1 - starter] };
  }
  const quick = async (a, b) => {
    a.send({ type: "quick", variant: "classic" });
    await a.until((m) => m.type === "searching");
    b.send({ type: "quick", variant: "classic" });
  };

  it("pairs two players, referees the moves and moves the ratings", async () => {
    const { accounts, id, one, two } = await pair(quick);
    two.send({ type: "move", id, cell: 8 }); // not their turn
    for (const [index, cell] of [0, 3, 1, 4, 2].entries()) {
      (index % 2 ? two : one).send({ type: "move", id, cell });
      await Promise.all([one, two].map((p) => p.until((m) => isMatch(m) && m.moves.length === index + 1)));
    }
    const ratings = (await Promise.all(accounts.map(me))).map((p) => p.rating).sort();
    expect(ratings).toEqual([984, 1016].sort());

    one.send({ type: "rematch" });
    two.send({ type: "rematch" });
    const next = await one.until((m) => isMatch(m) && m.id !== id);
    expect(next.moves).toEqual([]);
  });

  it("plays friends' rooms by code without touching ratings", async () => {
    const { accounts, one, two } = await pair(async (a, b) => {
      a.send({ type: "create", variant: "infinite" });
      const { code } = await a.until((m) => m.type === "room");
      b.send({ type: "join", code: code.toLowerCase() });
    });
    one.send({ type: "leave" });
    const end = await two.until((m) => isMatch(m) && m.outcome);
    expect(end.outcome).toMatchObject({ reason: "left", winner: end.you, delta: null });
    expect((await Promise.all(accounts.map(me))).map((p) => p.rating)).toEqual([1000, 1000]);
    expect((await call("GET", "/api/games", accounts[0])).body.games).toHaveLength(1);
  });

  it("gives the game to whoever is waiting when the clock runs out", async () => {
    const { two } = await pair(quick);
    const end = await two.until((m) => isMatch(m) && m.outcome);
    expect(end.outcome).toMatchObject({ reason: "time", winner: end.you });
  });

  it("puts a player who reconnects back in the match", async () => {
    const { accounts, id, one } = await pair(quick);
    one.socket.terminate();
    const back = await connect(accounts.find(({ player }) => player.name === "Ana"));
    expect((await back.until(isMatch)).id).toBe(id);
  });

  it("answers a wrong code and refuses a wrong token", async () => {
    const ana = await connect(await signUp("Ana"));
    ana.send({ type: "join", code: "ZZZZ" });
    expect(await ana.until((m) => m.type === "error")).toMatchObject({ code: "room-not-found" });
    const stranger = await connect({ token: "nope" });
    expect(await new Promise((done) => stranger.socket.on("close", done))).toBe(4003);
  });
});
