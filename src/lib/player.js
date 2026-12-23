import { BOT_RATING, START_RATING, ratingChange } from "../../shared/rating.js";
import { t } from "../i18n/index.js";
import { ApiError, call, hasServer } from "./api.js";
import { newlyEarned, statsOf, tierOf } from "./progress.js";
import { createStored } from "./storage.js";
import { toast } from "./toast.js";

const GAMES_KEPT = 1000;
const SYNC_BATCH = 50;

/** { token, id, name, avatar, rating, ... } once signed up; null while playing as a guest. */
export const account = createStored("velha:account", null);
/** Every finished game, newest first. Bot games keep `pending` until the server has counted them. */
export const games = createStored("velha:games", []);

/** The server's rating plus what the games it hasn't seen yet are worth. */
export function ratingOf(currentAccount, currentGames) {
  const pending = currentGames.filter((game) => game.pending).reduce((sum, game) => sum + game.delta, 0);
  return (currentAccount?.rating ?? START_RATING) + pending;
}
const currentRating = () => ratingOf(account.get(), games.get());

export function recordGame(game) {
  const before = games.get();
  if (before.some(({ id }) => id === game.id)) return before.find(({ id }) => id === game.id);

  const ratingBefore = currentRating();
  const record = { at: Date.now(), ...game };
  if (game.kind === "bot") {
    record.pending = true;
    record.delta = ratingChange(ratingBefore, BOT_RATING[game.level], game.result, statsOf(before).total);
  }
  games.set([record, ...before].slice(0, GAMES_KEPT));

  if (game.kind === "online" && typeof game.delta === "number") {
    account.set((current) => current && { ...current, rating: current.rating + game.delta });
  }
  celebrate(before, ratingBefore);
  if (game.kind === "bot") sync();
  return record;
}

function celebrate(before, ratingBefore) {
  for (const { icon, id } of newlyEarned(before, games.get())) {
    toast({ icon, title: t("newAchievement", { name: t(`achievement.${id}`) }), tone: "gold", sound: "achievement" });
  }
  const tier = tierOf(currentRating());
  if (tier.from > tierOf(ratingBefore).from) {
    toast({ icon: tier.icon, title: t("newTier", { name: t(`tier.${tier.id}`) }), tone: "gold", sound: "achievement" });
  }
}

let syncing = null;
/** Sends pending games in the order they were played. Safe to call at any time. */
export function sync() {
  if (!hasServer || !account.get()) return Promise.resolve();
  syncing ??= sendPending()
    .catch((error) => {
      if (error.status === 401) forgetAccount();
      else if (!(error instanceof ApiError)) throw error;
    })
    .finally(() => (syncing = null));
  return syncing;
}

async function sendPending() {
  const { token } = account.get();
  for (;;) {
    const batch = games.get().filter((game) => game.pending).reverse().slice(0, SYNC_BATCH);
    const { player, results } = batch.length
      ? await call("POST", "/api/games", { token, body: { games: batch.map(forServer) } })
      : await call("GET", "/api/me", { token });
    if (account.get()?.token !== token) return;

    const outcome = new Map(results?.map((result) => [result.id, result]));
    games.set((all) =>
      all.map((game) => {
        const answer = outcome.get(game.id);
        return answer ? { ...game, pending: false, delta: answer.rejected ? null : answer.delta } : game;
      })
    );
    account.set({ ...player, token });
    if (!games.get().some((game) => game.pending)) return;
  }
}

const forServer = ({ id, variant, level, first, moves, at }) => ({ id, variant, level, first, moves, at });

export async function signUp(name, avatar) {
  const { player, token } = await call("POST", "/api/players", { body: { name, avatar } });
  account.set({ ...player, token });
  await sync();
}

export async function updateProfile(name, avatar) {
  const { token } = account.get();
  const { player } = await call("PATCH", "/api/me", { token, body: { name, avatar } });
  account.set({ ...player, token });
}

/** Signs in with the code from another device, bringing its games along. */
export async function restore(code) {
  const token = code.trim();
  const { player } = await call("GET", "/api/me", { token });
  const { games: remote } = await call("GET", "/api/games", { token });
  const ownedElsewhere = (game) => game.kind === "online" || (game.kind === "bot" && !game.pending);
  const kept = account.get()?.id === player.id ? games.get() : games.get().filter((game) => !ownedElsewhere(game));
  const known = new Set(kept.map(({ id }) => id));
  const merged = [...kept, ...remote.filter(({ id }) => !known.has(id))].sort((a, b) => b.at - a.at);
  games.set(merged.slice(0, GAMES_KEPT));
  account.set({ ...player, token });
  await sync();
}

export async function deleteAccount() {
  await call("DELETE", "/api/me", { token: account.get().token });
  account.set(null);
  games.set([]);
}

function forgetAccount() {
  account.set(null);
  toast({ icon: "🔑", title: t("accountGone"), text: t("accountGoneHint"), tone: "bad" });
}
