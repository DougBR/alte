/** Tiers and achievements are named in src/i18n, by id. */
const TIERS = [
  { from: 1500, id: "legend", icon: "👑" },
  { from: 1300, id: "tough", icon: "🔥" },
  { from: 1100, id: "rascal", icon: "😎" },
  { from: 900, id: "learner", icon: "✏️" },
  { from: 0, id: "rookie", icon: "🍼" },
];
export const tierOf = (rating) => TIERS.find((tier) => rating >= tier.from);

/** Same-device games have two humans on one side of the screen, so they never count as yours. */
export const isMine = (game) => game.kind !== "local";

/** `games` is newest first. */
export function statsOf(games) {
  const mine = games.filter(isMine);
  const count = (result) => mine.filter((game) => game.result === result).length;
  let run = 0;
  let bestStreak = 0;
  for (const game of [...mine].reverse()) {
    run = game.result === "win" ? run + 1 : 0;
    bestStreak = Math.max(bestStreak, run);
  }
  return { total: mine.length, win: count("win"), draw: count("draw"), loss: count("loss"), streak: run, bestStreak };
}

const beat = (level) => (games) => games.some((g) => g.kind === "bot" && g.level === level && g.result === "win");
const streak = (length) => (games) => statsOf(games).bestStreak >= length;
const played = (amount) => (games) => games.length >= amount;

export const ACHIEVEMENTS = [
  { id: "first", icon: "🐣", done: played(1) },
  { id: "low", icon: "🌱", done: beat("low") },
  { id: "middle", icon: "⭐", done: beat("middle") },
  { id: "high", icon: "🔥", done: beat("high") },
  {
    id: "wall", icon: "🧱",
    done: (games) => games.some((g) => g.kind === "bot" && g.level === "super" && g.result === "draw"),
  },
  { id: "super", icon: "🧠", done: beat("super") },
  { id: "streak3", icon: "⚡", done: streak(3) },
  { id: "streak10", icon: "☄️", done: streak(10) },
  {
    id: "infinite", icon: "♾️",
    done: (games) => games.some((g) => isMine(g) && g.variant === "infinite" && g.result === "win"),
  },
  {
    id: "online", icon: "🌎",
    done: (games) => games.some((g) => g.kind === "online" && g.result === "win"),
  },
  {
    id: "friend", icon: "🤝",
    done: (games) => games.some((g) => g.kind === "local"),
  },
  { id: "hundred", icon: "💯", done: played(100) },
];

export const newlyEarned = (before, after) => ACHIEVEMENTS.filter(({ done }) => !done(before) && done(after));
