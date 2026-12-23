import { LANGUAGES, language, t, variations } from "../i18n/index.js";

/** Same words for the same match, so re-renders don't reshuffle them. */
const pick = (options, id) => options[[...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % options.length];

export const endMessage = (result, id) => pick(variations(`end.${result}`), id);
export const botName = (level) => t("botName", { level: t(`level.${level}`) });

export const formatDate = (time) =>
  new Intl.DateTimeFormat(LANGUAGES[language()].locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(time);
export const signed = (value) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "0");
