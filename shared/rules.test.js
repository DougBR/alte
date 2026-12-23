import { describe, expect, it } from "vitest";
import { INFINITE_MOVE_LIMIT, O, X, fadingCell, replay } from "./rules.js";

describe("classic", () => {
  it("ends with the winning line", () => {
    const game = replay([0, 3, 1, 4, 2], "classic", O);
    expect(game).toMatchObject({ over: true, winner: O, line: [0, 1, 2] });
  });

  it("is a draw when the board fills up", () => {
    expect(replay([0, 1, 2, 4, 3, 5, 7, 6, 8], "classic", X)).toMatchObject({ over: true, winner: null });
  });

  it("refuses taken cells, unknown cells and moves after the end", () => {
    expect(replay([0, 0], "classic", O)).toBeNull();
    expect(replay([9], "classic", O)).toBeNull();
    expect(replay(["0"], "classic", O)).toBeNull();
    expect(replay([0, 3, 1, 4, 2, 5], "classic", O)).toBeNull();
  });
});

describe("infinite", () => {
  it("removes the oldest piece when a fourth is placed", () => {
    const before = replay([0, 1, 2, 3, 4, 8], "infinite", O);
    expect(fadingCell(before)).toBe(0);
    const after = replay([0, 1, 2, 3, 4, 8, 7], "infinite", O);
    expect(after.squares[0]).toBeNull();
    expect(after.placed[O]).toEqual([2, 4, 7]);
  });

  it("does not count the disappearing piece towards a line", () => {
    const game = replay([0, 3, 1, 4, 5, 8, 2], "infinite", O);
    expect(game.winner).toBeNull();
  });

  it("is a draw at the move limit", () => {
    const cycle = [0, 1, 2, 3, 4, 8, 7, 6, 5];
    let moves = [];
    let game = replay([], "infinite", O);
    while (!game.over) {
      const next = cycle.map((c) => replay([...moves, c], "infinite", O)).find((g) => g && !g.winner);
      moves = [...moves, next.squares.findIndex((v, i) => v && v !== game.squares[i])];
      game = next;
    }
    expect(game).toMatchObject({ moveCount: INFINITE_MOVE_LIMIT, winner: null });
  });
});
