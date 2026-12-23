import { expect, it } from "vitest";
import { isOffensive } from "./nicknames.js";

it.each(["Fuck You", "f.u.c.k", "Car4lho", "puta", "Chinga99", "चूतिया", "傻逼"])("refuses %s", (name) => {
  expect(isOffensive(name)).toBe(true);
});
it.each(["Douglas", "Computador", "Cuca", "Dick Pinto", "Nazira", "Therapist", "Reputação", "Cuba", "प्रिया", "小明", "محمد", "Ana 1987"])("accepts %s", (name) => {
  expect(isOffensive(name)).toBe(false);
});
