import { describe, expect, it } from "vitest";
import { newlyEarned, statsOf, tierOf } from "./progress.js";

const game = (result, more) => ({ kind: "bot", level: "low", variant: "classic", result, ...more });

describe("statsOf", () => {
  it("counts results and the best run, newest game first", () => {
    const games = [game("win"), game("loss"), game("win"), game("win"), game("draw")];
    expect(statsOf(games)).toEqual({ total: 5, win: 3, draw: 1, loss: 1, streak: 1, bestStreak: 2 });
  });

  it("leaves out games between two people on this device", () => {
    expect(statsOf([game("win", { kind: "local" })]).total).toBe(0);
  });
});

describe("newlyEarned", () => {
  const ids = (before, after) => newlyEarned(before, after).map(({ id }) => id);

  it("announces an achievement only once", () => {
    const first = [game("win")];
    expect(ids([], first)).toEqual(["first", "low"]);
    expect(ids(first, [game("win"), ...first])).toEqual([]);
  });

  it("rewards a draw against Gênio", () => {
    expect(ids([game("loss")], [game("draw", { level: "super" }), game("loss")])).toEqual(["wall"]);
  });
});

it("names the tier for a rating", () => {
  expect(tierOf(1000).name).toBe("Aprendiz");
  expect(tierOf(1500).name).toBe("Lenda");
});
