const TIERS = [
  { from: 1500, name: "Lenda", icon: "👑" },
  { from: 1300, name: "Brabo", icon: "🔥" },
  { from: 1100, name: "Malandro", icon: "😎" },
  { from: 900, name: "Aprendiz", icon: "✏️" },
  { from: 0, name: "Café com leite", icon: "🍼" },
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
  { id: "first", icon: "🐣", name: "Primeiro rabisco", goal: "Termine uma partida", done: played(1) },
  { id: "low", icon: "🌱", name: "Moleza", goal: "Vença o bot Fácil", done: beat("low") },
  { id: "middle", icon: "⭐", name: "Tá ok", goal: "Vença o bot Ok", done: beat("middle") },
  { id: "high", icon: "🔥", name: "Mais brabo que o Brabo", goal: "Vença o bot Brabo", done: beat("high") },
  {
    id: "wall", icon: "🧱", name: "Muralha", goal: "Arranque uma velha do Gênio",
    done: (games) => games.some((g) => g.kind === "bot" && g.level === "super" && g.result === "draw"),
  },
  { id: "super", icon: "🧠", name: "Impossível?", goal: "Vença o Gênio (só dá no Infinito…)", done: beat("super") },
  { id: "streak3", icon: "⚡", name: "Embalado", goal: "3 vitórias seguidas", done: streak(3) },
  { id: "streak10", icon: "☄️", name: "Imparável", goal: "10 vitórias seguidas", done: streak(10) },
  {
    id: "infinite", icon: "♾️", name: "Sem velha", goal: "Vença no modo Infinito",
    done: (games) => games.some((g) => isMine(g) && g.variant === "infinite" && g.result === "win"),
  },
  {
    id: "online", icon: "🌎", name: "Craque da rede", goal: "Vença uma partida online",
    done: (games) => games.some((g) => g.kind === "online" && g.result === "win"),
  },
  {
    id: "friend", icon: "🤝", name: "Chega mais", goal: "Jogue com um amigo no mesmo aparelho",
    done: (games) => games.some((g) => g.kind === "local"),
  },
  { id: "hundred", icon: "💯", name: "Viciado", goal: "Jogue 100 partidas", done: played(100) },
];

export const newlyEarned = (before, after) => ACHIEVEMENTS.filter(({ done }) => !done(before) && done(after));
