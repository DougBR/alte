import { beforeAll, describe, expect, it, vi } from "vitest";

let LANGUAGES, bestLanguage;
beforeAll(async () => {
  vi.stubGlobal("window", { matchMedia: () => ({}) });
  ({ LANGUAGES, bestLanguage } = await import("./index.js"));
});

const placeholders = (value) => [...JSON.stringify(value).matchAll(/\{(\w+)\}/g)].map(([, name]) => name);
const isPlural = (value) => typeof value === "object" && !Array.isArray(value);

describe("translations", () => {
  it.each(["en", "es", "fr", "zh", "hi", "ar"])("%s says everything Portuguese says", (code) => {
    const { texts, locale } = LANGUAGES[code];
    const original = LANGUAGES.pt.texts;
    expect(Object.keys(texts).sort()).toEqual(Object.keys(original).sort());
    for (const [key, value] of Object.entries(texts)) {
      expect(new Set(placeholders(value)), key).toEqual(new Set(placeholders(original[key])));
      expect(isPlural(value), key).toBe(isPlural(original[key]));
      if (key !== "tagline") expect(value.length, key).not.toBe(0);
      if (isPlural(value)) {
        const forms = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
        expect(Object.keys(value).sort(), key).toEqual([...forms].sort());
      }
    }
  });
});

it("picks the first language the game speaks, else English", () => {
  expect(bestLanguage(["de-DE", "zh-TW", "en"])).toBe("zh");
  expect(bestLanguage(["pt-PT"])).toBe("pt");
  expect(bestLanguage(["de", "ja"])).toBe("en");
});
