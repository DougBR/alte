import { describe, expect, it } from "vitest";
import { candidateMoves } from "./bot.js";
import { O, X, emptyCells, play, replay, startGame } from "./rules.js";

/** Plays every human reply against every move the bot may choose, and collects the winners. */
function possibleWinners(level, first) {
  const winners = new Set();
  const seen = new Set();
  const visit = (game) => {
    const key = game.turn + game.squares.map((v) => v ?? "-").join("");
    if (seen.has(key)) return;
    seen.add(key);
    if (game.over) return winners.add(game.winner);
    const moves = game.turn === X ? candidateMoves(game, level) : emptyCells(game.squares);
    moves.forEach((cell) => visit(play(game, cell)));
  };
  visit(startGame("classic", first));
  return winners;
}

describe("classic levels", () => {
  it("Gênio never loses", () => {
    expect(possibleWinners("super", O)).not.toContain(O);
    expect(possibleWinners("super", X)).not.toContain(O);
  });

  it.each(["low", "middle", "high"])("%s can be beaten", (level) => {
    expect(new Set([...possibleWinners(level, O), ...possibleWinners(level, X)])).toContain(O);
  });

  it("from Ok up, wins when it can and blocks when it must", () => {
    const canWin = replay([3, 0, 4, 8], "classic", X);
    const mustBlock = replay([0, 3, 8, 4], "classic", X);
    expect(candidateMoves(canWin, "middle")).toEqual([5]);
    expect(candidateMoves(mustBlock, "middle")).toEqual([5]);
  });
});

describe("infinite levels", () => {
  it.each(["middle", "high", "super"])("%s blocks an immediate threat", (level) => {
    expect(candidateMoves(replay([0, 4, 1], "infinite", O), level)).toEqual([2]);
  });

  it("Gênio answers quickly enough for a phone", () => {
    const started = performance.now();
    candidateMoves(replay([4], "infinite", O), "super");
    expect(performance.now() - started).toBeLessThan(500);
  });
});
