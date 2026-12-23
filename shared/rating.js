export const START_RATING = 1000;
export const BOT_RATING = { low: 600, middle: 900, high: 1200, super: 1500 };

const FLOOR = 100;
const PROVISIONAL_GAMES = 20;
const POINTS = { win: 1, draw: 0.5, loss: 0 };

/** Elo: how many points a result is worth against an opponent of that rating. */
export function ratingChange(rating, opponentRating, result, gamesPlayed) {
  const expected = 1 / (1 + 10 ** ((opponentRating - rating) / 400));
  const weight = gamesPlayed < PROVISIONAL_GAMES ? 32 : 20;
  const change = Math.round(weight * (POINTS[result] - expected));
  const fair = result === "win" ? Math.max(1, change) : change;
  return Math.max(FLOOR - rating, fair);
}
