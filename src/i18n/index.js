import { settings } from "../lib/settings.js";
import ar from "./ar.js";
import en from "./en.js";
import es from "./es.js";
import fr from "./fr.js";
import hi from "./hi.js";
import pt from "./pt.js";
import zh from "./zh.js";

/** `locale` is for dates and plurals; Arabic keeps the digits the rest of the screen uses. */
export const LANGUAGES = {
  pt: { name: "Português", locale: "pt-BR", texts: pt },
  en: { name: "English", locale: "en", texts: en },
  es: { name: "Español", locale: "es", texts: es },
  fr: { name: "Français", locale: "fr", texts: fr },
  zh: { name: "中文", locale: "zh-Hans", texts: zh },
  hi: { name: "हिन्दी", locale: "hi", texts: hi },
  ar: { name: "العربية", locale: "ar-u-nu-latn", texts: ar, rtl: true },
};

/** The first language in `wanted` that the game speaks; English when there is none. */
export const bestLanguage = (wanted) =>
  wanted.map((tag) => tag.toLowerCase().split("-")[0]).find((code) => Object.hasOwn(LANGUAGES, code)) ?? "en";

export function language() {
  const chosen = settings.get().language;
  return Object.hasOwn(LANGUAGES, chosen) ? chosen : bestLanguage(navigator.languages ?? [navigator.language]);
}

const text = (key) => LANGUAGES[language()].texts[key];

/**
 * The text for `key` in the current language, with {placeholders} filled in. Texts with plural forms are chosen by
 * `count`, or by `n` when that is what the text shows. Components re-render on a change because App uses the settings.
 */
export function t(key, params = {}) {
  let value = text(key);
  if (typeof value === "object") {
    const { locale } = LANGUAGES[language()];
    value = value[new Intl.PluralRules(locale).select(params.count ?? params.n)];
  }
  return value.replace(/\{(\w+)\}/g, (_, name) => params[name]);
}

/** Every variation of a text that has several. */
export const variations = (key) => text(key);

/** Tells the browser which language the page is in, and which way it reads. */
export function applyLanguage() {
  const { locale, rtl } = LANGUAGES[language()];
  document.documentElement.lang = locale.split("-u-")[0];
  document.documentElement.dir = rtl ? "rtl" : "ltr";
  document.title = t("title");
  document.querySelector('meta[name="description"]').content = t("description");
}
